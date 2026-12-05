import type { CSSProperties } from "react";

type Props = {
  /** Board position (centre of the pin head). Omit to position it yourself with CSS. */
  x?: number;
  y?: number;
  index?: number;
  className?: string;
};

/** A brass pin. Positioned in board units; animated by useBoardAnimation via [data-pin]. */
export default function EvidencePin({ x, y, index, className }: Props) {
  const style: CSSProperties | undefined =
    x === undefined || y === undefined ? undefined : { left: x, top: y };
  return (
    <span
      className={className ? `tl-pin ${className}` : "tl-pin"}
      style={style}
      data-pin={index}
      aria-hidden="true"
    />
  );
}
