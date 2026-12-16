type Props = { index: number; x: number; y: number };

const SIZE = 26;

/**
 * Brass drawing pin. Positioned in world coordinates with plain left/top (no CSS transform) so the
 * timeline can animate its `scale` without fighting a positioning transform.
 */
export default function BrassPin({ index, x, y }: Props) {
  return (
    <span
      className="inv-pin"
      data-pin={index}
      style={{ left: x - SIZE / 2, top: y - SIZE / 2, width: SIZE, height: SIZE }}
    />
  );
}
