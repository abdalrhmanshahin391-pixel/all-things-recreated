import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import DOMPurify from "dompurify";
import { Search, X } from "lucide-react";
import { NOTES as c } from "@/components/study/room/menu-copy";
import { byTopic, findNotes, type Note } from "@/components/study/room/notes";
import { Arrow } from "@/components/study/room/parts";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import "@/components/study/room/notes.css";

/**
 * My notes, as the margin of a textbook: on the left the lines the student saved from an
 * explanation, in print; beside them their own words in blue ink, held to the text by a bracket.
 * The margin is where they write, so it is edited in place.
 */
export function NotesView({
  notes,
  onWrite,
  onDelete,
}: {
  notes: Note[];
  /** Both fail by throwing. */
  onWrite: (id: string, words: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [search, setSearch] = useState("");
  const [course, setCourse] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<Note | null>(null);
  const courses = useMemo(() => {
    const seen = new Map<string, string>();
    for (const n of notes) if (n.course) seen.set(n.courseId, n.course);
    return [...seen].map(([id, name]) => ({ id, name }));
  }, [notes]);
  // The course being shown may have lost its last note.
  const only = courses.some((x) => x.id === course) ? course : null;
  const topics = byTopic(findNotes(notes, search, only));

  if (notes.length === 0) return <NoNotes />;

  return (
    <>
      <div className="sr-head nt-head">
        <div>
          <h1>{c.title}</h1>
          <p>{c.sum(notes.length, new Set(notes.map((n) => n.courseId)).size)}</p>
        </div>
        <label className="sr-search">
          <Search size={19} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={c.search}
            aria-label={c.search}
          />
          {search && (
            <button type="button" onClick={() => setSearch("")} aria-label={c.clear}>
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </label>
      </div>

      {courses.length > 1 && (
        <div className="sr-tabs nt-courses" role="group" aria-label={c.byCourse}>
          {[{ id: null, name: c.all }, ...courses].map((x) => (
            <button
              key={x.id ?? "all"}
              type="button"
              aria-pressed={only === x.id}
              onClick={() => setCourse(x.id)}
            >
              <bdi>{x.name}</bdi>
            </button>
          ))}
        </div>
      )}

      {topics.length === 0 ? (
        <div className="nt-none" role="status">
          <p>{c.none}</p>
          <button
            type="button"
            className="sr-link"
            onClick={() => {
              setSearch("");
              setCourse(null);
            }}
          >
            {c.clear}
          </button>
        </div>
      ) : (
        topics.map((t) => (
          <section key={t.key} className="nt-topic" aria-labelledby={`topic-${t.key}`}>
            <div className="nt-topic-head">
              <h2 id={`topic-${t.key}`}>
                <bdi>{t.topic ?? c.other}</bdi>
              </h2>
              <p>
                {t.course && (
                  <Link to="/courses/$courseId" params={{ courseId: t.notes[0]!.courseId }}>
                    <bdi>{t.course}</bdi>
                  </Link>
                )}
                <span>{c.count(t.notes.length)}</span>
              </p>
            </div>
            <div className="nt-page">
              {t.notes.map((n) => (
                <NoteRow key={n.id} note={n} onWrite={onWrite} onDelete={() => setLeaving(n)} />
              ))}
            </div>
          </section>
        ))
      )}
      <DeleteNote note={leaving} onDelete={onDelete} onClose={() => setLeaving(null)} />
    </>
  );
}

function NoteRow({
  note,
  onWrite,
  onDelete,
}: {
  note: Note;
  onWrite: (id: string, words: string) => Promise<void>;
  onDelete: () => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "failed">("idle");
  const writing = draft !== null;

  async function save() {
    if (draft === null) return;
    setState("saving");
    try {
      await onWrite(note.id, draft.trim());
      setDraft(null);
      setState("idle");
    } catch (e) {
      console.error("[notes] not saved", e);
      setState("failed");
    }
  }

  return (
    <article className="nt-note">
      <Printed html={note.html} />
      <div className="nt-margin">
        {(note.mine || writing) && <Bracket />}
        <div>
          {writing ? (
            <>
              <textarea
                autoFocus
                dir="auto"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={c.placeholder}
                aria-label={c.yours}
              />
              {state === "failed" && (
                <p role="alert" className="nt-failed">
                  {c.saveFailed}
                </p>
              )}
              <p className="nt-tools">
                <button type="button" data-main="" disabled={state === "saving"} onClick={save}>
                  {state === "saving" ? c.saving : c.save}
                </button>
                <button
                  type="button"
                  disabled={state === "saving"}
                  onClick={() => {
                    setDraft(null);
                    setState("idle");
                  }}
                >
                  {c.cancel}
                </button>
              </p>
            </>
          ) : (
            <>
              {note.mine ? (
                <p className="nt-ink" dir="auto">
                  {note.mine}
                </p>
              ) : (
                <button type="button" className="nt-write" onClick={() => setDraft("")}>
                  {c.add}
                </button>
              )}
              <p className="nt-tools">
                <time dateTime={note.at}>{day(note.at)}</time>
                {note.mine && (
                  <button type="button" onClick={() => setDraft(note.mine)}>
                    {c.edit}
                  </button>
                )}
                <button type="button" onClick={onDelete}>
                  {c.delete}
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

/** The saved lines as they were printed. A long one is cut, with its end one tap away. */
function Printed({ html }: { html: string }) {
  const clean = useMemo(() => DOMPurify.sanitize(html), [html]);
  const box = useRef<HTMLDivElement>(null);
  const [long, setLong] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (el) setLong(el.scrollHeight > LONG + 80);
  }, [clean]);
  return (
    <div className="nt-print">
      <div
        ref={box}
        dir="auto"
        className="nt-text"
        data-cut={long && !open ? "" : undefined}
        style={long && !open ? { maxHeight: LONG } : undefined}
        dangerouslySetInnerHTML={{ __html: clean }}
      />
      {long && (
        <button
          type="button"
          className="sr-link"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? c.less : c.more}
        </button>
      )}
    </div>
  );
}
const LONG = 380;

/** Drawn as with a pen, as tall as what it holds. */
function Bracket() {
  return (
    <svg className="nt-bracket" viewBox="0 0 20 100" preserveAspectRatio="none" aria-hidden="true">
      <path
        d="M2 1.5C9 2 11 7 10.5 22C10 38 10 46.5 18.5 49.5C10.5 52 9.5 60 10 76C10.4 92 9.5 97 2.5 98.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function DeleteNote({
  note,
  onDelete,
  onClose,
}: {
  note: Note | null;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
}) {
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const close = () => {
    setState("idle");
    onClose();
  };
  return (
    <Dialog open={!!note} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sr sr-dialog nt-delete">
        <DialogTitle>{c.deleteTitle}</DialogTitle>
        <DialogDescription>{c.deleteText}</DialogDescription>
        {state === "failed" && (
          <p role="alert" className="sr-say" data-bad="" style={{ marginTop: 16 }}>
            {c.deleteFailed}
          </p>
        )}
        <div className="sr-dialog-go">
          <button type="button" className="sr-btn sr-btn-quiet" onClick={close}>
            {c.keep}
          </button>
          <button
            type="button"
            className="sr-btn sr-btn-ink"
            disabled={state === "busy"}
            onClick={async () => {
              if (!note) return;
              setState("busy");
              try {
                await onDelete(note.id);
                close();
              } catch (e) {
                console.error("[notes] not deleted", e);
                setState("failed");
              }
            }}
          >
            {c.delete}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Before the first note: how one is made, on the same page it will stand on. */
function NoNotes() {
  return (
    <>
      <h1>{c.emptyTitle}</h1>
      <p className="nt-lead">{c.emptyText}</p>
      <div className="nt-page nt-first">
        <ol>
          {c.steps.map((s, i) => (
            <li key={s}>
              <b>{i + 1}</b>
              {s}
            </li>
          ))}
        </ol>
        <div className="nt-margin">
          <Bracket />
          <div>
            <p className="nt-ink">{c.emptyMargin}</p>
          </div>
        </div>
      </div>
      <Link to="/courses" className="sr-btn nt-choose">
        {c.emptyButton}
        <Arrow />
      </Link>
    </>
  );
}

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
