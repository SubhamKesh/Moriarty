import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  Copy,
  Check,
  Building2,
  Users,
  Hash,
  Layers,
  Phone,
  Camera,
  Loader2,
  Pencil,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useBootstrap } from "@/context/BootstrapContext";
import { useToast } from "@/components/ui/Toast";
import { buttonClasses } from "@/components/ui/buttonStyles";
import MaintenanceBanner from "@/components/MaintenanceBanner";
import Modal from "@/components/ui/Modal";
import { api } from "@/lib/apiClient";
import { uploadImageWebP } from "@/lib/cloudinaryUpload";
import { instantJump } from "@/lib/instantJump";

const NAV_LINKS = [
  { to: "/#about", label: "About", anchor: "#about" },
  { to: "/#theme", label: "Themes", anchor: "#theme" },
  { to: "/notices", label: "Notices" },
  { to: "/#timeline", label: "Timeline", anchor: "#timeline" },
  { to: "/#prizes", label: "Prizes", anchor: "#prizes" },
  { to: "/#swags", label: "Swags", anchor: "#swags" },
  { to: "/#sponsors", label: "Sponsors", anchor: "#sponsors" },
  { to: "/#collaborators", label: "Collaborators", anchor: "#collaborators" },
  { to: "/#contact", label: "Contact", anchor: "#contact" },
];

function getInitials(name, email) {
  const source = (name || "").trim();
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  }
  return (email || "U").slice(0, 1).toUpperCase();
}

function getRoleBadgeLabel(user) {
  if (!user) return "";
  if (user.role === "SUPER_ADMIN") return "Super Admin";
  if (user.role === "ADMIN") return "Admin";
  if (user.role === "JUDGE") return "Judge";
  if (user.teamId) {
    return user.isLeader ? "Team Leader" : "Team Member";
  }
  return "Participant";
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const profileRef = useRef(null);
  const photoInputRef = useRef(null);
  const modalPhotoInputRef = useRef(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingModalPhoto, setUploadingModalPhoto] = useState(false);
  const [profileTeamMeta, setProfileTeamMeta] = useState({
    hasTeam: false,
    isLeader: false,
    isRosterLocked: false,
    originalTeamName: "",
  });
  const [profileForm, setProfileForm] = useState({
    fullName: "",
    phone: "",
    college: "",
    department: "",
    yearOfStudy: "",
    track: "SOFTWARE",
    teamName: "",
    profilePhotoUrl: "",
    profileImageAssetId: null,
    github: "",
    linkedin: "",
    portfolio: "",
    instagram: "",
    twitter: "",
    gdgChapterMember: false,
    whatsappJoined: false,
    discordJoined: false,
  });

  const { user, isAuthenticated, logout, getDashboardRoute, setUser, refreshAuth } = useAuth();
  const { siteSettings } = useBootstrap();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const isHome = location.pathname === "/";

  const profilePhoto = user?.profilePhotoUrl || user?.profileImageUrl || null;
  const initials = getInitials(user?.fullName, user?.email);
  const roleLabel = getRoleBadgeLabel(user);
  const college = user?.collegeName || user?.college || null;
  const teamName = user?.teamName || null;
  const teamCode = user?.teamCode || null;
  const track = user?.track || user?.selectedTrack || null;
  const phone = user?.phone || null;

  useEffect(() => {
    setProfileOpen(false);
    setOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!profileOpen) {
      setPhotoError("");
      return;
    }
    const handleOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileOpen]);

  const requestLogout = () => {
    setProfileOpen(false);
    setOpen(false);
    setLogoutModalOpen(true);
  };

  const confirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      setLogoutModalOpen(false);
      navigate("/");
    } finally {
      setLoggingOut(false);
    }
  };

  const copyTeamCode = () => {
    if (!teamCode) return;
    navigator.clipboard?.writeText(teamCode);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const triggerPhotoPicker = () => {
    if (uploadingPhoto) return;
    setPhotoError("");
    photoInputRef.current?.click();
  };

  const openEditProfileModal = async () => {
    setProfileOpen(false);
    setEditModalOpen(true);
    setLoadingProfile(true);

    const hydrate = (u, t) => {
      const socials = u?.socials && typeof u.socials === "object" ? u.socials : {};
      const hasTeam = Boolean(t || u?.teamId);
      const isLeader = Boolean(t ? t.isLeader : u?.isLeader);
      const isRosterLocked = Boolean(t?.isRosterLocked || t?.is_roster_locked);
      const currentTeamName = t?.name || t?.teamName || u?.teamName || "";
      setProfileTeamMeta({
        hasTeam,
        isLeader,
        isRosterLocked,
        originalTeamName: currentTeamName,
      });
      setProfileForm({
        fullName: u?.fullName || "",
        phone: u?.phone || "",
        college: u?.collegeName || u?.college || "",
        department: socials.department || u?.department || "",
        yearOfStudy: socials.yearOfStudy || u?.yearOfStudy || "",
        track: u?.selectedTrack || u?.track || t?.track || "SOFTWARE",
        teamName: currentTeamName,
        profilePhotoUrl: u?.profilePhotoUrl || u?.profileImageUrl || "",
        profileImageAssetId: u?.profileImageAssetId || null,
        github: socials.github || "",
        linkedin: socials.linkedin || "",
        portfolio: socials.portfolio || "",
        instagram: socials.instagram || "",
        twitter: socials.twitter || "",
        gdgChapterMember: Boolean(socials.gdgChapterMember ?? u?.gdgChapterMember),
        whatsappJoined: Boolean(u?.whatsappChannelJoined ?? u?.whatsappJoined),
        discordJoined: Boolean(socials.discordJoined ?? u?.discordJoined),
      });
    };

    hydrate(user, null);

    try {
      const res = await api.get("/user/me");
      if (res?.user) {
        hydrate(res.user, res.team || null);
      }
    } catch {
      // Keep hydrated auth context values if /user/me fails
    } finally {
      setLoadingProfile(false);
    }
  };

  const handleModalPhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast?.error?.("Please select an image file (JPG, PNG, or WebP).");
      return;
    }
    setUploadingModalPhoto(true);
    try {
      const uploaded = await uploadImageWebP(file, {
        scope: "auth",
        purpose: "profile_image",
      });
      setProfileForm((p) => ({
        ...p,
        profilePhotoUrl: uploaded.url,
        profileImageAssetId: uploaded.assetId || null,
      }));
      toast?.success?.("Photo uploaded. Click Save Changes to apply.");
    } catch (err) {
      toast?.error?.(err?.message || "Could not upload profile photo.");
    } finally {
      setUploadingModalPhoto(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (savingProfile || uploadingModalPhoto) return;
    const fullName = profileForm.fullName.trim();
    const college = profileForm.college.trim();
    if (!fullName) {
      toast?.error?.("Full name is required.");
      return;
    }
    if (!college) {
      toast?.error?.("College / Institution name is required.");
      return;
    }

    const canRename =
      profileTeamMeta.hasTeam && profileTeamMeta.isLeader && !profileTeamMeta.isRosterLocked;
    const nextTeamName = profileForm.teamName.trim();
    if (canRename && !nextTeamName) {
      toast?.error?.("Team name cannot be empty.");
      return;
    }

    setSavingProfile(true);
    try {
      const payload = {
        fullName,
        phone: profileForm.phone.trim(),
        collegeName: college,
        department: profileForm.department.trim(),
        yearOfStudy: profileForm.yearOfStudy.trim(),
        gdgChapterMember: Boolean(profileForm.gdgChapterMember),
        whatsappJoined: Boolean(profileForm.whatsappJoined),
        discordJoined: Boolean(profileForm.discordJoined),
        socials: {
          github: profileForm.github.trim(),
          linkedin: profileForm.linkedin.trim(),
          portfolio: profileForm.portfolio.trim(),
          instagram: profileForm.instagram.trim(),
          twitter: profileForm.twitter.trim(),
        },
      };
      if (!profileTeamMeta.hasTeam && profileForm.track) {
        payload.selectedTrack = profileForm.track;
      }
      if (profileForm.profilePhotoUrl) {
        payload.profileImageUrl = profileForm.profilePhotoUrl;
        payload.profileImageAssetId = profileForm.profileImageAssetId || null;
      }

      await api.put("/user/profile", payload);

      if (canRename && nextTeamName !== profileTeamMeta.originalTeamName) {
        await api.put("/user/team/name", { teamName: nextTeamName });
      }

      await refreshAuth?.();
      toast?.success?.("Profile updated successfully.");
      setEditModalOpen(false);
    } catch (err) {
      toast?.error?.(err?.message || "Could not update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Please select an image file (JPG, PNG, or WebP).");
      return;
    }

    setUploadingPhoto(true);
    setPhotoError("");
    try {
      const uploaded = await uploadImageWebP(file, {
        scope: "auth",
        purpose: "profile_image",
      });
      const res = await api.put("/auth/me/profile-photo", {
        profilePhotoUrl: uploaded.url,
        profileImageAssetId: uploaded.assetId || null,
      });
      if (res?.user) {
        setUser((prev) => ({
          ...(prev || {}),
          ...res.user,
          profilePhotoUrl: res.user.profilePhotoUrl || uploaded.url,
        }));
      } else {
        await refreshAuth();
      }
      toast?.success?.("Profile photo updated.");
    } catch (err) {
      setPhotoError(err?.message || "Could not update profile photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const scrollToAnchor = (e, item) => {
    e.preventDefault();
    setOpen(false);
    instantJump({ selector: item.anchor, hashUrl: item.to });
  };

  const handleBrandClick = (e) => {
    setOpen(false);
    if (isHome) {
      e.preventDefault();
      instantJump({ top: 0, hashUrl: "/" });
    }
  };

  const renderLink = (item, mobile = false) => {
    const cls = mobile
      ? "block py-2 text-muted transition hover:text-chalk"
      : "transition hover:text-chalk";
    if (item.anchor && isHome) {
      return (
        <a href={item.anchor} className={cls} onClick={(e) => scrollToAnchor(e, item)}>
          {item.label}
        </a>
      );
    }
    return (
      <Link to={item.to} className={cls} onClick={() => setOpen(false)}>
        {item.label}
      </Link>
    );
  };

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 border-b border-chalk/10 bg-ink/90 backdrop-blur">
        <MaintenanceBanner />
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3.5 sm:px-5 md:px-8">
          <Link
            to="/"
            onClick={handleBrandClick}
            aria-label={siteSettings?.name || "Moriarty 2K27"}
            className="flex min-w-0 shrink-0 items-center"
          >
            <img
              src="/assets/logo.png"
              alt={siteSettings?.name || "Moriarty 2K27"}
              className="h-10 w-auto object-contain sm:h-12"
            />
          </Link>

          <ul className="hidden items-center gap-5 text-sm text-muted xl:flex">
            {NAV_LINKS.map((item) => (
              <li key={item.label}>{renderLink(item)}</li>
            ))}
          </ul>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {isAuthenticated ? (
              <>
                <Link
                  to={getDashboardRoute()}
                  className={buttonClasses("primary", "gap-1.5 px-2.5 py-1.5 text-xs sm:px-4 sm:py-2")}
                >
                  <LayoutDashboard className="size-3.5" aria-hidden="true" />
                  Dashboard
                </Link>

                {/* Top-Right Profile Avatar & Popover */}
                <div className="relative" ref={profileRef}>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/*"
                    className="hidden"
                    onChange={handlePhotoChange}
                  />

                  <button
                    type="button"
                    onClick={() => setProfileOpen((v) => !v)}
                    aria-label="Open profile menu"
                    aria-expanded={profileOpen}
                    aria-haspopup="menu"
                    className={`relative grid size-9 place-items-center overflow-hidden rounded-full border-2 bg-board transition focus:outline-none focus:ring-2 focus:ring-tape/60 ${
                      profileOpen
                        ? "border-tape ring-2 ring-tape/30"
                        : "border-tape/60 hover:border-tape"
                    }`}
                  >
                    {profilePhoto ? (
                      <img
                        src={profilePhoto}
                        alt={user?.fullName || "Profile"}
                        className="size-full object-cover"
                      />
                    ) : (
                      <span className="font-display text-xs font-bold text-tape">{initials}</span>
                    )}
                  </button>

                  {profileOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2.5 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-sm border border-[#c8b183]/40 bg-board shadow-2xl"
                    >
                      {/* Profile Header with Quick PFP Change */}
                      <div className="border-b border-chalk/10 bg-tape/5 p-4">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={triggerPhotoPicker}
                            disabled={uploadingPhoto}
                            title="Change profile photo"
                            aria-label="Change profile photo"
                            className="group relative size-12 shrink-0 overflow-hidden rounded-full ring-1 ring-tape/60 transition hover:ring-tape disabled:opacity-60"
                          >
                            {profilePhoto ? (
                              <img
                                src={profilePhoto}
                                alt={user?.fullName || "Profile"}
                                className="size-full object-cover"
                              />
                            ) : (
                              <div className="grid size-full place-items-center bg-ink font-display text-sm font-bold text-tape">
                                {initials}
                              </div>
                            )}
                            <span className="absolute inset-0 grid place-items-center bg-ink/70 opacity-0 transition group-hover:opacity-100">
                              {uploadingPhoto ? (
                                <Loader2 className="size-4 animate-spin text-tape" />
                              ) : (
                                <Camera className="size-4 text-tape" />
                              )}
                            </span>
                          </button>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-chalk">
                              {user?.fullName || "Participant"}
                            </p>
                            <p className="truncate text-xs text-muted">{user?.email}</p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                              {roleLabel && (
                                <span className="inline-block rounded-sm bg-tape/15 px-1.5 py-0.5 font-display text-[10px] uppercase tracking-wider text-tape">
                                  {roleLabel}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={triggerPhotoPicker}
                                disabled={uploadingPhoto}
                                className="inline-flex items-center gap-1 rounded-sm border border-tape/40 bg-ink/80 px-2 py-0.5 font-display text-[10px] uppercase tracking-wider text-tape transition hover:border-tape hover:bg-tape/15 disabled:opacity-60"
                              >
                                {uploadingPhoto ? (
                                  <>
                                    <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                                    Uploading...
                                  </>
                                ) : (
                                  <>
                                    <Camera className="size-3" aria-hidden="true" />
                                    {profilePhoto ? "Change Photo" : "Add Photo"}
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </div>
                        {photoError && (
                          <p className="mt-2 text-[11px] text-evidence-glow">{photoError}</p>
                        )}
                      </div>

                      {/* Available Non-Payment Profile Details */}
                      {(college || teamName || teamCode || track || phone) && (
                        <div className="space-y-2.5 p-4 text-xs">
                          {college && (
                            <div className="flex items-start justify-between gap-3">
                              <span className="inline-flex shrink-0 items-center gap-1.5 text-muted">
                                <Building2 className="size-3.5 text-tape/80" /> College
                              </span>
                              <span className="text-right font-medium text-chalk">{college}</span>
                            </div>
                          )}
                          {teamName && (
                            <div className="flex items-start justify-between gap-3">
                              <span className="inline-flex shrink-0 items-center gap-1.5 text-muted">
                                <Users className="size-3.5 text-tape/80" /> Team
                              </span>
                              <span className="text-right font-medium text-chalk">{teamName}</span>
                            </div>
                          )}
                          {teamCode && (
                            <div className="flex items-center justify-between gap-3">
                              <span className="inline-flex shrink-0 items-center gap-1.5 text-muted">
                                <Hash className="size-3.5 text-tape/80" /> Team Code
                              </span>
                              <button
                                type="button"
                                onClick={copyTeamCode}
                                title="Copy team code"
                                className="inline-flex items-center gap-1.5 rounded-sm border border-tape/35 bg-ink px-2 py-0.5 font-display text-[11px] tracking-wider text-tape transition hover:border-tape"
                              >
                                {teamCode}
                                {copiedCode ? (
                                  <Check className="size-3 text-emerald-400" />
                                ) : (
                                  <Copy className="size-3" />
                                )}
                              </button>
                            </div>
                          )}
                          {track && (
                            <div className="flex items-center justify-between gap-3">
                              <span className="inline-flex shrink-0 items-center gap-1.5 text-muted">
                                <Layers className="size-3.5 text-tape/80" /> Track
                              </span>
                              <span className="font-display text-[11px] uppercase tracking-wider text-chalk">
                                {track}
                              </span>
                            </div>
                          )}
                          {phone && (
                            <div className="flex items-center justify-between gap-3">
                              <span className="inline-flex shrink-0 items-center gap-1.5 text-muted">
                                <Phone className="size-3.5 text-tape/80" /> Phone
                              </span>
                              <span className="font-medium text-chalk">{phone}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Profile Actions */}
                      <div className="space-y-2 border-t border-chalk/10 bg-ink/50 p-3">
                        {user?.role === "USER" && (
                          <button
                            type="button"
                            onClick={openEditProfileModal}
                            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-sm border border-tape/50 bg-tape/15 px-3 py-2 font-display text-xs uppercase tracking-wider text-tape transition hover:border-tape hover:bg-tape/25"
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                            Edit Profile
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={requestLogout}
                          className="flex w-full items-center justify-center gap-2 rounded-sm border border-evidence/50 bg-evidence/15 px-3 py-2 font-display text-xs uppercase tracking-wider text-evidence-glow transition hover:bg-evidence/25"
                        >
                          <LogOut className="size-3.5" aria-hidden="true" />
                          Log Out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link to="/login" className={buttonClasses("ghost", "px-2.5 py-1.5 text-xs sm:px-4 sm:py-2")}>
                  Login
                </Link>
                <Link to="/register" className={buttonClasses("primary", "px-2.5 py-1.5 text-xs sm:px-4 sm:py-2")}>
                  Register
                </Link>
              </>
            )}
            <button
              type="button"
              className="p-1.5 text-chalk xl:hidden"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </nav>

        {open && (
          <div className="border-t border-chalk/10 bg-ink px-5 py-4 xl:hidden">
            <ul className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <li key={item.label}>{renderLink(item, true)}</li>
              ))}
            </ul>
            {isAuthenticated && (
              <button
                type="button"
                onClick={requestLogout}
                className="mt-3 flex items-center gap-2 text-sm text-evidence-glow"
              >
                <LogOut className="size-4" /> Logout
              </button>
            )}
          </div>
        )}
      </header>

      <Modal
        open={logoutModalOpen}
        onClose={() => !loggingOut && setLogoutModalOpen(false)}
        title={`Log Out of ${siteSettings?.name || "Moriarty 2K27"}?`}
        maxWidth="max-w-md"
      >
        <div className="space-y-5 text-sm text-chalk/85">
          <p className="text-sm leading-relaxed text-muted">
            Are you sure you want to sign out of your account? You will need to log in again to
            access your dashboard.
          </p>
          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => setLogoutModalOpen(false)}
              className={buttonClasses("ghost", "text-xs")}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={loggingOut}
              onClick={confirmLogout}
              className={buttonClasses("primary", "gap-1.5 text-xs disabled:opacity-60")}
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              {loggingOut ? "Logging Out..." : "Yes, Log Out"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        open={editModalOpen}
        onClose={() => !savingProfile && setEditModalOpen(false)}
        title="Edit Your Profile"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveProfile} className="max-h-[78vh] space-y-4 overflow-y-auto pr-1 text-sm">
          {loadingProfile && (
            <p className="text-xs text-muted">Loading latest profile details...</p>
          )}

          {/* Profile Photo */}
          <div className="flex flex-wrap items-center gap-4 rounded-sm border border-chalk/15 bg-ink/60 p-3.5">
            {profileForm.profilePhotoUrl ? (
              <img
                src={profileForm.profilePhotoUrl}
                alt={profileForm.fullName || "Profile photo"}
                className="size-16 shrink-0 rounded-full object-cover ring-2 ring-tape/40"
              />
            ) : (
              <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-board font-display text-lg text-tape ring-2 ring-chalk/20">
                {getInitials(profileForm.fullName, user?.email)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-display text-xs uppercase tracking-wider text-chalk">Profile Photo</p>
              <p className="mt-0.5 text-xs text-muted">
                JPG, PNG, or WebP. Automatically optimized before saving.
              </p>
              <input
                ref={modalPhotoInputRef}
                type="file"
                accept="image/*"
                onChange={handleModalPhotoUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingModalPhoto}
                onClick={() => modalPhotoInputRef.current?.click()}
                className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-sm border border-chalk/25 bg-board px-3 py-1.5 font-display text-[11px] uppercase tracking-wider text-chalk transition hover:border-tape hover:text-tape disabled:opacity-50"
              >
                <Camera className="size-3.5" />
                {uploadingModalPhoto
                  ? "Uploading..."
                  : profileForm.profilePhotoUrl
                    ? "Change Photo"
                    : "Upload Photo"}
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-display text-[11px] uppercase tracking-wider text-muted">
                Full Name *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={profileForm.fullName}
                onChange={(e) => setProfileForm((p) => ({ ...p, fullName: e.target.value }))}
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-display text-[11px] uppercase tracking-wider text-muted">
                Phone Number
              </label>
              <input
                type="tel"
                maxLength={20}
                placeholder="e.g. +91 9876543210"
                value={profileForm.phone}
                onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-display text-[11px] uppercase tracking-wider text-muted">
              College / Institution *
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={profileForm.college}
              onChange={(e) => setProfileForm((p) => ({ ...p, college: e.target.value }))}
              className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-display text-[11px] uppercase tracking-wider text-muted">
                Department / Branch
              </label>
              <input
                type="text"
                maxLength={120}
                placeholder="e.g. CSE, ECE, IT"
                value={profileForm.department}
                onChange={(e) => setProfileForm((p) => ({ ...p, department: e.target.value }))}
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-display text-[11px] uppercase tracking-wider text-muted">
                Year of Study
              </label>
              <select
                value={profileForm.yearOfStudy}
                onChange={(e) => setProfileForm((p) => ({ ...p, yearOfStudy: e.target.value }))}
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none"
              >
                <option value="">Select year</option>
                <option value="1st Year">1st Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="3rd Year">3rd Year</option>
                <option value="4th Year">4th Year</option>
                <option value="PG / Other">PG / Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-display text-[11px] uppercase tracking-wider text-muted">
                Track {profileTeamMeta.hasTeam ? "(Locked)" : ""}
              </label>
              <select
                disabled={profileTeamMeta.hasTeam}
                value={profileForm.track}
                onChange={(e) => setProfileForm((p) => ({ ...p, track: e.target.value }))}
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none disabled:opacity-55"
              >
                <option value="SOFTWARE">SOFTWARE</option>
                <option value="HARDWARE">HARDWARE</option>
              </select>
            </div>
          </div>

          {profileTeamMeta.hasTeam && (
            <div>
              <label className="mb-1 block font-display text-[11px] uppercase tracking-wider text-muted">
                Team Name{" "}
                {profileTeamMeta.isRosterLocked
                  ? "(Locked)"
                  : !profileTeamMeta.isLeader
                    ? "(Leader Only)"
                    : ""}
              </label>
              <input
                type="text"
                maxLength={120}
                disabled={!profileTeamMeta.isLeader || profileTeamMeta.isRosterLocked}
                value={profileForm.teamName}
                onChange={(e) => setProfileForm((p) => ({ ...p, teamName: e.target.value }))}
                className="w-full rounded-sm border border-chalk/20 bg-ink px-3 py-2 text-sm text-chalk focus:border-tape focus:outline-none disabled:opacity-55"
              />
            </div>
          )}

          <div className="space-y-3 rounded-sm border border-chalk/15 bg-ink/50 p-3.5">
            <p className="font-display text-xs uppercase tracking-wider text-tape">
              Social &amp; Portfolio Links (Optional)
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-muted">GitHub</label>
                <input
                  type="url"
                  placeholder="https://github.com/username"
                  value={profileForm.github}
                  onChange={(e) => setProfileForm((p) => ({ ...p, github: e.target.value }))}
                  className="w-full rounded-sm border border-chalk/20 bg-board px-3 py-1.5 text-xs text-chalk focus:border-tape focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">LinkedIn</label>
                <input
                  type="url"
                  placeholder="https://linkedin.com/in/username"
                  value={profileForm.linkedin}
                  onChange={(e) => setProfileForm((p) => ({ ...p, linkedin: e.target.value }))}
                  className="w-full rounded-sm border border-chalk/20 bg-board px-3 py-1.5 text-xs text-chalk focus:border-tape focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">Portfolio / Website</label>
                <input
                  type="url"
                  placeholder="https://yoursite.dev"
                  value={profileForm.portfolio}
                  onChange={(e) => setProfileForm((p) => ({ ...p, portfolio: e.target.value }))}
                  className="w-full rounded-sm border border-chalk/20 bg-board px-3 py-1.5 text-xs text-chalk focus:border-tape focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-muted">Instagram</label>
                <input
                  type="url"
                  placeholder="https://instagram.com/username"
                  value={profileForm.instagram}
                  onChange={(e) => setProfileForm((p) => ({ ...p, instagram: e.target.value }))}
                  className="w-full rounded-sm border border-chalk/20 bg-board px-3 py-1.5 text-xs text-chalk focus:border-tape focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-muted">X (Twitter)</label>
                <input
                  type="url"
                  placeholder="https://x.com/username"
                  value={profileForm.twitter}
                  onChange={(e) => setProfileForm((p) => ({ ...p, twitter: e.target.value }))}
                  className="w-full rounded-sm border border-chalk/20 bg-board px-3 py-1.5 text-xs text-chalk focus:border-tape focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2 rounded-sm border border-chalk/15 bg-ink/50 p-3.5 text-xs text-chalk/90">
            <p className="font-display text-xs uppercase tracking-wider text-tape">
              Community &amp; Chapter Status
            </p>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={profileForm.gdgChapterMember}
                onChange={(e) => setProfileForm((p) => ({ ...p, gdgChapterMember: e.target.checked }))}
                className="accent-tape"
              />
              <span>I am a GDG on Campus chapter member</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={profileForm.whatsappJoined}
                onChange={(e) => setProfileForm((p) => ({ ...p, whatsappJoined: e.target.checked }))}
                className="accent-tape"
              />
              <span>Joined the official WhatsApp community</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={profileForm.discordJoined}
                onChange={(e) => setProfileForm((p) => ({ ...p, discordJoined: e.target.checked }))}
                className="accent-tape"
              />
              <span>Joined the official Discord server</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={savingProfile}
              onClick={() => setEditModalOpen(false)}
              className={buttonClasses("ghost", "text-xs")}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingProfile || uploadingModalPhoto}
              className={buttonClasses("primary", "text-xs disabled:opacity-60")}
            >
              {savingProfile ? "Saving..." : "Save Profile Changes"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}