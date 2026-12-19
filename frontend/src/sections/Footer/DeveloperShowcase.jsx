import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Code, ExternalLink, Mail, X } from "lucide-react";
import { usePixieDust, useHoverSparkles } from "./PixieDust";
import "./footer-effects.css";

/* ------------------------------------------------------------------ */
/* Data helpers                                                        */
/* ------------------------------------------------------------------ */

const TEAMS = {
  frontend: {
    label: "Frontend",
    post: "Frontend Developer",
    cls: "border-[#38bdf8]/50 bg-[#38bdf8]/10 text-[#7dd3fc]",
  },
  backend: {
    label: "Backend",
    post: "Backend Developer",
    cls: "border-[#34d399]/50 bg-[#34d399]/10 text-[#6ee7b7]",
  },
  database: {
    label: "Database",
    post: "Database Engineer",
    cls: "border-[#a78bfa]/50 bg-[#a78bfa]/10 text-[#c4b5fd]",
  },
};

const DEFAULT_TEAM_CLS = "border-[#e5a83b]/50 bg-[#e5a83b]/10 text-[#f3c569]";

function detectTeam(raw) {
  const s = String(raw || "").toLowerCase();
  if (/front/.test(s)) return "frontend";
  if (/back|server|api/.test(s)) return "backend";
  if (/database|\bdb\b|sql|mongo/.test(s)) return "database";
  return null;
}

const SOCIAL_LABELS = {
  github: "GitHub",
  linkedin: "LinkedIn",
  instagram: "Instagram",
  twitter: "Twitter",
  x: "X",
  portfolio: "Portfolio",
  website: "Website",
  facebook: "Facebook",
  youtube: "YouTube",
};

const prettyLabel = (key) =>
  SOCIAL_LABELS[String(key).toLowerCase()] ||
  String(key).charAt(0).toUpperCase() + String(key).slice(1);

// Accepts a full URL, "linkedin.com/in/x", or (for GitHub / Instagram) a bare @handle.
function toUrl(kind, raw) {
  const v = String(raw || "").trim();
  if (!v) return "";
  if (/^(https?:\/\/|mailto:)/i.test(v)) return v;
  if (v.includes("/") || /^www\./i.test(v)) return `https://${v}`;
  const handle = v.replace(/^@/, "");
  if (kind === "instagram") return `https://instagram.com/${handle}`;
  if (kind === "github") return `https://github.com/${handle}`;
  return v;
}

function emailToHref(raw) {
  const v = String(raw || "").trim().replace(/^mailto:/i, "");
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? `mailto:${v}` : "";
}

function buildSocials(dev) {
  const out = [];
  const seen = new Set();
  const add = (label, href) => {
    if (typeof href !== "string") return;
    const url = href.trim();
    // only allow web / mail links (blocks javascript: URLs coming from data)
    if (!/^(https?:\/\/|mailto:)/i.test(url) || seen.has(url)) return;
    seen.add(url);
    out.push({ label, href: url });
  };

  if (Array.isArray(dev.socials)) {
    dev.socials.forEach((s) => {
      const platform = String(s.platform || s.label || "").toLowerCase();
      const raw = s.href || s.url || "";
      const href = platform === "email" ? emailToHref(raw) : toUrl(platform, raw);
      add(s.label || prettyLabel(platform || "link"), href);
    });
  } else if (dev.socials && typeof dev.socials === "object") {
    Object.entries(dev.socials).forEach(([k, v]) => {
      const key = k.toLowerCase();
      add(prettyLabel(k), key === "email" ? emailToHref(v) : toUrl(key, v));
    });
  }
  add("GitHub", toUrl("github", dev.github));
  add("LinkedIn", toUrl("linkedin", dev.linkedin));
  add("Instagram", toUrl("instagram", dev.instagram));
  add("Email", emailToHref(dev.email));
  add("Twitter", toUrl("twitter", dev.twitter));
  add("Profile", dev.link);
  return out;
}

function normalizeDev(dev, i) {
  const rawTeam = dev.team || dev.department || dev.domain || dev.area || dev.role || "";
  // the team badge can come from any of these; `post` (e.g. "Frontend Lead") is the usual source
  const key =
    [dev.team, dev.department, dev.domain, dev.area, dev.role, dev.post, dev.title]
      .map(detectTeam)
      .find(Boolean) || null;
  const team = key
    ? TEAMS[key]
    : { label: rawTeam || "Developer", post: rawTeam || "Developer", cls: DEFAULT_TEAM_CLS };

  return {
    id: dev.id || dev.name || i,
    name: dev.name || "Developer",
    image:
      dev.image || dev.imageUrl || dev.image_url || dev.photo || dev.photoUrl ||
      dev.photo_url || dev.avatar || dev.avatarUrl || dev.avatar_url || "",
    team,
    post: dev.post || dev.title || dev.role || team.post,
    bio: dev.bio || dev.about || dev.description || "",
    socials: buildSocials(dev),
  };
}

const initials = (name) =>
  String(name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

function Avatar({ src, name, className = "" }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <span
        className={`grid select-none place-items-center bg-gradient-to-br from-[#fbe7a1] to-[#b9821f] font-display font-bold text-[#2b1d04] ${className}`}
      >
        {initials(name)}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt={name}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}

function TeamBadge({ team, className = "" }) {
  return (
    <span
      className={`inline-block rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${team.cls} ${className}`}
    >
      {team.label}
    </span>
  );
}

/** Round photo button: sparkles on hover, opens the big card on click. */
function DevThumb({ dev, burst, onOpen }) {
  const hover = useHoverSparkles(burst, { count: 3, spread: 30, rise: 20 }, 110);

  return (
    <button
      ref={hover.ref}
      type="button"
      onPointerEnter={hover.start}
      onPointerLeave={hover.stop}
      onBlur={hover.stop}
      onClick={(e) => onOpen(dev, e.currentTarget)}
      aria-label={`View ${dev.name}'s profile`}
      className="size-20 overflow-hidden rounded-full ring-2 ring-[#e5a83b]/50 transition hover:ring-[#fbe7a1] focus-visible:outline-none focus-visible:ring-[#fbe7a1]"
    >
      <Avatar src={dev.image} name={dev.name} className="size-full text-xl" />
    </button>
  );
}

const listVariants = { show: { transition: { staggerChildren: 0.06 } } };
const itemVariants = {
  hidden: { opacity: 0, y: 14, scale: 0.6 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 380, damping: 22 } },
};

/* ------------------------------------------------------------------ */
/* Big card                                                            */
/* ------------------------------------------------------------------ */

function DevCard({ dev, from, burst, onClose }) {
  const hover = useHoverSparkles(burst, { count: 4, spread: 44, rise: 26 }, 100);
  const center = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

  return (
    <motion.div
      className="fixed inset-0 z-[9998] flex items-center justify-center p-4"
      style={{ background: "rgba(5,5,8,0.72)", backdropFilter: "blur(4px)" }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={`${dev.name}, ${dev.post}`}
        onClick={(e) => e.stopPropagation()}
        // grows out of the small photo while the sparkle trail flies ahead of it
        initial={{ opacity: 0, scale: 0.15, x: from.x - center.x, y: from.y - center.y }}
        animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
        exit={{ opacity: 0, scale: 0.85, y: 20, transition: { duration: 0.2 } }}
        transition={{ type: "spring", stiffness: 170, damping: 20, delay: 0.3 }}
        className="gold-card relative w-full max-w-sm rounded-xl border border-[#e5a83b]/40 bg-board p-7 text-center"
      >
        <button
          type="button"
          onClick={onClose}
          autoFocus
          aria-label="Close"
          className="absolute right-3 top-3 grid size-8 place-items-center rounded-full border border-chalk/15 text-chalk/70 transition hover:border-[#e5a83b] hover:text-[#e5a83b] focus-visible:outline-none focus-visible:border-[#e5a83b]"
        >
          <X className="size-4" aria-hidden="true" />
        </button>

        <div
          ref={hover.ref}
          onPointerEnter={hover.start}
          onPointerLeave={hover.stop}
          className="mx-auto size-32 overflow-hidden rounded-full ring-2 ring-[#e5a83b]/70 ring-offset-4 ring-offset-[#0b0b10]"
        >
          <Avatar src={dev.image} name={dev.name} className="size-full text-3xl" />
        </div>

        <h3 className="mt-5 font-display text-xl font-bold text-chalk">{dev.name}</h3>
        <p className="mt-1 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#e5a83b]">
          {dev.post}
        </p>
        <TeamBadge team={dev.team} className="mt-2.5" />

        <div className="mx-auto my-4 h-px w-2/3 bg-gradient-to-r from-transparent via-[#e5a83b]/60 to-transparent" />

        {dev.bio && <p className="text-sm leading-relaxed text-chalk/75">{dev.bio}</p>}

        {dev.socials.length > 0 && (
          <ul className="mt-5 flex flex-wrap justify-center gap-2">
            {dev.socials.map((s) => (
              <li key={s.href}>
                <a
                  href={s.href}
                  target={s.href.startsWith("mailto:") ? undefined : "_blank"}
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-chalk/20 px-3 py-1.5 text-xs text-chalk/80 transition hover:border-[#e5a83b] hover:text-[#e5a83b]"
                >
                  {s.label}
                  {s.href.startsWith("mailto:") ? (
                    <Mail className="size-3" aria-hidden="true" />
                  ) : (
                    <ExternalLink className="size-3" aria-hidden="true" />
                  )}
                </a>
              </li>
            ))}
          </ul>
        )}
      </motion.div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Main component: gold button + tiny cards + big card                 */
/* ------------------------------------------------------------------ */

export default function DeveloperShowcase({ developers = [] }) {
  const devs = useMemo(() => developers.map(normalizeDev), [developers]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null); // { dev, from }
  const wrapRef = useRef(null);

  const { burst, trail, layer } = usePixieDust();
  const hoverBtn = useHoverSparkles(burst, { count: 3, spread: 36, rise: 22 }, 120);

  // constant pixie dust around the button, even when nobody is hovering
  // (hover adds extra sparkles on top). Pauses while the tab is hidden,
  // the button is off-screen, or the developer panel is open.
  useEffect(() => {
    if (open) return;
    const id = setInterval(() => {
      const el = hoverBtn.ref.current;
      if (!el || document.hidden) return;
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) return;
      burst(r.left + Math.random() * r.width, r.top + Math.random() * r.height, {
        count: 2,
        spread: 26,
        rise: 18,
      });
    }, 380);
    return () => clearInterval(id);
  }, [open, burst, hoverBtn.ref]);

  // Escape closes the big card first, then the developer panel
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (selected) setSelected(null);
      else setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, selected]);

  // freeze page scroll while the panel or big card is open
  useEffect(() => {
    if (!open && !selected) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open, selected]);

  const toggle = () => {
    if (!open && hoverBtn.ref.current) {
      const r = hoverBtn.ref.current.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, { count: 14, spread: 70, rise: 30 });
    }
    setOpen((o) => !o);
  };

  const openDev = useCallback(
    (dev, el) => {
      const r = el.getBoundingClientRect();
      const from = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      const to = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      trail(from, to);
      burst(from.x, from.y, { count: 14, spread: 50 });
      setTimeout(() => burst(to.x, to.y, { count: 24, spread: 150, rise: 40 }), 450);
      setSelected({ dev, from });
    },
    [burst, trail]
  );

  return (
    <div ref={wrapRef} className="relative">
      <motion.button
        ref={hoverBtn.ref}
        type="button"
        onClick={toggle}
        onPointerEnter={hoverBtn.start}
        onPointerLeave={hoverBtn.stop}
        onBlur={hoverBtn.stop}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.96 }}
        aria-haspopup="true"
        aria-expanded={open}
        className="gold-glimmer-btn inline-flex items-center gap-2.5 rounded-md px-5 py-2.5 font-display text-[13px] font-semibold tracking-wide"
      >
        <Code className="size-4" aria-hidden="true" />
        Meet the Developers
      </motion.button>

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                key="dev-panel"
                className="fixed inset-0 z-[9990] flex items-center justify-center p-4"
                style={{ background: "rgba(5,5,8,0.7)", backdropFilter: "blur(4px)" }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                onClick={() => setOpen(false)}
              >
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Meet the Developers"
                  onClick={(e) => e.stopPropagation()}
                  initial={{ opacity: 0, scale: 0.85, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: 10, transition: { duration: 0.15 } }}
                  transition={{ type: "spring", stiffness: 280, damping: 24 }}
                  className="gold-card relative max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#e5a83b]/35 bg-ink p-5 sm:p-7"
                >
                  <div className="mb-5 flex items-center justify-between">
                    <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#e5a83b]">
                      Meet the Developers
                    </p>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      autoFocus
                      aria-label="Close"
                      className="grid size-8 place-items-center rounded-full border border-chalk/15 text-chalk/70 transition hover:border-[#e5a83b] hover:text-[#e5a83b] focus-visible:outline-none focus-visible:border-[#e5a83b]"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  </div>

                  {devs.length === 0 ? (
                    <p className="text-sm text-muted">Crafted by the Moriarty Web Engineering Team.</p>
                  ) : (
                    <motion.ul
                      variants={listVariants}
                      initial="hidden"
                      animate="show"
                      className="flex flex-wrap justify-center gap-4"
                    >
                      {devs.map((dev) => (
                        <motion.li
                          key={dev.id}
                          variants={itemVariants}
                          className="flex w-[calc(50%-0.5rem)] flex-col items-center gap-2.5 rounded-lg border border-[#e5a83b]/25 bg-board p-4 text-center sm:w-44"
                        >
                          <DevThumb dev={dev} burst={burst} onOpen={openDev} />
                          <p className="w-full break-words font-display text-sm leading-tight text-chalk">
                            {dev.name}
                          </p>
                          <TeamBadge team={dev.team} />
                        </motion.li>
                      ))}
                    </motion.ul>
                  )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {selected && (
              <DevCard
                key={selected.dev.id}
                dev={selected.dev}
                from={selected.from}
                burst={burst}
                onClose={() => setSelected(null)}
              />
            )}
          </AnimatePresence>,
          document.body
        )}

      {layer}
    </div>
  );
}