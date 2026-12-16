import type { BoardGeometry } from "../lib/geometry";

type Props = {
  width: number;
  height: number;
  geometry: BoardGeometry;
};

/**
 * The crimson thread. Each segment is a path normalised with pathLength="1", so the animation
 * only has to move strokeDashoffset from 1 (hidden) to 0 (fully drawn). A dark copy sits
 * slightly below each thread as its shadow; both share the same data-seg / data-extra key.
 * Without JavaScript or with reduced motion every thread is simply fully visible.
 */
export default function RedThread({ width, height, geometry }: Props) {
  const draw = (d: string, attr: { "data-seg"?: number; "data-extra"?: string }) => (
    <>
      <path className="tl-thread__shadow" d={d} pathLength={1} {...attr} />
      <path className="tl-thread__line" d={d} pathLength={1} {...attr} />
    </>
  );

  return (
    <svg
      className="tl-thread"
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      aria-hidden="true"
      focusable="false"
    >
      {geometry.segments.map((s) => (
        <g key={`seg-${s.index}`}>{draw(s.d, { "data-seg": s.index })}</g>
      ))}
      {geometry.extras.map((e) => (
        <g key={`extra-${e.key}`}>{draw(e.d, { "data-extra": e.key })}</g>
      ))}
    </svg>
  );
}
