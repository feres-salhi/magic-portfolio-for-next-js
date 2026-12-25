import type { Diagram as D } from "@/content/diagrams";

export function Diagram({ diagram, label }: { diagram: D; label: string }) {
  return (
    <figure className="diagram">
      <ol aria-label={label}>
        {diagram.stages.map((stage, i) => (
          <li key={stage.boxes[0].name} style={{ "--i": i } as React.CSSProperties}>
            {stage.via && <p className="via">{stage.via}</p>}
            <div className={stage.frame ? "stage framed" : "stage"}>
              {stage.frame && <p className="frame">{stage.frame}</p>}
              {stage.boxes.map((b) => (
                <p key={b.name} className="box" data-tone={b.tone}>
                  <strong>{b.name}</strong>
                  {b.note && <span>{b.note}</span>}
                </p>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <figcaption>{diagram.caption}</figcaption>
    </figure>
  );
}
