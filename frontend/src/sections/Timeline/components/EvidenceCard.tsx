import type { CSSProperties } from "react";
import type { EvidenceKind, TimelineItem } from "@/data/timeline";

/** Paper style used when an item does not set `kind`. */
export const DEFAULT_KINDS: EvidenceKind[] = [
  "notice",
  "envelope",
  "newspaper",
  "photo",
  "telegram",
  "certificate",
];

type Props = {
  item: TimelineItem;
  index: number;
  /** Tilt in degrees. */
  rotate?: number;
  className?: string;
};

/**
 * One piece of evidence. Pure presentation: all positioning and animation is done by the parent
 * and by useBoardAnimation. Elements that fade in as the camera arrives carry `data-reveal`.
 */
export default function EvidenceCard({ item, index, rotate = 0, className }: Props) {
  const kind = item.kind ?? DEFAULT_KINDS[index % DEFAULT_KINDS.length] ?? "notice";
  const style = { "--tl-rot": `${rotate}deg` } as CSSProperties;

  return (
    <article
      className={`tl-card tl-card--${kind}${className ? ` ${className}` : ""}`}
      style={style}
      data-placeholder={item.placeholder ? "true" : undefined}
    >
      <div className="tl-card__paper">
        {kind === "photo" && (
          <div className="tl-card__photo" aria-hidden="true">
            {item.image ? (
              <img src={item.image} alt="" loading="lazy" decoding="async" />
            ) : (
              <svg viewBox="0 0 120 70" preserveAspectRatio="xMidYMax slice">
                <path d="M0 52h120v18H0z" fill="currentColor" opacity=".55" />
                <path
                  d="M22 52V30l6-6v-6l4 4 4-4v6l6 6v-8l8-8 8 8v8l6-6v-6l4 4 4-4v6l6 6v22z"
                  fill="currentColor"
                />
                <path d="M6 52V38l5-9 5 9v14zM104 52V36l5-8 5 8v16z" fill="currentColor" opacity=".7" />
              </svg>
            )}
          </div>
        )}

        <div className="tl-card__content">
          {item.label && (
            <p className="tl-card__label" data-reveal>
              {item.label}
            </p>
          )}
          <h3 className="tl-card__title" data-reveal>
            {item.title}
          </h3>
          <p className="tl-card__date" data-reveal>
            {item.time}
          </p>
          <p className="tl-card__text" data-reveal>
            {item.description}
          </p>
        </div>

        {kind === "envelope" && <span className="tl-card__seal" aria-hidden="true" />}
      </div>
      <span className="tl-card__glow" aria-hidden="true" />
      <span className="tl-card__shade" aria-hidden="true" />
    </article>
  );
}
