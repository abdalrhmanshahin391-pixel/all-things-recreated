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
  const conceptRe = /(?:^|\n)\s*\**\s*concept\**\s*[:\s]*/i;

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

export function ExplanationPanel({ explanation, onCapture }: Props) {
  const [captureMode, setCaptureMode] = useState(false);
  const [floatPos, setFloatPos] = useState<{ x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const pendingRangeRef = useRef<Range | null>(null);

  const sections = useMemo(() => parseExplanation(explanation), [explanation]);

  function toggleCapture() {
    setCaptureMode((v) => !v);
    setFloatPos(null);
    pendingRangeRef.current = null;
    window.getSelection()?.removeAllRanges();
  }

  useEffect(() => {
    if (!captureMode) return;

    function updateFromSelection() {
      const sel = window.getSelection();
      const container = containerRef.current;
      if (!sel || !container || sel.rangeCount === 0 || sel.isCollapsed) {
        setFloatPos(null);
        pendingRangeRef.current = null;
        return;
      }
      const range = sel.getRangeAt(0);
      if (!container.contains(range.commonAncestorContainer)) {
        setFloatPos(null);
        pendingRangeRef.current = null;
        return;
      }
      const text = sel.toString().trim();
      if (!text) {
        setFloatPos(null);
        pendingRangeRef.current = null;
        return;
      }
      pendingRangeRef.current = range.cloneRange();
      const rects = range.getClientRects();
      const last = rects[rects.length - 1];
      if (!last) {
        setFloatPos(null);
        return;
      }
      const x = Math.min(window.innerWidth - 180, Math.max(12, last.right - 60));
      const y = Math.min(window.innerHeight - 60, last.bottom + 10);
      setFloatPos({ x, y });
    }

    function onPointerUp() {
      requestAnimationFrame(updateFromSelection);
    }
    function onSelChange() {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        setFloatPos(null);
        pendingRangeRef.current = null;
      }
    }
    function onScroll() {
      requestAnimationFrame(updateFromSelection);
    }

    document.addEventListener("pointerup", onPointerUp);
    document.addEventListener("selectionchange", onSelChange);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("pointerup", onPointerUp);
      document.removeEventListener("selectionchange", onSelChange);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [captureMode]);

  function handleCapture() {
    const range = pendingRangeRef.current;
    if (!range) return;
    const frag = range.cloneContents();
    const tmp = document.createElement("div");
    tmp.appendChild(frag);
    const rawHtml = tmp.innerHTML;
    const text = range.toString();
    const snippetHtml = styleCapturedHtml(rawHtml);

    pendingRangeRef.current = null;
    setFloatPos(null);
    setCaptureMode(false);
    window.getSelection()?.removeAllRanges();

    onCapture({ snippetHtml, snippetText: text });
  }

  const only = sections.length === 1;
  return (
    <div className="ex">
      <div className="ex-head">
        <b>Explanation</b>
        <div>
          {captureMode && (
            <button
              type="button"
              className="ex-save"
              onClick={handleCapture}
              onPointerDown={(e) => e.preventDefault()}
              disabled={!floatPos}
              title={floatPos ? "Save the highlighted text as a note" : "Highlight some text first"}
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
        <p className="ex-tip">Highlight any part of the explanation, then press Save.</p>
      )}
      <div ref={containerRef} className="ex-body" data-capture={captureMode ? "" : undefined}>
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
