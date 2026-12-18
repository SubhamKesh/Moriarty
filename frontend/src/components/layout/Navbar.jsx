import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, LogOut, LayoutDashboard } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useBootstrap } from "@/context/BootstrapContext";
import { buttonClasses } from "@/components/ui/buttonStyles";
import MaintenanceBanner from "@/components/MaintenanceBanner";
import { getHeaderOffset } from "@/lib/headerOffset";

const NAV_LINKS = [
  { to: "/#about", label: "About", anchor: "#about" },
  { to: "/#theme", label: "Themes", anchor: "#theme" },
  { to: "/notices", label: "Notices" },
  { to: "/#timeline", label: "Timeline", anchor: "#timeline" },
  { to: "/#prizes", label: "Prizes", anchor: "#prizes" },
  { to: "/#sponsors", label: "Sponsors", anchor: "#sponsors" },
  { to: "/gallery", label: "Gallery" },
  { to: "/faq", label: "FAQ" },
  { to: "/terms", label: "Terms" },
  { to: "/#contact", label: "Contact", anchor: "#contact" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { isAuthenticated, logout, getDashboardRoute } = useAuth();
  const { siteSettings } = useBootstrap();
  const location = useLocation();
  const navigate = useNavigate();
  const isHome = location.pathname === "/";

  const handleLogout = async () => {
    await logout();
    setOpen(false);
    navigate("/");
  };

  const scrollToAnchor = (e, item) => {
    e.preventDefault();
    setOpen(false);
    const el = document.querySelector(item.anchor);
    if (!el) return;
    const targetTop = Math.max(0, el.getBoundingClientRect().top + window.scrollY - getHeaderOffset());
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
    <header className="fixed inset-x-0 top-0 z-50 border-b border-chalk/10 bg-ink/90 backdrop-blur">
      <MaintenanceBanner />
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-8">
        <Link to="/" onClick={handleBrandClick} className="font-display text-lg text-chalk">
          {siteSettings?.name || "Moriarty 2K27"}
        </Link>

        <ul className="hidden items-center gap-5 text-sm text-muted xl:flex">
          {NAV_LINKS.map((item) => (
            <li key={item.label}>{renderLink(item)}</li>
          ))}
        </ul>

        <div className="flex items-center gap-2.5">
          {isAuthenticated ? (
            <>
              <Link
                to={getDashboardRoute()}
                className={buttonClasses("primary", "gap-1.5 px-4 py-2 text-xs")}
              >
                <LayoutDashboard className="size-3.5" aria-hidden="true" />
                Dashboard
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className={buttonClasses("ghost", "hidden gap-1.5 px-3 py-2 text-xs sm:inline-flex")}
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className={buttonClasses("ghost", "px-4 py-2 text-xs")}>
                Login
              </Link>
              <Link to="/register" className={buttonClasses("primary", "px-4 py-2 text-xs")}>
                Register
              </Link>
            </>
          )}
          <button
            type="button"
            className="p-1 text-chalk xl:hidden"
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
              onClick={handleLogout}
              className="mt-3 flex items-center gap-2 text-sm text-evidence-glow"
            >
              <LogOut className="size-4" /> Logout
            </button>
          )}
        </div>
      )}
    </header>
  );
}
