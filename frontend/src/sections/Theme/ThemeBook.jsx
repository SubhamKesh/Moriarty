import { useCallback, useEffect, useRef, useState } from "react";
import { RichContent } from "@/lib/textFormat";
import { BOOK_ASSETS } from "./themeData";
import { getThemePlaceholderSvg } from "./ThemePlaceholders";

const pad = (v) => String(v).padStart(2, "0");

function PolaroidExhibit({ theme, index }) {
  const [imgOk, setImgOk] = useState(Boolean(theme.photo));

  useEffect(() => {
    setImgOk(Boolean(theme.photo));
  }, [theme.photo, theme.key]);

  const tiltClass = index % 2 === 0 ? "mb-tilt-even" : "mb-tilt-odd";
  const placeholderSvg = getThemePlaceholderSvg(theme);

  return (
    <div className={`mb-polaroid ${tiltClass}`}>
      <div className="mb-photo">
        <span
          className="mb-placeholder-svg"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: placeholderSvg }}
        />
        {imgOk && theme.photo && (
          <img
            className="mb-photo-img"
            src={theme.photo}
            alt={theme.title}
            loading="lazy"
            onError={() => setImgOk(false)}
          />
        )}
        <span className="mb-vig" aria-hidden="true" />
      </div>
      <div className="mb-polaroid-caption">
        <span className="mb-polaroid-ref">EXHIBIT · {theme.ref}</span>
        <span className="mb-polaroid-sub">{theme.title}</span>
      </div>
    </div>
  );
}

function DossierPageContent({ theme, index, total, trackLabel, isLast }) {
  return (
    <>
      <div className="mb-page-top-meta">
        <span className="mb-meta-dossier">
          DOSSIER {pad(index + 1)} / {pad(total)}
        </span>
        <span className="mb-meta-status">
          <span className="mb-status-dot" />
          CLASSIFIED
        </span>
      </div>

      <div className="mb-page-main">
        <div className="mb-mobile-exhibit">
          <div className="mb-mobile-exhibit-thumb">
            {theme.photo ? (
              <img src={theme.photo} alt={theme.title} loading="lazy" />
            ) : (
              <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: getThemePlaceholderSvg(theme) }} />
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: "9px", fontWeight: 800, letterSpacing: "0.14em", color: "#7a0b12", textTransform: "uppercase" }}>
              EXHIBIT · {theme.ref}
            </div>
            <div style={{ fontSize: "11px", fontWeight: 700, color: "#140a05", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {theme.title}
            </div>
          </div>
        </div>
        <span className="mb-theme-track-tag">
          {trackLabel} · {theme.ref}
        </span>
        <h3 className="mb-theme-title">{theme.title}</h3>
        <div className="mb-ink-divider" />

        {theme.focus && theme.focus.length > 0 && (
          <div>
            <div className="mb-section-label">Key Investigation Areas</div>
            <div className="mb-focus-chips">
              {theme.focus.map((chip) => (
                <span key={chip} className="mb-focus-chip">
                  {chip}
                </span>
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="mb-section-label">Case Brief</div>
          <div className="mb-theme-desc">
            <RichContent text={theme.desc} />
          </div>
        </div>
      </div>

      <div className="mb-page-footer">
        <span className="mb-classified-mini">MORIARTY 2K27 · ARCHIVE</span>
        <span className="mb-page-flip-hint">
          {isLast ? "CLICK TO CLOSE ↺" : "CLICK FOR NEXT →"}
        </span>
      </div>
    </>
  );
}

export default function ThemeBook({ track, items, slideDir = "left", reduceMotion = false }) {
  const [currentPage, setCurrentPage] = useState(0);
  const [flipState, setFlipState] = useState(null);
  const flipTimerRef = useRef(null);

  const isHardware = track === "HARDWARE";
  const trackKicker = isHardware ? "TRACK 01" : "TRACK 02";
  const trackWord = isHardware ? "HARDWARE" : "SOFTWARE";
  const trackShort = isHardware ? "HARDWARE TRACK" : "SOFTWARE TRACK";
  const total = items.length;
  const pages = BOOK_ASSETS.pages;

  useEffect(() => {
    setCurrentPage(0);
    setFlipState(null);
    return () => {
      if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
    };
  }, [track, total]);

  const flipTo = useCallback(
    (targetPage, dir) => {
      if (flipState) return;
      if (targetPage < 0 || targetPage > total) return;

      if (reduceMotion || currentPage === 0 || targetPage === 0) {
        setCurrentPage(targetPage);
        return;
      }

      const fromIdx = currentPage - 1;
      const toIdx = targetPage - 1;
      const leafIdx = dir === "next" ? fromIdx : toIdx;

      setFlipState({
        dir,
        leafIdx,
        bgSrc: pages[leafIdx % pages.length]
      });

      if (dir === "next") {
        setCurrentPage(targetPage);
      }

      flipTimerRef.current = setTimeout(() => {
        if (dir === "prev") {
          setCurrentPage(targetPage);
        }
        setFlipState(null);
      }, 540);
    },
    [currentPage, flipState, pages, reduceMotion, total]
  );

  const handleCoverClick = () => {
    if (currentPage === 0 && total > 0) {
      flipTo(1, "next");
    }
  };

  const handleRightClick = () => {
    if (currentPage === 0) return;
    if (currentPage < total) {
      flipTo(currentPage + 1, "next");
    } else {
      flipTo(0, "prev");
    }
  };

  const handleLeftClick = () => {
    if (currentPage === 0) return;
    if (currentPage > 1) {
      flipTo(currentPage - 1, "prev");
    } else {
      flipTo(0, "prev");
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (e.key === "ArrowRight") {
        if (currentPage === 0 && total > 0) flipTo(1, "next");
        else if (currentPage < total) flipTo(currentPage + 1, "next");
      } else if (e.key === "ArrowLeft") {
        if (currentPage > 1) flipTo(currentPage - 1, "prev");
        else if (currentPage === 1) flipTo(0, "prev");
      } else if (e.key === "Escape" && currentPage > 0) {
        flipTo(0, "prev");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [currentPage, flipTo, total]);

  const activeIdx = Math.max(0, Math.min(total - 1, (currentPage || 1) - 1));
  const activeTheme = items[activeIdx];
  const rightBg = pages[activeIdx % pages.length];
  const leftBg = pages[(activeIdx + pages.length - 1) % pages.length];
  const slideClass = reduceMotion
    ? ""
    : slideDir === "right"
      ? "mb-slide-right"
      : "mb-slide-left";

  return (
    <div className={`mb-stage ${slideClass}`}>
      <div className={`mb-wrapper ${currentPage > 0 ? "is-open" : ""}`}>
        <div
          className="mb-cover-stage"
          role="button"
          tabIndex={0}
          aria-label={`Open ${trackShort} casebook`}
          onClick={handleCoverClick}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleCoverClick();
            }
          }}
        >
          <div className="mb-cover-book">
            <img
              className="mb-cover-img"
              src={BOOK_ASSETS.cover}
              alt="Moriarty 2K27 Classified Dossier Cover"
            />
            <div className="mb-cover-overlay">
              <div className="mb-cover-track-block">
                <div className="mb-cover-track-rule" />
                <div className="mb-cover-track-kicker">{trackKicker}</div>
                <div className="mb-cover-track-name">{trackWord}</div>
                <div className="mb-cover-track-meta">
                  {pad(total)} CLASSIFIED DOSSIERS
                </div>
                <div className="mb-cover-track-rule" />
              </div>
            </div>
          </div>
        </div>

        <div className="mb-spread-stage" aria-hidden={currentPage === 0}>
          <section
            className="mb-left-stack"
            role="button"
            tabIndex={currentPage > 0 ? 0 : -1}
            aria-label="Click left page to turn back"
            onClick={handleLeftClick}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleLeftClick();
              }
            }}
          >
            <div className="mb-backpage-leaf">
              <img className="mb-parchment-bg mirrored" src={leftBg} alt="" />
              <div className="mb-backpage-content">
                <div className="mb-backpage-top">
                  <span>EXHIBIT PHOTOGRAPH</span>
                  <span>{activeTheme.ref}</span>
                </div>

                <div className="mb-evidence-stage">
                  <PolaroidExhibit theme={activeTheme} index={activeIdx} />
                </div>

                <div className="mb-backpage-footer">
                  <span className="mb-back-flip-hint">
                    {currentPage <= 1 ? "← CLICK FOR COVER" : "← CLICK FOR PREV"}
                  </span>
                  <span>
                    FOLIO {pad(activeIdx + 1)} · {trackWord}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="mb-right-stack" aria-live="polite">
            <article
              className="mb-parchment-page"
              role="button"
              tabIndex={currentPage > 0 ? 0 : -1}
              aria-label="Click right page to flip forward"
              onClick={handleRightClick}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleRightClick();
                }
              }}
            >
              <img className="mb-parchment-bg" src={rightBg} alt="" />
              <div className="mb-page-content">
                <DossierPageContent
                  theme={activeTheme}
                  index={activeIdx}
                  total={total}
                  trackLabel={trackShort}
                  isLast={currentPage === total}
                />
              </div>
            </article>

            {flipState && (
              <div
                className={`mb-flip-leaf ${
                  flipState.dir === "next" ? "turning-next" : "turning-prev"
                }`}
                aria-hidden="true"
              >
                <img className="mb-parchment-bg" src={flipState.bgSrc} alt="" />
                <div className="mb-page-content">
                  <DossierPageContent
                    theme={items[flipState.leafIdx]}
                    index={flipState.leafIdx}
                    total={total}
                    trackLabel={trackShort}
                    isLast={flipState.leafIdx + 1 === total}
                  />
                </div>
                <div className="mb-flip-shade" />
              </div>
            )}
          </section>
        </div>
      </div>

      <p className="mb-stage-caption">
        {currentPage === 0
          ? `Click the cover to open ${trackShort.toLowerCase()} dossiers`
          : `Dossier ${pad(currentPage)} of ${pad(total)} · Click left page to go back, right page to flip forward`}
      </p>
    </div>
  );
}
