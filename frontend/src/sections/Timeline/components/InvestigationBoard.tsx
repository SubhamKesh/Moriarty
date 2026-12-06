import type { Ref } from "react";
import type { TimelineItem } from "@/data/timeline";
import type { BoardLayout } from "../config/layout";
import type { BoardGeometry } from "../lib/geometry";
import EvidenceCard from "./EvidenceCard";
import EvidencePin from "./EvidencePin";
import RedThread from "./RedThread";

type Props = {
  worldRef: Ref<HTMLDivElement>;
  items: TimelineItem[];
  layout: BoardLayout;
  geometry: BoardGeometry;
};

/**
 * The whole scene in board units: wooden frame, cork, evidence, thread and pins.
 * The camera is simply a transform on this element (see useBoardAnimation).
 * Layer order: cork < cards < thread < pins, so the thread lies over the paper and under the pins.
 */
export default function InvestigationBoard({ worldRef, items, layout, geometry }: Props) {
  const { world, frame, cork, card, effects } = layout;
  const rect = (r: { x: number; y: number; width: number; height: number }) => ({
    left: r.x,
    top: r.y,
    width: r.width,
    height: r.height,
  });

  return (
    <div
      ref={worldRef}
      className="tl-world"
      style={{ width: world.width, height: world.height }}
    >
      {effects.desk && (
        <div
          className="tl-desk"
          style={{ top: frame.y + frame.height - 12 }}
          aria-hidden="true"
        />
      )}
      <div className="tl-frame" style={rect(frame)} aria-hidden="true" />
      <div className="tl-cork" style={rect(cork)} aria-hidden="true" />

      <ol className="tl-cards">
        {items.map((item, i) => {
          const slot = geometry.slots[i];
          if (!slot) return null;
          return (
            <li
              key={item.id}
              className="tl-slot"
              data-card={i}
              style={{
                left: slot.x - card.width / 2,
                top: slot.y - card.height / 2,
                width: card.width,
                height: card.height,
              }}
            >
              <EvidenceCard item={item} index={i} rotate={slot.rotate} />
            </li>
          );
        })}
      </ol>

      <RedThread width={world.width} height={world.height} geometry={geometry} />

      {geometry.pins.map((p, i) => (
        <EvidencePin key={items[i]?.id ?? i} x={p.x} y={p.y} index={i} />
      ))}
    </div>
  );
}
