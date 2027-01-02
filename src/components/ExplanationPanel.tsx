import { useEffect, useMemo, useRef, useState } from "react";
import { Scissors, StickyNote, X } from "lucide-react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { rehypeChem } from "@/lib/rehype-chem";
import "katex/dist/katex.min.css";
// mhchem adds \ce{} so chemistry (structures, ions, reaction arrows) renders properly.
import "katex/contrib/mhchem";
import DOMPurify from "dompurify";
import { cleanEducationalExplanation } from "@/lib/aqua-mcq-forge.explanation";
import "@/components/explanation.css";

type Section = {
  kind: "concept" | "correct" | "wrong" | "summary";
  title: string;
  body: string;
};

// Some models occasionally emit the whole markdown table on a single line.
// Re-insert real line breaks so remark-gfm renders it as a table instead of
// showing the raw "| Option | Verdict | ..." text.
function normalizeMarkdownTables(raw: string): string {
  if (!raw) return raw;
  if (/\|\s*[-:]+\s*\|/.test(raw) && /\n\s*\|/.test(raw)) return raw;
  return raw.replace(
    /(\|[^\n]*\|)(\s*\|\s*[-:]+[-:\s|]*\|)([^\n]*)/g,
    (_m, header: string, sep: string, rest: string) => {
      const rows = rest
        .trim()
        .split(/(?<=\|)\s+(?=\|)/g)
        .filter(Boolean);
      return `${header.trim()}\n${sep.trim()}\n${rows.map((r) => r.trim()).join("\n")}`;
    },
  );
}

// Strip A./B./C./D. letter prefixes from the "Why the other options are wrong"
// bullets and from the summary table's Option column. Applies ONLY to the
// "wrong" and "summary" section bodies — concept and correct sections are
// left untouched. This cleans up both old imported explanations and any case
// where Gemini still emits a letter despite the prompt change.
function stripOptionLetters(body: string, kind: Section["kind"]): string {
  if (kind !== "wrong" && kind !== "summary") return body;
  if (!body) return body;
  let out = body;
  if (kind === "wrong") {
    // Remove "**A.** " / "**B.** " etc. at the start of each bullet line
    out = out.replace(/^\s*[-•]\s*\*\*[A-Z]\.\*\*\s*/gim, "- ");
  } else {
    // Summary table: strip leading letter prefix in the first column cells
    // e.g. "| A. Histiocytes |" → "| Histiocytes |"
    out = out.replace(/\|\s*[A-Z]\.\s+/g, "| ");
  }
  return out;
}

function cleanSourceCitation(raw: string): string {
  if (!raw) return "";
  return cleanEducationalExplanation(raw);
}

function parseExplanation(raw: string): Section[] {
  const text = normalizeMarkdownTables(cleanSourceCitation(raw).trim());
  if (!text) return [];
  const correctRe = /(?:^|\n)\s*\**\s*why\s+the\s+correct\s+answer\s+is\s+right\**\s*[:\s]*/i;
  const wrongRe = /(?:^|\n)\s*\**\s*why\s+the\s+other\s+options?\s+(?:are|is)\s+wrong\**\s*[:\s]*/i;
  const summaryRe = /(?:^|\n)\s*\**\s*summary\**\s*[:\s]*/i;
  // Only the old heading "Concept" on its own (or "Concept:") starts this section.
  // Newer headings such as "**Concept review**" must not match, or everything
  // above them is dropped and "review**" is left showing.
  const conceptRe = /(?:^|\n)\s*\**\s*concept(?![ \t]*[A-Za-z])\**\s*[:\s]*/i;

  const find = (re: RegExp) => {
    const m = text.match(re);
    return m ? { idx: text.indexOf(m[0]), len: m[0].length } : null;
  };

  const cMatch = find(conceptRe);
  const rMatch = find(correctRe);
  const wMatch = find(wrongRe);
  const sMatch = find(summaryRe);

  type Marker = { kind: Section["kind"]; title: string; start: number; bodyStart: number };
  const markers: Marker[] = [];
  if (cMatch)
    markers.push({
      kind: "concept",
      title: "Concept",
      start: cMatch.idx,
      bodyStart: cMatch.idx + cMatch.len,
    });
  else if (!rMatch && !wMatch && !sMatch) {
    return [{ kind: "concept", title: "Concept", body: text }];
  } else {
    const firstStart = Math.min(
      ...[rMatch, wMatch, sMatch].filter(Boolean).map((m) => (m as { idx: number }).idx),
    );
    const concept = text.slice(0, firstStart).trim();
    if (concept) markers.push({ kind: "concept", title: "Concept", start: 0, bodyStart: 0 });
  }
  if (rMatch)
    markers.push({
      kind: "correct",
      title: "Why the correct answer is right",
      start: rMatch.idx,
      bodyStart: rMatch.idx + rMatch.len,
    });
  if (wMatch)
    markers.push({
      kind: "wrong",
      title: "Why the other options are wrong",
      start: wMatch.idx,
      bodyStart: wMatch.idx + wMatch.len,
    });
  if (sMatch)
    markers.push({
      kind: "summary",
      title: "Summary",
      start: sMatch.idx,
      bodyStart: sMatch.idx + sMatch.len,
    });

  markers.sort((a, b) => a.start - b.start);
  const sections: Section[] = [];
  for (let i = 0; i < markers.length; i++) {
    const m = markers[i];
    const next = markers[i + 1];
    const end = next ? next.start : text.length;
    let body =
      m.kind === "concept" && m.bodyStart === 0
        ? text.slice(0, end).trim()
        : text.slice(m.bodyStart, end).trim();
    // Strip A./B./C./D. letter prefixes from wrong-option bullets and
    // summary table cells (only for wrong + summary sections).
    body = stripOptionLetters(body, m.kind);
    body = cleanSourceCitation(body);
    // Peel off a trailing markdown table from non-summary sections so it
    // becomes its own Summary block at the bottom.
    if (m.kind !== "summary") {
      const tableMatch = body.match(/(\n\s*\|[^\n]*\|[\s\S]*?)$/);
      if (tableMatch && /\|\s*[-:]+\s*\|/.test(tableMatch[1])) {
        const tableStart = body.lastIndexOf(tableMatch[1]);
        const tableBody = body.slice(tableStart).trim();
        body = body.slice(0, tableStart).trim();
        if (body) sections.push({ kind: m.kind, title: m.title, body });
        sections.push({ kind: "summary", title: "Summary", body: tableBody });
        continue;
      }
    }
    if (body) sections.push({ kind: m.kind, title: m.title, body });
  }
  return sections;
}

export type CapturePayload = {
  snippetHtml: string;
  snippetText: string;
};

type Props = {
  explanation: string;
  onCapture: (payload: CapturePayload) => void;
};

// Inject inline styles into the captured fragment so it renders legibly
// inside the Save dialog and Notes page regardless of theme.
function styleCapturedHtml(rawHtml: string): string {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = rawHtml;

  wrapper.querySelectorAll<HTMLElement>("*").forEach((el) => {
    const tag = el.tagName.toLowerCase();
    el.style.color = "#0a0a0a";
    if (tag === "strong" || tag === "b") {
      el.style.fontWeight = "700";
    }
    if (tag === "table") {
      el.style.width = "100%";
      el.style.borderCollapse = "collapse";
      el.style.background = "#ffffff";
      el.style.margin = "8px 0";
      el.style.fontSize = "14px";
    }
    if (tag === "th") {
      el.style.background = "#0a0a0a";
      el.style.color = "#ffffff";
      el.style.padding = "10px 12px";
      el.style.textAlign = "left";
      el.style.fontWeight = "700";
      el.style.border = "1px solid #0a0a0a";
    }
    if (tag === "td") {
      el.style.background = "#ffffff";
      el.style.padding = "10px 12px";
      el.style.border = "1px solid #e4e4e7";
      el.style.verticalAlign = "top";
    }
    if (tag === "p") el.style.margin = "6px 0";
    if (tag === "ul" || tag === "ol") {
      el.style.margin = "6px 0";
      el.style.paddingLeft = "20px";
    }
  });

  return DOMPurify.sanitize(wrapper.innerHTML);
}

const LABELS =
  "question understanding|key clues?|why it is correct|why the (?:correct )?answer is (?:right|correct)|why (?:the other|all) options? (?:are|is) (?:incorrect|correct|wrong)|clinical distinction|easy way to remember|high[- ]yield points?";
/** A label the explanation was written with, at the start of a line: "**Key clues**", "High-yield point: …". */
const LABEL = new RegExp(
  `^[ \\t]*(#{1,6}[ \\t]*)?(\\*\\*)?(${LABELS})[ \\t]*(:)?(\\*\\*)?[ \\t]*(:)?[ \\t]*(.*)$`,
  "gim",
);
/** Gives those labels, and any line that is bold from end to end, a heading of their own. */
function withHeadings(body: string): string {
  return body
    .replace(LABEL, (line, hash, bold, label: string, c1, _end, c2, rest: string) =>
      hash || bold || c1 || c2 || !rest ? `\n### ${label}\n\n${rest}` : line,
    )
    .replace(/^[ \t]*\*\*([^*\n]{2,80}?):?\*\*:?[ \t]*$/gm, "\n### $1\n");
}
const KEY = /^### (?:high[- ]yield|easy way to remember)/i;

/** The line of the explanation a finger landed on: a whole bullet or table row, not a piece of it. */
function lineAt(target: EventTarget | null, body: HTMLElement): HTMLElement | null {
  if (!(target instanceof Element)) return null;
  const near = target.closest<HTMLElement>("p, li, tr, h2, h3, h4, pre, blockquote");
  const line = near?.closest<HTMLElement>("li, tr") ?? near;
  return line && line !== body && body.contains(line) ? line : null;
}

/** The marked lines as they would stand in a note of their own. */
function linesTogether(lines: HTMLElement[]): { html: string; text: string } {
  const out = document.createElement("div");
  for (const line of lines) {
    const copy = line.cloneNode(true) as HTMLElement;
    copy.removeAttribute("data-picked");
    copy.querySelectorAll("[data-picked]").forEach((e) => e.removeAttribute("data-picked"));
    const home =
      line.tagName === "LI" ? line.parentElement!.tagName : line.tagName === "TR" ? "TABLE" : "";
    if (!home) {
      out.append(copy);
      continue;
    }
    if (out.lastElementChild?.tagName !== home) out.append(document.createElement(home));
    out.lastElementChild!.append(copy);
  }
  return {
    html: out.innerHTML,
    text: lines.map((l) => l.innerText.replace(/\s*\t\s*/g, " | ").trim()).join("\n"),
  };
}

/**
 * With "Create note" on, the student highlights with the mouse or by press and hold, or taps whole
 * lines with a finger or a pencil. What a tablet does differently: its selection handles send no
 * pointer events, so the selection itself is watched, and a tap on Save clears the selection first.
 */
export function ExplanationPanel({ explanation, onCapture }: Props) {
  const [captureMode, setCaptureMode] = useState(false);
  const [ready, setReady] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const save = useRef<HTMLButtonElement>(null);
  const selected = useRef<Range | null>(null);

  const sections = useMemo(() => parseExplanation(explanation), [explanation]);

  const picked = () => {
    const all = [...(body.current?.querySelectorAll<HTMLElement>("[data-picked]") ?? [])];
    return all.filter((line) => !line.parentElement?.closest("[data-picked]"));
  };
  const finish = () => {
    body.current
      ?.querySelectorAll("[data-picked]")
      .forEach((line) => line.removeAttribute("data-picked"));
    selected.current = null;
    setReady(false);
    window.getSelection()?.removeAllRanges();
  };
  function toggleCapture() {
    finish();
    setCaptureMode((v) => !v);
  }

  useEffect(() => {
    const box = body.current;
    if (!captureMode || !box) return;
    let onSave = false;
    let byFinger = false;
    let held = false;

    const down = (e: PointerEvent) => {
      onSave = !!save.current?.contains(e.target as Node);
      byFinger = e.pointerType !== "mouse";
      held = !!selected.current;
    };
    const select = () => {
      const sel = window.getSelection();
      const range = sel?.rangeCount && !sel.isCollapsed ? sel.getRangeAt(0).cloneRange() : null;
      if (range?.intersectsNode(box)) {
        // A handle dragged past the explanation still takes only the explanation.
        if (!box.contains(range.startContainer)) range.setStart(box, 0);
        if (!box.contains(range.endContainer)) range.setEnd(box, box.childNodes.length);
        selected.current = range.toString().trim() ? range : null;
      } else if (!onSave) {
        selected.current = null;
      }
      setReady(!!selected.current || picked().length > 0);
    };
    const tap = (e: MouseEvent) => {
      // The tap that puts a selection away marks nothing.
      if (!byFinger || held || selected.current) return;
      const line = lineAt(e.target, box);
      if (!line) return;
      line.toggleAttribute("data-picked");
      setReady(picked().length > 0);
    };

    document.addEventListener("pointerdown", down, true);
    document.addEventListener("selectionchange", select);
    box.addEventListener("click", tap);
    return () => {
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("selectionchange", select);
      box.removeEventListener("click", tap);
    };
  }, [captureMode]);

  function handleCapture() {
    const range = selected.current;
    const lines = picked();
    if (!range && !lines.length) return;
    let note: { html: string; text: string };
    if (range) {
      const tmp = document.createElement("div");
      tmp.append(range.cloneContents());
      tmp.querySelectorAll("[data-picked]").forEach((e) => e.removeAttribute("data-picked"));
      note = { html: tmp.innerHTML, text: range.toString() };
    } else {
      note = linesTogether(lines);
    }
    finish();
    setCaptureMode(false);
    onCapture({ snippetHtml: styleCapturedHtml(note.html), snippetText: note.text });
  }
  const only = sections.length === 1;
  return (
    <div className="ex">
      <div className="ex-head">
        <b>Explanation</b>
        <div>
          {captureMode && (
            <button
              ref={save}
              type="button"
              className="ex-save"
              onClick={handleCapture}
              onPointerDown={(e) => e.preventDefault()}
              disabled={!ready}
              title={ready ? "Save the highlighted text as a note" : "Highlight some text first"}
            >
              <StickyNote size={16} aria-hidden="true" />
              Save
            </button>
          )}
          <button type="button" onClick={toggleCapture}>
            {captureMode ? (
              <X size={16} aria-hidden="true" />
            ) : (
              <Scissors size={16} aria-hidden="true" />
            )}
            {captureMode ? "Cancel" : "Create note"}
          </button>
        </div>
      </div>
      {captureMode && (
        <p className="ex-tip">
          <span className="ex-mouse">Highlight any part of the explanation, then press Save.</span>
          <span className="ex-touch">
            Tap the lines you want, or press and hold to choose words. Then press Save.
          </span>
        </p>
      )}
      <div ref={body} className="ex-body" data-capture={captureMode ? "" : undefined}>
        {sections.map((s, i) => (
          <SectionBlock key={i} section={s} bare={only && s.kind === "concept"} />
        ))}
      </div>
    </div>
  );
}

const PARTS: Components = {
  table: ({ children }) => (
    <div className="ex-table">
      <table>{children}</table>
    </div>
  ),
  td: ({ children }) => {
    const raw = (Array.isArray(children) ? children : [children])
      .filter((c) => typeof c === "string")
      .join("");
    const right = /✓/.test(raw);
    return (
      <td
        data-right={right ? "" : undefined}
        data-wrong={!right && /✗|✘/.test(raw) ? "" : undefined}
      >
        {children}
      </td>
    );
  },
};

/** `bare`: the whole explanation is one piece, and needs no heading over it. */
function SectionBlock({ section, bare }: { section: Section; bare: boolean }) {
  const body = withHeadings(section.body).trim();
  const title = bare || /^#{1,4} /.test(body) ? "" : `### ${section.title}\n\n`;
  return (title + body)
    .split(/(?=^### )/m)
    .filter((part) => part.trim())
    .map((part, i) => (
      <div key={i} className={KEY.test(part) ? "ex-key" : undefined}>
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkMath]}
          rehypePlugins={[
            [rehypeKatex, { throwOnError: false, strict: false, trust: true }],
            rehypeChem,
          ]}
          components={PARTS}
        >
          {part}
        </ReactMarkdown>
      </div>
    ));
}
