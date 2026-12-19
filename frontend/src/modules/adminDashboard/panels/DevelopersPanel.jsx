import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Code2,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Mail,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { LOCAL_DEVELOPERS } from "@/sections/Footer/developers";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";

/* -------------------------------------------------------------------------- */
/* Team Presets & Visual Accents (matches DeveloperShowcase.jsx)              */
/* -------------------------------------------------------------------------- */

const TEAM_PRESETS = [
  {
    key: "Frontend",
    label: "Frontend",
    defaultPost: "Frontend Developer",
    badgeCls: "border-[#38bdf8]/50 bg-[#38bdf8]/10 text-[#7dd3fc]",
    activeCls: "border-[#38bdf8] bg-[#38bdf8]/15 text-[#7dd3fc]",
  },
  {
    key: "Backend",
    label: "Backend",
    defaultPost: "Backend Developer",
    badgeCls: "border-[#34d399]/50 bg-[#34d399]/10 text-[#6ee7b7]",
    activeCls: "border-[#34d399] bg-[#34d399]/15 text-[#6ee7b7]",
  },
  {
    key: "Database",
    label: "Database",
    defaultPost: "Database Engineer",
    badgeCls: "border-[#a78bfa]/50 bg-[#a78bfa]/10 text-[#c4b5fd]",
    activeCls: "border-[#a78bfa] bg-[#a78bfa]/15 text-[#c4b5fd]",
  },
  {
    key: "Full Stack",
    label: "Full Stack",
    defaultPost: "Full Stack Developer",
    badgeCls: "border-[#e5a83b]/50 bg-[#e5a83b]/10 text-[#f3c569]",
    activeCls: "border-[#e5a83b] bg-[#e5a83b]/15 text-[#f3c569]",
  },
  {
    key: "UI/UX",
    label: "UI/UX",
    defaultPost: "UI/UX Designer",
    badgeCls: "border-pink-400/50 bg-pink-500/10 text-pink-300",
    activeCls: "border-pink-400 bg-pink-500/15 text-pink-300",
  },
  {
    key: "DevOps",
    label: "DevOps",
    defaultPost: "DevOps Engineer",
    badgeCls: "border-amber-400/50 bg-amber-500/10 text-amber-300",
    activeCls: "border-amber-400 bg-amber-500/15 text-amber-300",
  },
];

function getTeamMeta(raw) {
  const s = String(raw || "").trim().toLowerCase();
  const match = TEAM_PRESETS.find((t) => t.key.toLowerCase() === s);
  if (match) return match;
  if (/front/.test(s)) return TEAM_PRESETS[0];
  if (/back|server|api/.test(s)) return TEAM_PRESETS[1];
  if (/database|\bdb\b|sql|mongo/.test(s)) return TEAM_PRESETS[2];
  return {
    key: raw || "Developer",
    label: raw || "Developer",
    defaultPost: raw ? `${raw} Developer` : "Developer",
    badgeCls: "border-[#e5a83b]/50 bg-[#e5a83b]/10 text-[#f3c569]",
    activeCls: "border-[#e5a83b] bg-[#e5a83b]/15 text-[#f3c569]",
  };
}

/* -------------------------------------------------------------------------- */
/* Strict Social Handle Format Validators                                     */
/* -------------------------------------------------------------------------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const GITHUB_HANDLE_RE = /^@?[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;
const GITHUB_URL_RE =
  /^https?:\/\/(?:www\.)?github\.com\/[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?\/?$/i;
const LINKEDIN_URL_RE =
  /^https?:\/\/(?:[a-z]{2,3}\.)?(?:www\.)?linkedin\.com\/(?:in|pub)\/[a-zA-Z0-9._%-]{2,100}\/?$/i;
const INSTAGRAM_HANDLE_RE = /^@?[a-zA-Z0-9._]{1,30}$/;
const INSTAGRAM_URL_RE =
  /^https?:\/\/(?:www\.)?instagram\.com\/[a-zA-Z0-9._]{1,30}\/?$/i;
const TWITTER_HANDLE_RE = /^@?[a-zA-Z0-9_]{1,15}$/;
const TWITTER_URL_RE =
  /^https?:\/\/(?:www\.)?(?:twitter\.com|x\.com)\/[a-zA-Z0-9_]{1,15}\/?$/i;

function validateSocialField(field, rawValue) {
  const val = String(rawValue || "").trim();
  if (!val) return { valid: true, empty: true, normalized: "", error: "" };

  if (field === "email") {
    if (!EMAIL_RE.test(val)) {
      return {
        valid: false,
        empty: false,
        normalized: "",
        error: "Enter a valid email address (e.g. dev@moriarty.in).",
      };
    }
    return { valid: true, empty: false, normalized: `mailto:${val}`, error: "" };
  }

  if (field === "github") {
    if (GITHUB_HANDLE_RE.test(val)) {
      return {
        valid: true,
        empty: false,
        normalized: `https://github.com/${val.replace(/^@/, "")}`,
        error: "",
      };
    }
    const withProto = /^https?:\/\//i.test(val) ? val : `https://${val}`;
    if (GITHUB_URL_RE.test(withProto)) {
      return { valid: true, empty: false, normalized: withProto, error: "" };
    }
    return {
      valid: false,
      empty: false,
      normalized: "",
      error: "Use @username or https://github.com/username",
    };
  }

  if (field === "linkedin") {
    const withProto = /^https?:\/\//i.test(val) ? val : `https://${val}`;
    if (LINKEDIN_URL_RE.test(withProto)) {
      return { valid: true, empty: false, normalized: withProto, error: "" };
    }
    return {
      valid: false,
      empty: false,
      normalized: "",
      error: "Use https://linkedin.com/in/your-handle",
    };
  }

  if (field === "instagram") {
    if (INSTAGRAM_HANDLE_RE.test(val)) {
      return {
        valid: true,
        empty: false,
        normalized: `https://instagram.com/${val.replace(/^@/, "")}`,
        error: "",
      };
    }
    const withProto = /^https?:\/\//i.test(val) ? val : `https://${val}`;
    if (INSTAGRAM_URL_RE.test(withProto)) {
      return { valid: true, empty: false, normalized: withProto, error: "" };
    }
    return {
      valid: false,
      empty: false,
      normalized: "",
      error: "Use @handle or https://instagram.com/handle",
    };
  }

  if (field === "twitter") {
    if (TWITTER_HANDLE_RE.test(val)) {
      return {
        valid: true,
        empty: false,
        normalized: `https://x.com/${val.replace(/^@/, "")}`,
        error: "",
      };
    }
    const withProto = /^https?:\/\//i.test(val) ? val : `https://${val}`;
    if (TWITTER_URL_RE.test(withProto)) {
      return { valid: true, empty: false, normalized: withProto, error: "" };
    }
    return {
      valid: false,
      empty: false,
      normalized: "",
      error: "Use @handle or https://x.com/handle",
    };
  }

  if (field === "portfolio") {
    const withProto = /^https?:\/\//i.test(val) ? val : `https://${val}`;
    try {
      const parsed = new URL(withProto);
      if (
        (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
        !parsed.hostname.includes(".")
      ) {
        throw new Error("bad");
      }
      return { valid: true, empty: false, normalized: parsed.toString(), error: "" };
    } catch {
      return {
        valid: false,
        empty: false,
        normalized: "",
        error: "Use a valid website URL (e.g. https://yourname.dev)",
      };
    }
  }

  return { valid: true, empty: false, normalized: val, error: "" };
}

const SOCIAL_FIELDS = [
  { key: "email", label: "Email", placeholder: "dev@example.com", shortLabel: "Email" },
  { key: "github", label: "GitHub", placeholder: "@username or https://github.com/username", shortLabel: "GitHub" },
  { key: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/in/username", shortLabel: "LinkedIn" },
  { key: "instagram", label: "Instagram", placeholder: "@handle or https://instagram.com/handle", shortLabel: "Instagram" },
  { key: "twitter", label: "X / Twitter", placeholder: "@handle or https://x.com/handle", shortLabel: "Twitter" },
  { key: "portfolio", label: "Portfolio / Website", placeholder: "https://yourportfolio.dev", shortLabel: "Profile" },
];

const EMPTY_FORM = {
  name: "",
  team: "Frontend",
  post: "",
  bio: "",
  image: "",
  email: "",
  github: "",
  linkedin: "",
  instagram: "",
  twitter: "",
  portfolio: "",
};

function devFromApi(d) {
  return {
    name: d?.name || "",
    team: d?.team || d?.role || "Frontend",
    post: d?.post || "",
    bio: d?.bio || "",
    image: d?.image || d?.photoUrl || "",
    email: d?.email || "",
    github: d?.github || "",
    linkedin: d?.linkedin || "",
    instagram: d?.instagram || "",
    twitter: d?.twitter || "",
    portfolio: d?.link || d?.portfolio || d?.website || "",
  };
}

function devToApi(form) {
  const out = {
    name: form.name.trim(),
    team: form.team.trim() || "Frontend",
  };
  if (form.post.trim()) out.post = form.post.trim();
  if (form.bio.trim()) out.bio = form.bio.trim();
  if (form.image.trim()) out.image = form.image.trim();
  if (form.email.trim()) out.email = form.email.trim();
  const gh = validateSocialField("github", form.github);
  if (!gh.empty && gh.valid) out.github = gh.normalized;
  const li = validateSocialField("linkedin", form.linkedin);
  if (!li.empty && li.valid) out.linkedin = li.normalized;
  const ig = validateSocialField("instagram", form.instagram);
  if (!ig.empty && ig.valid) out.instagram = ig.normalized;
  const tw = validateSocialField("twitter", form.twitter);
  if (!tw.empty && tw.valid) out.twitter = tw.normalized;
  const pf = validateSocialField("portfolio", form.portfolio);
  if (!pf.empty && pf.valid) out.link = pf.normalized;
  return out;
}

function getInitials(name) {
  return (
    String(name || "?")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("") || "?"
  );
}

function DevAvatar({ src, name, className = "size-20 text-xl" }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <span
        className={`grid shrink-0 select-none place-items-center rounded-full bg-gradient-to-br from-[#fbe7a1] to-[#b9821f] font-display font-bold text-[#2b1d04] ${className}`}
      >
        {getInitials(name)}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={name || "Developer"}
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-full object-cover ${className}`}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* Main Panel                                                                 */
/* -------------------------------------------------------------------------- */

export default function DevelopersPanel() {
  const toast = useToast();
  const [developers, setDevelopers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingIndex, setEditingIndex] = useState(null);
  const [previewMode, setPreviewMode] = useState("CARD"); // CARD | DOCK
  const [deleteTargetIndex, setDeleteTargetIndex] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/developers");
      const list = Array.isArray(res?.developers) ? res.developers.map(devFromApi) : [];
      setDevelopers(list);
    } catch (err) {
      toast.error(err.message || "Could not load developers.");
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const socialValidation = useMemo(() => {
    const map = {};
    let errorCount = 0;
    const validLinks = [];
    for (const f of SOCIAL_FIELDS) {
      const res = validateSocialField(f.key, form[f.key]);
      map[f.key] = res;
      if (!res.valid) errorCount += 1;
      else if (!res.empty) {
        validLinks.push({ key: f.key, label: f.shortLabel, href: res.normalized });
      }
    }
    return { map, errorCount, validLinks };
  }, [form]);

  const photoError = useMemo(() => {
    const img = form.image.trim();
    if (!img) return "";
    if (/^(https?:\/\/|\/assets\/)/i.test(img)) return "";
    return "Photo must be an uploaded image or valid https:// URL.";
  }, [form.image]);

  const totalErrors = socialValidation.errorCount + (photoError ? 1 : 0);

  const persistList = async (nextList, successMsg) => {
    setSaving(true);
    try {
      const payload = nextList.map(devToApi);
      const res = await api.put("/admin/developers", { developers: payload });
      const saved = Array.isArray(res?.developers) ? res.developers.map(devFromApi) : nextList;
      setDevelopers(saved);
      toast.success(successMsg);
      return true;
    } catch (err) {
      toast.error(err.message || "Could not save developers.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (file) => {
    if (!file || uploadingPhoto) return;
    setUploadingPhoto(true);
    try {
      const up = await uploadImageWebP(file, { scope: "admin", purpose: "developer_photo" });
      setForm((prev) => ({ ...prev, image: up.url }));
      toast.success("Profile photo compressed (WebP) & uploaded.");
    } catch (err) {
      toast.error(err.message || "Photo upload failed.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Developer name is required.");
      return;
    }
    if (totalErrors > 0) {
      toast.error("Please fix the highlighted social handle or photo format errors first.");
      return;
    }

    const nextList =
      editingIndex !== null
        ? developers.map((d, idx) => (idx === editingIndex ? { ...form } : d))
        : [...developers, { ...form }];

    const ok = await persistList(
      nextList,
      editingIndex !== null ? `Updated ${form.name.trim()}.` : `Added ${form.name.trim()} to Meet the Developers.`
    );
    if (ok) {
      setForm(EMPTY_FORM);
      setEditingIndex(null);
    }
  };

  const startEdit = (idx) => {
    setEditingIndex(idx);
    setForm({ ...EMPTY_FORM, ...developers[idx] });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const customizeBuiltIn = (localDev) => {
    const existingIdx = developers.findIndex(
      (d) => d.name.trim().toLowerCase() === localDev.name.trim().toLowerCase()
    );
    if (existingIdx !== -1) {
      startEdit(existingIdx);
      toast.info(`Loaded existing override for ${localDev.name}.`);
      return;
    }
    setEditingIndex(null);
    setForm({
      ...EMPTY_FORM,
      name: localDev.name || "",
      team: localDev.team || "Frontend",
      post: localDev.post || "",
      image: localDev.image || "",
      bio: "",
    });
    toast.info(`Pre-filled ${localDev.name} — add real bio & social handles to customize their card.`);
  };

  const moveDeveloper = async (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= developers.length || saving) return;
    const next = [...developers];
    [next[idx], next[target]] = [next[target], next[idx]];
    await persistList(next, "Developer display order updated.");
  };

  const confirmDelete = async () => {
    if (deleteTargetIndex === null || saving) return;
    const removedName = developers[deleteTargetIndex]?.name || "Developer";
    const next = developers.filter((_, idx) => idx !== deleteTargetIndex);
    const ok = await persistList(next, `Deleted ${removedName} from database.`);
    if (ok) {
      if (editingIndex === deleteTargetIndex) {
        setEditingIndex(null);
        setForm(EMPTY_FORM);
      } else if (editingIndex !== null && editingIndex > deleteTargetIndex) {
        setEditingIndex((prev) => prev - 1);
      }
      setDeleteTargetIndex(null);
    }
  };

  const previewTeam = getTeamMeta(form.team);
  const previewName = form.name.trim() || "Developer Name";
  const previewPost = form.post.trim() || previewTeam.defaultPost;
  const previewBio =
    form.bio.trim() ||
    "Architecting seamless interfaces, resilient APIs, and detective-grade polish for Moriarty 2K27.";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl text-chalk">Meet the Developers</h2>
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#e5a83b]/40 bg-[#e5a83b]/10 px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wider text-[#f3c569]">
              <Code2 className="size-3" /> {developers.length} Custom · {LOCAL_DEVELOPERS.length} Built-in
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            Add or customize developer dossier cards shown in the footer &ldquo;Meet the Developers&rdquo; showcase. Existing built-in landing page developers remain intact unless overridden by matching name.
          </p>
        </div>
      </div>

      {/* Main 2-Column Studio Workspace */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_370px] xl:items-start">
        {/* Left: Developer Form */}
        <form
          noValidate
          onSubmit={handleSubmit}
          className="space-y-5 rounded-sm border border-chalk/15 bg-board p-5 shadow-lg"
        >
          <div className="flex items-center justify-between border-b border-chalk/10 pb-3">
            <p className="flex items-center gap-2 font-display text-xs uppercase tracking-[0.18em] text-tape">
              {editingIndex !== null ? (
                <>
                  <Pencil className="size-3.5" /> Editing Developer Profile
                </>
              ) : (
                <>
                  <UserPlus className="size-3.5" /> Add Developer Profile
                </>
              )}
            </p>
            {editingIndex !== null && (
              <button
                type="button"
                onClick={() => {
                  setEditingIndex(null);
                  setForm(EMPTY_FORM);
                }}
                className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2.5 py-1 text-[11px] text-muted transition hover:border-chalk/40 hover:text-chalk"
              >
                <X className="size-3" /> Cancel Edit
              </button>
            )}
          </div>

          {/* Row 1: Name & Post */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                Developer Name <span className="text-evidence-glow">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Souradeep Tarafdar"
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk placeholder:text-muted/50 focus:border-[#e5a83b] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                Role / Post Title
              </label>
              <input
                type="text"
                maxLength={100}
                value={form.post}
                onChange={(e) => setForm((p) => ({ ...p, post: e.target.value }))}
                placeholder={`e.g. ${previewTeam.defaultPost}`}
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk placeholder:text-muted/50 focus:border-[#e5a83b] focus:outline-none"
              />
            </div>
          </div>

          {/* Row 2: Team Badge Selector */}
          <div>
            <label className="mb-2 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              Team / Specialty Badge
            </label>
            <div className="flex flex-wrap gap-2">
              {TEAM_PRESETS.map((preset) => {
                const active = form.team.toLowerCase() === preset.key.toLowerCase();
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, team: preset.key }))}
                    className={`rounded-full border px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider transition ${
                      active
                        ? preset.activeCls
                        : "border-chalk/15 bg-ink text-muted hover:border-chalk/30 hover:text-chalk"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 3: Profile Photo Dropzone */}
          <div>
            <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
              Profile Photo
            </label>
            <div className="flex flex-col gap-3 rounded-sm border border-dashed border-[#e5a83b]/35 bg-ink/70 p-3.5 sm:flex-row sm:items-center">
              <DevAvatar
                src={form.image}
                name={previewName}
                className="size-14 ring-2 ring-[#e5a83b]/40 text-base"
              />
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-[#e5a83b]/50 bg-[#e5a83b]/10 px-3 py-1.5 font-display text-xs text-[#f3c569] transition hover:bg-[#e5a83b]/20 ${
                      uploadingPhoto ? "pointer-events-none opacity-50" : ""
                    }`}
                  >
                    <Upload className="size-3.5" />
                    {uploadingPhoto ? "Uploading WebP..." : "Upload Photo (WebP)"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={uploadingPhoto}
                      onChange={(e) => {
                        handlePhotoUpload(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </label>
                  {form.image && (
                    <button
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, image: "" }))}
                      className="inline-flex items-center gap-1 rounded-sm border border-evidence/40 px-2.5 py-1.5 text-xs text-evidence-glow hover:bg-evidence/15"
                    >
                      <X className="size-3" /> Remove
                    </button>
                  )}
                </div>
                <div className="relative">
                  <ImageIcon className="pointer-events-none absolute left-2.5 top-2 size-3.5 text-muted" />
                  <input
                    type="text"
                    value={form.image}
                    onChange={(e) => setForm((p) => ({ ...p, image: e.target.value }))}
                    placeholder="Or paste https://... image URL"
                    className={`w-full rounded-sm border ${
                      photoError ? "border-evidence" : "border-chalk/15"
                    } bg-board py-1.5 pl-8 pr-3 text-xs text-chalk placeholder:text-muted/50 focus:border-[#e5a83b] focus:outline-none`}
                  />
                </div>
                {photoError && (
                  <p className="flex items-center gap-1 text-[11px] text-evidence-glow">
                    <AlertCircle className="size-3 shrink-0" /> {photoError}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Row 4: Bio */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
                Short Bio
              </label>
              <span className="font-mono text-[10px] text-muted">{form.bio.length} / 280</span>
            </div>
            <textarea
              rows={3}
              maxLength={280}
              value={form.bio}
              onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
              placeholder="Write a crisp 1–2 sentence bio about what you built for Moriarty 2K27..."
              className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk placeholder:text-muted/50 focus:border-[#e5a83b] focus:outline-none"
            />
          </div>

          {/* Row 5: Format-Validated Social Handles */}
          <div className="space-y-3 border-t border-chalk/10 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-tape">
                Social Handles (Format Validated)
              </p>
              <span className="text-[11px] text-muted">
                Enter full URLs or @handles (validated live)
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {SOCIAL_FIELDS.map((field) => {
                const state = socialValidation.map[field.key];
                const hasError = !state.empty && !state.valid;
                const isValid = !state.empty && state.valid;
                return (
                  <div key={field.key} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="font-mono text-[10px] uppercase tracking-wider text-muted">
                        {field.label}
                      </label>
                      {isValid && (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-300">
                          <CheckCircle2 className="size-3" /> Valid
                        </span>
                      )}
                      {hasError && (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-evidence-glow">
                          <AlertCircle className="size-3" /> Invalid
                        </span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={form[field.key]}
                      onChange={(e) => setForm((p) => ({ ...p, [field.key]: e.target.value }))}
                      placeholder={field.placeholder}
                      className={`w-full rounded-sm border px-3 py-1.5 text-xs text-chalk placeholder:text-muted/45 focus:outline-none ${
                        hasError
                          ? "border-evidence bg-evidence/5 focus:border-evidence"
                          : isValid
                            ? "border-emerald-500/45 bg-ink focus:border-emerald-400"
                            : "border-chalk/20 bg-ink focus:border-[#e5a83b]"
                      }`}
                    />
                    {hasError ? (
                      <p className="text-[11px] text-evidence-glow">{state.error}</p>
                    ) : isValid && field.key !== "email" ? (
                      <p className="truncate font-mono text-[10px] text-muted/80">
                        → {state.normalized}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={saving || uploadingPhoto || totalErrors > 0 || !form.name.trim()}
            className={buttonClasses(
              "primary",
              "w-full gap-2 py-2.5 text-xs disabled:cursor-not-allowed disabled:opacity-45"
            )}
          >
            {editingIndex !== null ? (
              <>
                <CheckCircle2 className="size-4" /> {saving ? "Saving..." : "Save Developer Changes"}
              </>
            ) : (
              <>
                <Plus className="size-4" /> {saving ? "Publishing..." : "Publish Developer Profile"}
              </>
            )}
          </button>
        </form>

        {/* Right: Sticky Live Preview Stage */}
        <div className="space-y-3 xl:sticky xl:top-6">
          <div className="overflow-hidden rounded-sm border border-[#e5a83b]/30 bg-board shadow-xl">
            {/* Preview Top Bar */}
            <div className="flex items-center justify-between border-b border-chalk/10 bg-ink px-4 py-2.5">
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-[#f3c569]">
                <Sparkles className="size-3.5" /> Live Developer View
              </span>
              <div className="flex items-center gap-1 rounded-sm border border-chalk/15 bg-board p-0.5 text-[10px]">
                {[
                  { id: "CARD", label: "Big Card" },
                  { id: "DOCK", label: "Footer Dock" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPreviewMode(m.id)}
                    className={`rounded-sm px-2 py-0.5 font-mono uppercase transition ${
                      previewMode === m.id
                        ? "bg-[#e5a83b]/20 text-[#f3c569]"
                        : "text-muted hover:text-chalk"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Radial Spotlight Stage */}
            <div
              className="flex min-h-[390px] items-center justify-center p-6"
              style={{
                background:
                  "radial-gradient(circle at 50% 28%, rgba(229,168,59,0.13) 0%, rgba(11,11,16,0.96) 72%)",
              }}
            >
              {previewMode === "CARD" ? (
                <div className="relative w-full max-w-[310px] rounded-xl border border-[#e5a83b]/45 bg-[#120d0d]/95 p-6 text-center shadow-[0_0_40px_rgba(229,168,59,0.12)]">
                  <div className="mx-auto flex size-28 items-center justify-center overflow-hidden rounded-full ring-2 ring-[#e5a83b]/75 ring-offset-4 ring-offset-[#120d0d]">
                    <DevAvatar src={form.image} name={previewName} className="size-full text-2xl" />
                  </div>

                  <h3 className="mt-4 font-display text-xl font-bold text-chalk">
                    {previewName}
                  </h3>
                  <p className="mt-1 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#e5a83b]">
                    {previewPost}
                  </p>
                  <span
                    className={`mt-2.5 inline-block rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${previewTeam.badgeCls}`}
                  >
                    {previewTeam.label}
                  </span>

                  <div className="mx-auto my-4 h-px w-2/3 bg-gradient-to-r from-transparent via-[#e5a83b]/60 to-transparent" />

                  <p className="text-xs leading-relaxed text-chalk/80">{previewBio}</p>

                  {socialValidation.validLinks.length > 0 ? (
                    <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                      {socialValidation.validLinks.map((s) => (
                        <a
                          key={s.key}
                          href={s.href}
                          target={s.key === "email" ? undefined : "_blank"}
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-full border border-[#e5a83b]/35 bg-[#e5a83b]/10 px-2.5 py-1 font-mono text-[10px] text-[#f3c569] transition hover:border-[#fbe7a1] hover:bg-[#e5a83b]/20"
                        >
                          {s.key === "email" ? (
                            <Mail className="size-2.5" />
                          ) : s.key === "portfolio" ? (
                            <Globe className="size-2.5" />
                          ) : (
                            <ExternalLink className="size-2.5" />
                          )}
                          {s.label}
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-4 font-mono text-[10px] text-muted/70">
                      Add valid social handles to preview links
                    </p>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 text-center">
                  <div className="rounded-full p-0.5 ring-2 ring-[#e5a83b]/60 shadow-[0_0_24px_rgba(229,168,59,0.2)]">
                    <DevAvatar src={form.image} name={previewName} className="size-20 text-xl" />
                  </div>
                  <div>
                    <p className="font-display text-sm text-chalk">{previewName}</p>
                    <span
                      className={`mt-1 inline-block rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${previewTeam.badgeCls}`}
                    >
                      {previewTeam.label}
                    </span>
                  </div>
                  <p className="max-w-[240px] text-[11px] text-muted">
                    Clicking this avatar in the Footer &ldquo;Meet the Developers&rdquo; drawer opens the full gold dossier card.
                  </p>
                </div>
              )}
            </div>

            {/* Live Validation Footer */}
            <div className="flex items-center justify-between border-t border-chalk/10 bg-ink px-4 py-2 text-[11px]">
              <span className="text-muted">Validation Status</span>
              {totalErrors > 0 ? (
                <span className="inline-flex items-center gap-1 font-mono text-evidence-glow">
                  <AlertCircle className="size-3.5" /> {totalErrors} format error{totalErrors === 1 ? "" : "s"}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-mono text-emerald-300">
                  <CheckCircle2 className="size-3.5" /> Ready to Publish
                </span>
              )}
            </div>
          </div>

          {/* Built-in Landing Page Developers Quick-Customize Strip */}
          <div className="rounded-sm border border-chalk/15 bg-ink/80 p-3.5">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-tape">
              Built-in Landing Page Developers ({LOCAL_DEVELOPERS.length})
            </p>
            <p className="mt-1 text-[11px] text-muted">
              Already live in the footer. Click any name to customize their bio, photo, or social links from here:
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {LOCAL_DEVELOPERS.map((d) => {
                const isOverridden = developers.some(
                  (remote) => remote.name.trim().toLowerCase() === d.name.trim().toLowerCase()
                );
                return (
                  <button
                    key={d.name}
                    type="button"
                    onClick={() => customizeBuiltIn(d)}
                    className={`inline-flex items-center gap-1 rounded-sm border px-2 py-1 text-[11px] transition ${
                      isOverridden
                        ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-300 hover:border-emerald-400"
                        : "border-chalk/15 bg-board text-chalk/85 hover:border-[#e5a83b]/60 hover:text-[#f3c569]"
                    }`}
                  >
                    <span>{d.name}</span>
                    {isOverridden && <CheckCircle2 className="size-3" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Published Developers Roster */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg text-chalk">
            Published Custom Developers ({developers.length})
          </h3>
        </div>

        {loading ? (
          <div className="rounded-sm border border-chalk/15 bg-board p-8 text-center text-sm text-muted">
            Loading developer profiles...
          </div>
        ) : developers.length === 0 ? (
          <div className="rounded-sm border border-dashed border-chalk/15 bg-board/60 p-10 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full border border-[#e5a83b]/30 bg-[#e5a83b]/10 text-[#f3c569]">
              <Code2 className="size-5" />
            </div>
            <p className="mt-3 font-display text-sm text-chalk">
              No custom developer profiles published yet
            </p>
            <p className="mt-1 text-xs text-muted">
              The {LOCAL_DEVELOPERS.length} built-in developers remain live on the landing page. Add a developer above or click a built-in name to customize their card.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {developers.map((dev, idx) => {
              const tMeta = getTeamMeta(dev.team);
              const socialsCount = SOCIAL_FIELDS.filter((f) => String(dev[f.key] || "").trim()).length;
              return (
                <div
                  key={`${dev.name}-${idx}`}
                  className="flex flex-col justify-between rounded-sm border border-chalk/15 bg-board p-4 transition hover:border-[#e5a83b]/40"
                >
                  <div>
                    <div className="flex items-start gap-3">
                      <DevAvatar
                        src={dev.image}
                        name={dev.name}
                        className="size-14 ring-2 ring-[#e5a83b]/50 text-base"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-display text-base text-chalk">{dev.name}</p>
                        <p className="truncate font-mono text-[10px] uppercase tracking-wider text-[#e5a83b]">
                          {dev.post || tMeta.defaultPost}
                        </p>
                        <span
                          className={`mt-1.5 inline-block rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${tMeta.badgeCls}`}
                        >
                          {tMeta.label}
                        </span>
                      </div>
                    </div>

                    {dev.bio && (
                      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted">
                        {dev.bio}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {SOCIAL_FIELDS.map((f) => {
                        const raw = String(dev[f.key] || "").trim();
                        if (!raw) return null;
                        const res = validateSocialField(f.key, raw);
                        if (!res.valid) return null;
                        return (
                          <a
                            key={f.key}
                            href={res.normalized}
                            target={f.key === "email" ? undefined : "_blank"}
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-sm border border-chalk/15 bg-ink px-2 py-0.5 font-mono text-[10px] text-chalk/80 hover:border-[#e5a83b]/50 hover:text-[#f3c569]"
                          >
                            {f.shortLabel}
                          </a>
                        );
                      })}
                      {socialsCount === 0 && (
                        <span className="text-[11px] text-muted/60">No socials linked</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-chalk/10 pt-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0 || saving}
                        onClick={() => moveDeveloper(idx, -1)}
                        title="Move earlier"
                        className="rounded-sm border border-chalk/15 p-1 text-muted hover:border-chalk/30 hover:text-chalk disabled:opacity-30"
                      >
                        <ArrowUp className="size-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === developers.length - 1 || saving}
                        onClick={() => moveDeveloper(idx, 1)}
                        title="Move later"
                        className="rounded-sm border border-chalk/15 p-1 text-muted hover:border-chalk/30 hover:text-chalk disabled:opacity-30"
                      >
                        <ArrowDown className="size-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(idx)}
                        className="inline-flex items-center gap-1 rounded-sm border border-chalk/20 px-2.5 py-1 text-xs text-chalk hover:border-[#e5a83b]"
                      >
                        <Pencil className="size-3" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTargetIndex(idx)}
                        className="inline-flex items-center gap-1 rounded-sm border border-evidence/40 bg-evidence/10 px-2.5 py-1 text-xs text-evidence-glow hover:border-evidence hover:bg-evidence/20"
                      >
                        <Trash2 className="size-3" /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={deleteTargetIndex !== null}
        onClose={() => !saving && setDeleteTargetIndex(null)}
        title="Delete Developer Profile"
      >
        {deleteTargetIndex !== null && developers[deleteTargetIndex] && (
          <div className="space-y-4 text-sm">
            <p className="text-chalk/90">
              Permanently delete <strong className="text-chalk">{developers[deleteTargetIndex].name}</strong> from the database?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setDeleteTargetIndex(null)}
                className={buttonClasses("ghost", "text-xs disabled:opacity-50")}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={confirmDelete}
                className={buttonClasses("primary", "gap-1.5 text-xs disabled:opacity-50")}
              >
                <Trash2 className="size-3.5" /> {saving ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
