import { RichContent } from "@/lib/textFormat";
function TimelineCard({ item, index, variant, style }) {
  return <li className={`tc tc--${variant}`} data-card={index} style={style}>
      <div className="tc-paper">
        <p className="tc-exhibit">Exhibit {String(index + 1).padStart(2, "0")}</p>
        <div className="tc-a">
          <p className="tc-date">{item.date}</p>
          <h3 className="tc-title">{item.title}</h3>
        </div>
        <RichContent text={item.description} className="tc-desc tc-b" />
      </div>
    </li>;
}
export {
  TimelineCard as default
};
