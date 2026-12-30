import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Upload, Users, Copy, Check, ExternalLink, CircleCheck } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import { FieldError, inputBorderClass } from "@/components/ui/FieldError";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import SuggestionInput from "@/components/ui/SuggestionInput";
import {
  fetchRemoteColleges,
  filterCollegeSuggestions,
  filterDepartmentSuggestions,
} from "@/data/onboardingSuggestions";
import {
  validateOptionalSocial,
  validateRequired,
  validateTeamCode,
  validateYearOfStudy,
} from "@/lib/validation";
import { useAuth } from "@/context/AuthContext";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

const STORAGE_KEY = "moriarty_onboarding_draft_v1";

const INITIAL_FORM = {
  track: "SOFTWARE",
  fullName: "",
  college: "",
  department: "",
  yearOfStudy: "",
  phone: "",
  profilePhotoUrl: "",
  teamMode: "CREATE", // SOLO | CREATE | JOIN
  teamName: "",
  createdTeamCode: "",
  joinCode: "",
  joinedTeam: null,
  linkedin: "",
  github: "",
  instagram: "",
  twitter: "",
  whatsappJoined: false,
  discordJoined: false,
  gdgChapterMember: false,
  termsAccepted: false,
};

export default function OnboardingWizard() {
  const navigate = useNavigate();
  const toast = useToast();
  const { refreshAuth } = useAuth();
  const { siteSettings } = useBootstrap();

  const [step, setStep] = useState(1);
  const [form, setForm] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? { ...INITIAL_FORM, ...JSON.parse(saved) } : INITIAL_FORM;
    } catch {
      return INITIAL_FORM;
    }
  });
  const [errors, setErrors] = useState({});
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [remoteColleges, setRemoteColleges] = useState([]);
  const [collegeLoading, setCollegeLoading] = useState(false);

  const localColleges = useMemo(
    () => filterCollegeSuggestions(form.college, 8),
    [form.college]
  );

  const collegeSuggestions = useMemo(() => {
    const seen = new Set(localColleges.map((c) => c.toLowerCase()));
    const merged = [...localColleges];
    for (const c of remoteColleges) {
      if (!seen.has(c.toLowerCase())) {
        seen.add(c.toLowerCase());
        merged.push(c);
      }
      if (merged.length >= 8) break;
    }
    return merged;
  }, [localColleges, remoteColleges]);

  const departmentSuggestions = useMemo(
    () => filterDepartmentSuggestions(form.department, 8),
    [form.department]
  );

  useEffect(() => {
    const q = form.college.trim();
    if (q.length < 3 || localColleges.length >= 3) {
      setRemoteColleges([]);
      setCollegeLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setCollegeLoading(true);
      const results = await fetchRemoteColleges(q, controller.signal);
      if (!controller.signal.aborted) {
        setRemoteColleges(results);
        setCollegeLoading(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [form.college, localColleges.length]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
    } catch {
      // ignore storage quota
    }
  }, [form]);

  const update = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => (prev[field] ? { ...prev, [field]: "" } : prev));
  };

  const hardwareFee = siteSettings?.hardwareFee ?? 99;
  const softwareFee = siteSettings?.softwareFee ?? 49;
  const whatsappUrl =
    siteSettings?.whatsappChannelUrl ||
    siteSettings?.whatsapp_channel_url ||
    "https://whatsapp.com/channel/";
  const discordUrl =
    siteSettings?.discordServerUrl ||
    siteSettings?.discord_server_url ||
    "https://discord.gg/xpfjXZRpn";
  const collegeSocials = siteSettings?.socials || [];

  const validateStep = (targetStep) => {
    const next = {};
    if (targetStep === 1) {
      next.fullName = validateRequired(form.fullName, "Full name", 2);
      next.college = validateRequired(form.college, "College / University", 2);
      next.yearOfStudy = validateYearOfStudy(form.yearOfStudy);
    }
    if (targetStep === 2) {
      if (form.teamMode === "CREATE" && !form.joinedTeam) {
        next.teamName = validateRequired(form.teamName, "Team name", 2);
      }
      if (form.teamMode === "JOIN" && !form.joinedTeam) {
        next.joinCode = validateTeamCode(form.joinCode);
      }
    }
    if (targetStep === 3) {
      next.linkedin = validateOptionalSocial(form.linkedin, "LinkedIn", { platform: "linkedin" });
      next.github = validateOptionalSocial(form.github, "GitHub", { platform: "github" });
      next.instagram = validateOptionalSocial(form.instagram, "Instagram", { platform: "instagram" });
      next.twitter = validateOptionalSocial(form.twitter, "X / Twitter", { platform: "twitter" });
    }
    if (targetStep === 4) {
      if (!form.whatsappJoined) {
        next.whatsappJoined = "You must join the official WhatsApp channel and check this box.";
      }
      if (!form.discordJoined) {
        next.discordJoined = "You must join the official Discord server and check this box.";
      }
      if (!form.termsAccepted) {
        next.termsAccepted = "You must accept the Terms & Conditions to complete onboarding.";
      }
    }
    const hasError = Object.values(next).some(Boolean);
    setErrors(next);
    return !hasError;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep((s) => s + 1);
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const uploaded = await uploadImageWebP(file, { scope: "user", purpose: "profile_image" });
      setForm((prev) => ({ ...prev, profilePhotoUrl: uploaded.url }));
      toast.success("Profile photo uploaded!");
    } catch (err) {
      setErrors((prev) => ({ ...prev, profilePhotoUrl: err.message || "Photo upload failed." }));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCreateTeam = async () => {
    if (form.teamMode === "CREATE") {
      const nameErr = validateRequired(form.teamName, "Team name", 2);
      if (nameErr) {
        setErrors((prev) => ({ ...prev, teamName: nameErr }));
        return;
      }
    }
    setLookupLoading(true);
    try {
      const res = await api.post("/teams", {
        name: form.teamMode === "SOLO" ? `${form.fullName || "Solo"} Team` : form.teamName.trim(),
        track: form.track,
        isSolo: form.teamMode === "SOLO",
      });
      setForm((prev) => ({
        ...prev,
        createdTeamCode: res.code || res.joinCode || res.teamCode || "",
        joinedTeam: res,
      }));
      toast.success("Team created!");
    } catch (err) {
      toast.error(err.message || "Could not create team.");
    } finally {
      setLookupLoading(false);
    }
  };

  const handleLookupTeam = async () => {
    const codeErr = validateTeamCode(form.joinCode);
    if (codeErr) {
      setErrors((prev) => ({ ...prev, joinCode: codeErr }));
      return;
    }
    const code = form.joinCode.trim().toUpperCase();
    setLookupLoading(true);
    setLookupResult(null);
    try {
      const res = await api.get("/teams/lookup", { query: { code } });
      setLookupResult(res);
    } catch (err) {
      setErrors((prev) => ({ ...prev, joinCode: err.message || "No team found with that code." }));
    } finally {
      setLookupLoading(false);
    }
  };

  const handleConfirmJoin = async () => {
    if (!lookupResult) return;
    setLookupLoading(true);
    try {
      const res = await api.post("/teams/join", { code: form.joinCode.trim().toUpperCase() });
      setForm((prev) => ({ ...prev, joinedTeam: res || lookupResult }));
      toast.success(`Joined ${lookupResult.name || lookupResult.teamName}!`);
    } catch (err) {
      toast.error(err.message || "Could not join team.");
    } finally {
      setLookupLoading(false);
    }
  };

  const handleFinalSubmit = async (e) => {
    e.preventDefault();
    if (!validateStep(4)) return;
    setSubmitting(true);
    try {
      await api.post("/user/onboarding", {
        track: form.track,
        fullName: form.fullName.trim(),
        college: form.college.trim(),
        department: form.department.trim(),
        yearOfStudy: form.yearOfStudy.trim(),
        phone: form.phone.trim(),
        profilePhotoUrl: form.profilePhotoUrl?.trim() || null,
        socials: {
          linkedin: form.linkedin.trim(),
          github: form.github.trim(),
          instagram: form.instagram.trim(),
          twitter: form.twitter.trim(),
        },
        whatsappJoined: form.whatsappJoined,
        discordJoined: form.discordJoined,
        gdgChapterMember: Boolean(form.gdgChapterMember),
        termsAccepted: form.termsAccepted,
      });
      localStorage.removeItem(STORAGE_KEY);
      await refreshAuth();
      toast.success("Onboarding complete! Welcome to your team dashboard.");
      navigate("/dashboard", { replace: true });
    } catch (err) {
      toast.error(err.message || "Could not save onboarding details.");
    } finally {
      setSubmitting(false);
    }
  };

  const STEPS = ["Track & Profile", "Team Setup", "Your Socials", "Community & Terms"];

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-ink pt-24 pb-20">
        <Container className="max-w-3xl">
          <div className="mb-8">
            <p className="font-display text-xs uppercase tracking-[0.25em] text-tape">
              Participant Onboarding
            </p>
            <h1 className="mt-1 font-display text-3xl text-chalk">Complete Your Dossier</h1>
            <ol className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STEPS.map((label, idx) => {
                const n = idx + 1;
                const active = step === n;
                const done = step > n;
                return (
                  <li
                    key={label}
                    className={`rounded-sm border px-3 py-2 text-xs ${
                      active
                        ? "border-evidence bg-evidence/20 text-chalk"
                        : done
                          ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-300"
                          : "border-chalk/10 bg-board text-muted"
                    }`}
                  >
                    <span className="font-display">0{n}.</span> {label}
                  </li>
                );
              })}
            </ol>
          </div>

          <form
            noValidate
            onSubmit={handleFinalSubmit}
            className="rounded-sm border border-[#c8b183]/25 bg-board p-6 md:p-8"
          >
            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <label className="mb-2 block text-xs uppercase tracking-wider text-muted">
                    Select Track *
                  </label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      { id: "HARDWARE", label: "Hardware Track", fee: hardwareFee },
                      { id: "SOFTWARE", label: "Software Track", fee: softwareFee },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => update("track", t.id)}
                        className={`rounded-sm border p-4 text-left transition ${
                          form.track === t.id
                            ? "border-evidence bg-evidence/15 text-chalk"
                            : "border-chalk/15 bg-ink text-muted hover:text-chalk"
                        }`}
                      >
                        <p className="font-display text-base">{t.label}</p>
                        <p className="mt-1 text-xs text-tape">Free for Rounds 1–2 · ₹{t.fee}/person if selected for Offline Finale</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs uppercase text-muted">Full Name *</label>
                    <input
                      type="text"
                      value={form.fullName}
                      onChange={(e) => update("fullName", e.target.value)}
                      className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.fullName))} bg-ink px-3.5 py-2.5 text-sm text-chalk focus:outline-none`}
                    />
                    <FieldError message={errors.fullName} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs uppercase text-muted">College / University *</label>
                    <SuggestionInput
                      value={form.college}
                      onChange={(val) => update("college", val)}
                      suggestions={collegeSuggestions}
                      loading={collegeLoading}
                      placeholder="Type your college name..."
                      hasError={Boolean(errors.college)}
                    />
                    <FieldError message={errors.college} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs uppercase text-muted">Department</label>
                    <SuggestionInput
                      value={form.department}
                      onChange={(val) => update("department", val)}
                      suggestions={departmentSuggestions}
                      placeholder="e.g., B.Tech CSE, M.Sc CS"
                      hasError={Boolean(errors.department)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs uppercase text-muted">Year of Study</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={form.yearOfStudy}
                      onChange={(e) => {
                        const val = e.target.value;
                        update("yearOfStudy", val);
                        setErrors((prev) => ({ ...prev, yearOfStudy: validateYearOfStudy(val) }));
                      }}
                      placeholder="e.g., 2"
                      className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.yearOfStudy))} bg-ink px-3.5 py-2.5 text-sm text-chalk focus:border-tape focus:outline-none`}
                    />
                    <FieldError message={errors.yearOfStudy} />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs uppercase text-muted">
                    Profile Photo
                  </label>
                  <div className="flex items-center gap-4">
                    {form.profilePhotoUrl && (
                      <img src={form.profilePhotoUrl} alt="Profile preview" className="size-14 rounded-full object-cover ring-2 ring-tape/50" />
                    )}
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-chalk/25 bg-ink px-4 py-2 text-xs text-chalk hover:border-tape">
                      <Upload className="size-4" />
                      {uploadingPhoto ? "Uploading..." : "Upload Photo"}
                      <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                    </label>
                  </div>
                  <FieldError message={errors.profilePhotoUrl} />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    { id: "SOLO", label: "Participate Solo (1)" },
                    { id: "CREATE", label: "Create New Team (2–5)" },
                    { id: "JOIN", label: "Join via Team Code" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        update("teamMode", m.id);
                        setErrors({});
                      }}
                      className={`rounded-sm border p-3 text-left text-xs font-display transition ${
                        form.teamMode === m.id
                          ? "border-evidence bg-evidence/20 text-chalk"
                          : "border-chalk/15 bg-ink text-muted"
                      }`}
                    >
                      <Users className="mb-2 size-4 text-tape" />
                      {m.label}
                    </button>
                  ))}
                </div>

                {(form.teamMode === "CREATE" || form.teamMode === "SOLO") && (
                  <div className="space-y-3 rounded-sm border border-chalk/15 bg-ink p-4">
                    {form.teamMode === "CREATE" && (
                      <div>
                        <label className="mb-1 block text-xs uppercase text-muted">Team Name *</label>
                        <input
                          type="text"
                          value={form.teamName}
                          onChange={(e) => update("teamName", e.target.value)}
                          placeholder="Baker Street Irregulars"
                          className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors.teamName))} bg-board px-3.5 py-2 text-sm text-chalk focus:outline-none`}
                        />
                        <FieldError message={errors.teamName} />
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={lookupLoading}
                      onClick={handleCreateTeam}
                      className={buttonClasses("primary", "text-xs")}
                    >
                      {lookupLoading ? "Creating..." : form.teamMode === "SOLO" ? "Confirm Solo Entry" : "Get Team Code"}
                    </button>

                    {form.createdTeamCode && (
                      <div className="flex items-center justify-between rounded-sm border border-emerald-500/40 bg-emerald-950/30 px-4 py-3">
                        <div>
                          <p className="text-xs text-emerald-300">Share this code with teammates:</p>
                          <p className="font-display text-xl tracking-widest text-chalk">{form.createdTeamCode}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(form.createdTeamCode);
                            setCopiedCode(true);
                            window.setTimeout(() => setCopiedCode(false), 2000);
                          }}
                          className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-3 py-1.5 text-xs text-chalk"
                        >
                          {copiedCode ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                          {copiedCode ? "Copied" : "Copy"}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {form.teamMode === "JOIN" && (
                  <div className="space-y-4 rounded-sm border border-chalk/15 bg-ink p-4">
                    <div>
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          maxLength={8}
                          value={form.joinCode}
                          onChange={(e) => update("joinCode", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                          placeholder="TEAM CODE"
                          className={`min-w-0 w-full flex-1 rounded-sm border ${inputBorderClass(Boolean(errors.joinCode))} bg-board px-3.5 py-2 font-display uppercase tracking-widest text-chalk focus:outline-none`}
                        />
                        <button
                          type="button"
                          disabled={lookupLoading}
                          onClick={handleLookupTeam}
                          className={buttonClasses("ghost", "w-full shrink-0 whitespace-nowrap text-xs sm:w-auto")}
                        >
                          {lookupLoading ? "Searching..." : "Lookup Team"}
                        </button>
                      </div>
                      <FieldError message={errors.joinCode} />
                    </div>

                    {lookupResult && (
                      <div className="rounded-sm border border-tape/40 bg-board p-4">
                        <p className="font-display text-xs uppercase text-tape">Confirm Team Details</p>
                        <p className="mt-1 text-base font-medium text-chalk">
                          Team: {lookupResult.name || lookupResult.teamName}
                        </p>
                        <p className="text-sm text-muted">
                          Leader: {lookupResult.leaderName || lookupResult.leader?.name}
                        </p>
                        <button
                          type="button"
                          onClick={handleConfirmJoin}
                          disabled={lookupLoading}
                          className={buttonClasses("primary", "mt-3 text-xs")}
                        >
                          Confirm & Join Team
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {form.joinedTeam && (
                  <div className="flex items-center gap-2 text-xs text-emerald-300">
                    <CircleCheck className="size-4" /> Team configured cleanly. You can proceed.
                  </div>
                )}
              </div>
            )}

            {step === 3 && (
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  { key: "linkedin", name: "LinkedIn", label: "LinkedIn Profile URL", ph: "https://linkedin.com/in/username" },
                  { key: "github", name: "GitHub", label: "GitHub Profile URL", ph: "https://github.com/username" },
                  { key: "instagram", name: "Instagram", label: "Instagram Profile URL", ph: "https://instagram.com/username" },
                  { key: "twitter", name: "X / Twitter", label: "X / Twitter Profile URL", ph: "https://x.com/username" },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="mb-1 block text-xs uppercase text-muted">{f.label}</label>
                    <input
                      type="url"
                      value={form[f.key]}
                      onChange={(e) => {
                        const val = e.target.value;
                        update(f.key, val);
                        setErrors((prev) => ({
                          ...prev,
                          [f.key]: validateOptionalSocial(val, f.name, { platform: f.key }),
                        }));
                      }}
                      placeholder={f.ph}
                      className={`w-full rounded-sm border ${inputBorderClass(Boolean(errors[f.key]))} bg-ink px-3.5 py-2.5 text-sm text-chalk focus:outline-none`}
                    />
                    <FieldError message={errors[f.key]} />
                  </div>
                ))}
              </div>
            )}

            {step === 4 && (
              <div className="space-y-5">
                {collegeSocials.length > 0 && (
                  <div className="rounded-sm border border-chalk/15 bg-ink p-4">
                    <p className="font-display text-xs uppercase tracking-wider text-tape">
                      Follow Official College & Hackathon Handles
                    </p>
                    <div className="mt-3 flex flex-wrap gap-3">
                      {collegeSocials.map((s, i) => (
                        <a
                          key={i}
                          href={s.href || s.url || "#"}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-sm border border-chalk/20 px-3 py-1.5 text-xs text-chalk hover:border-tape hover:text-tape"
                        >
                          {s.label || s.platform} <ExternalLink className="size-3" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rounded-sm border border-emerald-500/35 bg-emerald-950/20 p-4">
                  <p className="font-display text-sm text-chalk">Official WhatsApp Channel (Mandatory)</p>
                  <p className="mt-1 text-xs text-muted">
                    All live announcements, PPT judging updates, and shortlist alerts are posted here.
                  </p>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 font-display text-xs text-emerald-300 underline"
                  >
                    Open WhatsApp Channel <ExternalLink className="size-3.5" />
                  </a>
                  <label className="mt-4 flex items-start gap-2.5 text-sm text-chalk">
                    <input
                      type="checkbox"
                      checked={form.whatsappJoined}
                      onChange={(e) => update("whatsappJoined", e.target.checked)}
                      className="mt-1 accent-evidence"
                    />
                    <span>I have joined the official WhatsApp channel.</span>
                  </label>
                  <FieldError message={errors.whatsappJoined} />
                </div>

                <div className="rounded-sm border border-indigo-400/35 bg-indigo-950/20 p-4">
                  <p className="font-display text-sm text-chalk">
                    Official Discord Server (Mandatory)
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    To stay updated, join our official Discord server for announcements, live updates, and direct help tickets with the organisers.
                  </p>
                  <a
                    href={discordUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 font-display text-xs text-indigo-300 underline"
                  >
                    Join Discord Server <ExternalLink className="size-3.5" />
                  </a>
                  <label className="mt-4 flex items-start gap-2.5 text-sm text-chalk">
                    <input
                      type="checkbox"
                      checked={form.discordJoined}
                      onChange={(e) => update("discordJoined", e.target.checked)}
                      className="mt-1 accent-evidence"
                    />
                    <span>I have joined the official Discord server.</span>
                  </label>
                  <FieldError message={errors.discordJoined} />
                </div>

                <div className="rounded-sm border border-[#c8b183]/35 bg-ink p-4">
                  <p className="font-display text-sm text-chalk">
                    Are you part of any GDG on Campus chapter ?
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-3" role="radiogroup" aria-label="Are you part of any GDG on Campus chapter ?">
                    {[
                      { value: true, label: "Yes" },
                      { value: false, label: "No" },
                    ].map((opt) => {
                      const active = Boolean(form.gdgChapterMember) === opt.value;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => update("gdgChapterMember", opt.value)}
                          className={`rounded-sm border px-4 py-2.5 font-display text-xs uppercase tracking-widest transition ${
                            active
                              ? "border-[#c8b183] bg-[#7a1118] text-[#f3ead8] shadow-[0_0_14px_rgba(122,17,24,0.45)]"
                              : "border-chalk/15 bg-board text-muted hover:border-[#c8b183]/50 hover:text-chalk"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="flex items-start gap-2.5 text-sm text-chalk">
                    <input
                      type="checkbox"
                      checked={form.termsAccepted}
                      onChange={(e) => update("termsAccepted", e.target.checked)}
                      className="mt-1 accent-evidence"
                    />
                    <span>
                      I have read and accept the{" "}
                      <Link to="/terms" target="_blank" className="text-tape underline">
                        Terms & Conditions
                      </Link>
                      .
                    </span>
                  </label>
                  <FieldError message={errors.termsAccepted} />
                </div>
              </div>
            )}

            <div className="mt-8 flex items-center justify-between border-t border-chalk/10 pt-5">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setErrors({});
                    setStep((s) => s - 1);
                  }}
                  className={buttonClasses("ghost", "text-xs")}
                >
                  Back
                </button>
              ) : (
                <span />
              )}

              {step < 4 ? (
                <button type="button" onClick={handleNext} className={buttonClasses("primary", "text-xs")}>
                  Next Step
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={submitting}
                  className={buttonClasses("primary", "text-xs disabled:opacity-60")}
                >
                  {submitting ? "Completing..." : "Finish Onboarding"}
                </button>
              )}
            </div>
          </form>
        </Container>
      </main>
    </>
  );
}
