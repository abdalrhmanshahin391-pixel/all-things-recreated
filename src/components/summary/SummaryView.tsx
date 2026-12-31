import { useMemo, type ReactNode } from "react";
import type { SummaryContent } from "@/lib/summaries.functions";
import { READER as c } from "@/components/summary/copy";
import { LivePlate } from "@/components/summary/Plate";
import { plateFor } from "@/components/summary/plates";
import { BlockRenderer } from "@/components/summary/SummaryBlocks";
import { watermarkBackground } from "@/components/summary/WatermarkPattern";
import "@/components/home/front/front.css";
import "@/components/summary/summary.css";

type Props = {
  content: SummaryContent;
  siteName: string;
  tagline?: string;
  authorName?: string;
  createdAt?: string;
};

type Numbered = SummaryContent["sections"][number] & { n: number };

/**
 * A summary as sheets of paper: the first with its title, drawing and contents, then the sections with a
 * margin for what is worth a mark, then the recap. A sheet has the shape of A4 and grows if it must, so
 * nothing on it is ever cut.
 */
export function SummaryView({ content, siteName, tagline, authorName, createdAt }: Props) {
  const pages = useMemo(() => paginate(content), [content]);
  const plate = plateFor(content.title, content.subtitle);
  const sheet = (n: number, children: ReactNode, key?: number) => (
    <article
      key={key}
      className="sm-page"
      style={{ backgroundImage: watermarkBackground(siteName) }}
      aria-label={c.page(n)}
    >
      {children}
      <footer>
        <span>{siteName}</span>
        <span>{content.title}</span>
        <span>{n}</span>
      </footer>
    </article>
  );
  const date = createdAt ? new Date(createdAt).toLocaleDateString("en-GB", DAY) : null;

  return (
    <div className="sm-doc">
      {sheet(
        1,
        <>
          <header className="sm-front">
            <h1 data-long={content.title.length > 44 || undefined}>{content.title}</h1>
            {content.subtitle && <p>{content.subtitle}</p>}
            <LivePlate file={plate.file} alt={plate.name} />
            <small>
              {[authorName, date].filter(Boolean).join(", ")}
              {tagline && <span>{tagline}</span>}
            </small>
          </header>
          <nav className="sm-contents" aria-label={c.contents}>
            <h2>{c.contents}</h2>
            <ol>
              {pages.flatMap((p, i) =>
                p.map((s) => (
                  <li key={s.n}>
                    <a href={`#section-${s.n}`}>
                      <b>{s.n}</b>
                      <span>{s.heading}</span>
                      <i>{i + 2}</i>
                    </a>
                  </li>
                )),
              )}
              <li>
                <a href="#recap">
                  <b aria-hidden="true" />
                  <span>{c.recap}</span>
                  <i>{pages.length + 2}</i>
                </a>
              </li>
            </ol>
          </nav>
        </>,
      )}
      {pages.map((p, i) =>
        sheet(
          i + 2,
          p.map((s) => (
            <section key={s.n} id={`section-${s.n}`} className="sm-section">
              <div className="sm-section-head">
                <span>{s.n}</span>
                <h2>
                  {s.heading}
                  {s.kicker && <small>{s.kicker}</small>}
                </h2>
              </div>
              {s.blocks.map((b, j) => (
                <BlockRenderer key={j} block={b} />
              ))}
            </section>
          )),
          i,
        ),
      )}
      {sheet(
        pages.length + 2,
        <section id="recap" className="sm-recap">
          <h2>{c.recap}</h2>
          {content.recap.length ? (
            <ol>
              {content.recap.map((r, i) => (
                <li key={i}>
                  <b>{i + 1}</b>
                  <span>{r.replace(/\*\*/g, "")}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p>{c.noRecap}</p>
          )}
        </section>,
      )}
    </div>
  );
}

export const DAY = { day: "numeric", month: "short", year: "numeric" } as const;

/** About how much fits on a sheet, by the kind of block. */
function paginate(content: SummaryContent): Numbered[][] {
  const BUDGET = 25;
  const pages: Numbered[][] = [];
  let current: Numbered[] = [];
  let used = 0;

  content.sections.forEach((s, i) => {
    let w = 2;
    for (const b of s.blocks) {
      if (b.type === "paragraph") w += 2;
      else if (b.type === "bullets" || b.type === "usage") w += Math.max(2, b.items.length * 0.7);
      else if (b.type === "callout" || b.type === "mnemonic") w += 3;
      else if (b.type === "table") w += 4 + b.rows.length * 0.9;
    }
    if (used + w > BUDGET && current.length) {
      pages.push(current);
      current = [];
      used = 0;
    }
    current.push({ ...s, n: i + 1 });
    used += w;
  });
  if (current.length) pages.push(current);
  return pages;
}
