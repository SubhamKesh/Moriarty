import type { TimelineItem } from "@/data/timeline";
import { desktopLayout } from "../config/layout";
import EvidenceCard from "./EvidenceCard";
import EvidencePin from "./EvidencePin";

/**
 * Reduced-motion version: the same evidence cards in reading order, a zigzag on wide screens,
 * a single column on narrow ones, joined by a plain red thread. No pinning, no camera.
 */
export default function StaticTimeline({ items }: { items: TimelineItem[] }) {
  const rotations = desktopLayout.rotations;
  return (
    <div className="tl-static">
      <ol className="tl-static__list">
        {items.map((item, i) => (
          <li key={item.id} className="tl-static__item">
            <EvidencePin className="tl-pin--static" />
            <EvidenceCard item={item} index={i} rotate={rotations[i % rotations.length] ?? 0} />
          </li>
        ))}
      </ol>
    </div>
  );
}
