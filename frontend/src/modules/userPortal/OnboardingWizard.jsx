import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Upload, Users, Copy, Check, ExternalLink, CircleCheck } from "lucide-react";
import Navbar from "@/components/layout/Navbar";
import Container from "@/components/ui/Container";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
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
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [lookupResult, setLookupResult] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
    } catch {
      // ignore storage quota
    }
  }, [form]);

  const hardwareFee = siteSettings?.hardwareFee ?? 100;
  const softwareFee = siteSettings?.softwareFee ?? 49;
  const whatsappUrl =
    siteSettings?.whatsappChannelUrl ||
    siteSettings?.whatsapp_channel_url ||
    "https://whatsapp.com/channel/";
  const collegeSocials = siteSettings?.socials || [];

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const uploaded = await uploadImageWebP(file, { scope: "user", purpose: "profile_image" });
      setForm((prev) => ({ ...prev, profilePhotoUrl: uploaded.url }));
      toast.success("Profile photo compressed (WebP) and uploaded!");
    } catch (err) {
      toast.error(err.message || "Photo upload failed.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleCreateTeam = async () => {
    if (form.teamMode === "CREATE" && !form.teamName.trim()) {
      toast.error("Please enter a team name.");
      return;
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
    const code = form.joinCode.trim().toUpperCase();
    if (code.length !== 8) {
      toast.error("Team join code must be 8 characters.");
      return;
    }
    setLookupLoading(true);
    setLookupResult(null);
    try {
      const res = await api.get("/teams/lookup", { query: { code } });
      setLookupResult(res);
    } catch (err) {
      toast.error(err.message || "Team not found.");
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
    if (!form.whatsappJoined) {
      toast.error("Please join the official WhatsApp channel and check the confirmation box.");
      return;
    }
    if (!form.termsAccepted) {
      toast.error("Please accept the Terms & Conditions to complete onboarding.");
      return;
    }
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

  const STEPS = ["Track & Profile", "Team Setup", "Your Socials", "WhatsApp & Terms"];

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
                        onClick={() => setForm({ ...form, track: t.id })}
                        className={`rounded-sm border p-4 text-left transition ${
                          form.track === t.id
                            ? "border-evidence bg-evidence/15 text-chalk"
                            : "border-chalk/15 bg-ink text-muted hover:text-chalk"
                        }`}
                      >
                        <p className="font-display text-base">{t.label}</p>
                        <p className="mt-1 text-xs text-tape">₹{t.fee} per person</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs uppercase text-muted">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 text-sm text-chalk"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs uppercase text-muted">College / University *</label>
                    <input
                      type="text"
                      required
                      value={form.college}
                      onChange={(e) => setForm({ ...form, college: e.target.value })}
                      className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 text-sm text-chalk"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs uppercase text-muted">Department</label>
                    <input
                      type="text"
                      value={form.department}
                      onChange={(e) => setForm({ ...form, department: e.target.value })}
                      className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 text-sm text-chalk"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs uppercase text-muted">Year of Study</label>
                    <input
                      type="text"
                      value={form.yearOfStudy}
                      onChange={(e) => setForm({ ...form, yearOfStudy: e.target.value })}
                      placeholder="e.g., 2nd Year"
                      className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 text-sm text-chalk"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs uppercase text-muted">
                    Profile Photo (Auto-compressed to WebP)
                  </label>
                  <div className="flex items-center gap-4">
                    {form.profilePhotoUrl && (
                      <img
                        src={form.profilePhotoUrl}
                        alt="Profile preview"
                        className="size-14 rounded-full object-cover ring-2 ring-tape/50"
                      />
                    )}
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-sm border border-chalk/25 bg-ink px-4 py-2 text-xs text-chalk hover:border-tape">
                      <Upload className="size-4" />
                      {uploadingPhoto ? "Compressing & Uploading..." : "Upload Photo"}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    { id: "SOLO", label: "Participate Solo (1)" },
                    { id: "CREATE", label: "Create New Team (2–5)" },
                    { id: "JOIN", label: "Join via 8-Char Code" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setForm({ ...form, teamMode: m.id })}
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
                          onChange={(e) => setForm({ ...form, teamName: e.target.value })}
                          placeholder="Baker Street Irregulars"
                          className="w-full rounded-sm border border-chalk/20 bg-board px-3.5 py-2 text-sm text-chalk"
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={lookupLoading}
                      onClick={handleCreateTeam}
                      className={buttonClasses("primary", "text-xs")}
                    >
                      {lookupLoading ? "Creating..." : form.teamMode === "SOLO" ? "Confirm Solo Entry" : "Generate 8-Char Team Code"}
                    </button>

                    {form.createdTeamCode && (
                      <div className="flex items-center justify-between rounded-sm border border-emerald-500/40 bg-emerald-950/30 px-4 py-3">
                        <div>
                          <p className="text-xs text-emerald-300">Share this code with teammates:</p>
                          <p className="font-display text-xl tracking-widest text-chalk">
                            {form.createdTeamCode}
                          </p>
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
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={8}
                        value={form.joinCode}
                        onChange={(e) => setForm({ ...form, joinCode: e.target.value.toUpperCase() })}
                        placeholder="8-CHAR CODE"
                        className="flex-1 rounded-sm border border-chalk/20 bg-board px-3.5 py-2 font-display uppercase tracking-widest text-chalk"
                      />
                      <button
                        type="button"
                        disabled={lookupLoading}
                        onClick={handleLookupTeam}
                        className={buttonClasses("ghost", "text-xs")}
                      >
                        {lookupLoading ? "Searching..." : "Lookup Team"}
                      </button>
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
                  { key: "linkedin", label: "LinkedIn Profile URL", ph: "https://linkedin.com/in/..." },
                  { key: "github", label: "GitHub Profile URL", ph: "https://github.com/..." },
                  { key: "instagram", label: "Instagram Handle / URL", ph: "@username" },
                  { key: "twitter", label: "X / Twitter Handle / URL", ph: "@username" },
                ].map((f) => (
                  <div key={f.key}>
                    <label className="mb-1 block text-xs uppercase text-muted">{f.label}</label>
                    <input
                      type="text"
                      value={form[f.key]}
                      onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                      placeholder={f.ph}
                      className="w-full rounded-sm border border-chalk/20 bg-ink px-3.5 py-2.5 text-sm text-chalk"
                    />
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
                      onChange={(e) => setForm({ ...form, whatsappJoined: e.target.checked })}
                      className="mt-1 accent-evidence"
                    />
                    <span>I have joined the official WhatsApp channel.</span>
                  </label>
                </div>

                <label className="flex items-start gap-2.5 text-sm text-chalk">
                  <input
                    type="checkbox"
                    checked={form.termsAccepted}
                    onChange={(e) => setForm({ ...form, termsAccepted: e.target.checked })}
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
              </div>
            )}

            <div className="mt-8 flex items-center justify-between border-t border-chalk/10 pt-5">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s - 1)}
                  className={buttonClasses("ghost", "text-xs")}
                >
                  Back
                </button>
              ) : (
                <span />
              )}

              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className={buttonClasses("primary", "text-xs")}
                >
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
