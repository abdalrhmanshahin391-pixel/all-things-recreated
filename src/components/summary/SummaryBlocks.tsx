import type { ReactNode } from "react";
import type { SummaryBlock } from "@/lib/summaries.functions";
import { LABELS } from "@/components/summary/copy";

/** **Bold** inside a line. */
function inline(text: string) {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <b key={i}>{p.slice(2, -2)}</b> : p));
}

/** What a student writes in the margin of a book: the word beside the lines it is about. */
function Beside({ kind, label, children }: { kind: string; label: string; children: ReactNode }) {
  return (
    <aside className="sm-beside" data-kind={kind}>
      <span className="sm-label">
        <Mark kind={kind} />
        {label}
      </span>
      <div>{children}</div>
    </aside>
  );
}

export function BlockRenderer({ block }: { block: SummaryBlock }) {
  if (block.type === "paragraph") return <p className="sm-text">{inline(block.text)}</p>;

  if (block.type === "bullets")
    return (
      <ul className="sm-dots">
        {block.items.map((it, i) => (
          <li key={i}>{inline(it)}</li>
        ))}
      </ul>
    );

  if (block.type === "usage")
    return (
      <Beside kind="usage" label={block.title || LABELS.usage}>
        <ul className="sm-dots">
          {block.items.map((it, i) => (
            <li key={i}>{inline(it)}</li>
          ))}
        </ul>
      </Beside>
    );

  if (block.type === "callout") {
    const kind = block.tone in LABELS ? block.tone : "note";
    return (
      <Beside kind={kind} label={LABELS[kind]}>
        {block.title && <h4>{block.title}</h4>}
        <p>{inline(block.text)}</p>
      </Beside>
    );
  }

  if (block.type === "mnemonic")
    return (
      <Beside kind="mnemonic" label={LABELS.mnemonic}>
        <h4>{block.title}</h4>
        <p>{inline(block.text)}</p>
      </Beside>
    );

  if (block.type === "table")
    return (
      <div className="sm-table" tabIndex={0} role="region" aria-label={block.headers.join(", ")}>
        <table>
          <thead>
            <tr>
              {block.headers.map((h, i) => (
                <th key={i} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c}>{inline(cell)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );

  return null;
}

/** The signs beside the words, in the pen of the drawings. */
function Mark({ kind }: { kind: string }) {
  const d: Record<string, string> = {
    highYield:
      "M12 3.2c.8 3.1 1.5 5.3 2.7 6.2 1 .8 3.3 1 6 1.5-2.5 1.3-4.5 2-5.1 3.3-.6 1.4.1 3.7.4 6.5-2.2-1.8-3.8-3.3-4.9-3.2-1.3 0-2.8 1.5-5.1 3 .6-2.7 1.2-4.8.6-6.1C6 13 4.1 12.2 2.2 10.7c2.7-.4 5-.4 6.1-1.3C9.5 8.5 10.7 6.2 12 3.2Z",
    trap: "M4.5 4.8c4.9 4.6 9.9 9.5 15.2 14.6M19.3 4.3C14.7 9.2 9.7 14.2 4.7 19.7",
    usage: "M3.8 12.9c1.9 1.7 3.4 3.5 4.7 5.7C11.7 13 15.3 8.3 20.6 4.6",
    mnemonic:
      "M5 19.5C5.6 14 6 9.3 6.2 4.7c2 4.3 3.9 7.5 5.9 10.4 1.9-3 3.8-6.4 5.9-10.3.1 4.8.4 9.3 1 14.5",
    note: "M4 7.2c5-.5 10.3-.6 16-.3M4.2 12.3c4.7-.4 9.2-.5 13.8-.3M4 17.3c3-.3 6-.3 9.2-.2",
  };
  if (kind === "pearl")
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M7.8 10.5c.6-1.7 1.7-2.7 3.3-3" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={d[kind] ?? d.note} />
    </svg>
  );
}
