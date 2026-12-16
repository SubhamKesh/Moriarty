import type { CSSProperties } from "react";
import type { TimelineItem } from "@/data/timeline";
import type { CardVariant } from "./layout";

type Props = {
  item: TimelineItem;
  index: number;
  variant: CardVariant;
  style?: CSSProperties;
};

/**
 * One piece of evidence: real, selectable HTML text (date, title, description).
 * Animation hooks the camera targets, keep these names:
 *   [data-card]  dims / brightens the whole card
 *   .tc-a        date + title, revealed as the camera arrives
 *   .tc-b        description, revealed just after
 */
export default function TimelineCard({ item, index, variant, style }: Props) {
  return (
    <li className={`tc tc--${variant}`} data-card={index} style={style}>
      <div className="tc-paper">
        <p className="tc-exhibit">Exhibit {String(index + 1).padStart(2, "0")}</p>
        <div className="tc-a">
          <p className="tc-date">{item.date}</p>
          <h3 className="tc-title">{item.title}</h3>
        </div>
        <p className="tc-desc tc-b">{item.description}</p>
      </div>
    </li>
  );
}
