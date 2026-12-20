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
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useBootstrap } from "@/context/BootstrapContext";
import { buttonClasses } from "@/components/ui/buttonStyles";
import MaintenanceBanner from "@/components/MaintenanceBanner";
import Modal from "@/components/ui/Modal";
import { getHeaderOffset } from "@/lib/headerOffset";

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
  const profileRef = useRef(null);

  const { user, isAuthenticated, logout, getDashboardRoute } = useAuth();
  const { siteSettings } = useBootstrap();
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
    if (!profileOpen) return;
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

  const scrollToAnchor = (e, item) => {
    e.preventDefault();
    setOpen(false);
    const el = document.querySelector(item.anchor);
    if (!el) return;
    const targetTop = Math.max(
      0,
      el.getBoundingClientRect().top + window.scrollY - getHeaderOffset()
    );
    window.history.replaceState(null, "", item.to);
    window.scrollTo({ top: targetTop, behavior: "smooth" });
  };

  const handleBrandClick = (e) => {
    setOpen(false);
    if (isHome) {
      e.preventDefault();
      window.history.replaceState(null, "", "/");
      window.scrollTo({ top: 0, behavior: "smooth" });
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
            className="flex min-w-0 items-center gap-2.5 font-display text-base leading-tight text-chalk sm:text-lg"
          >
            <img
              src="/assets/moriarty-logo.webp"
              alt=""
              width="256"
              height="256"
              className="size-9 shrink-0 rounded-full sm:size-10"
            />
            <span className="min-w-0 truncate">
              {siteSettings?.name || "Moriarty 2K27"}
            </span>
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
                      {/* Profile Header */}
                      <div className="flex items-center gap-3 border-b border-chalk/10 bg-tape/5 p-4">
                        {profilePhoto ? (
                          <img
                            src={profilePhoto}
                            alt={user?.fullName || "Profile"}
                            className="size-11 shrink-0 rounded-full object-cover ring-1 ring-tape/60"
                          />
                        ) : (
                          <div className="grid size-11 shrink-0 place-items-center rounded-full border border-tape/50 bg-ink font-display text-sm font-bold text-tape">
                            {initials}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-chalk">
                            {user?.fullName || "Participant"}
                          </p>
                          <p className="truncate text-xs text-muted">{user?.email}</p>
                          {roleLabel && (
                            <span className="mt-1 inline-block rounded-sm bg-tape/15 px-1.5 py-0.5 font-display text-[10px] uppercase tracking-wider text-tape">
                              {roleLabel}
                            </span>
                          )}
                        </div>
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

                      {/* Logout Action */}
                      <div className="border-t border-chalk/10 bg-ink/50 p-3">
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
    </>
  );
}
