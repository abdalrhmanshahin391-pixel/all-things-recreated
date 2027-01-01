import { Children, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { num, ROOM, when, type RoomCopy } from "@/components/study/room/copy";
import { tally, type StudySession } from "@/lib/study-room/session";

export type RoomLang = "en" | "ar";

export function Bar({ value, of }: { value: number; of: number }) {
  const width = of > 0 ? Math.min(100, (value / of) * 100) : 0;
  return (
    <span className="sr-bar" aria-hidden="true">
      <i style={{ width: `${width}%` }} />
    </span>
  );
}

/** The numbers of the questions, in a box that scrolls and keeps the one on the screen in sight. */
export function Cells({
  at,
  open,
  children,
}: {
  at: number;
  /** On a phone, the list was just opened. */
  open: boolean;
  children: React.ReactNode;
}) {
  const box = useRef<HTMLOListElement>(null);
  const many = Children.count(children);
  useEffect(() => {
    const el = box.current;
    const now = el?.querySelector('[aria-current="true"]');
    if (!el || !now) return;
    const a = el.getBoundingClientRect();
    const b = now.getBoundingClientRect();
    if (b.top < a.top + 10 || b.bottom > a.bottom - 10) {
      el.scrollTop += b.top - a.top - (a.height - b.height) / 2;
    }
  }, [at, open, many]);
  return (
    <ol ref={box} className="sr-cells" dir="ltr">
      {children}
    </ol>
  );
}

/** What a session is about: its topics, the first two by name. */
export function sessionName(s: StudySession, c: RoomCopy): string {
  if (!s.topics.length) return c.whole;
  const shown = s.topics.slice(0, 2).join(c.comma);
  return s.topics.length > 2 ? `${shown}${c.more(s.topics.length - 2)}` : shown;
}

/** The last sessions. Pressing one continues it, or opens its answers when it is finished. */
export function SessionList({
  sessions,
  lang,
  now,
  inCourse = false,
  onDeviceOnly = false,
  onRemove,
}: {
  sessions: StudySession[];
  lang: RoomLang;
  now: number;
  /** On a course's own page its name is not repeated. */
  inCourse?: boolean;
  onDeviceOnly?: boolean;
  onRemove: (id: string) => Promise<void>;
}) {
  const c = ROOM[lang];
  const [leaving, setLeaving] = useState<StudySession | null>(null);
  // A course's page shows one, and the second one fading away under the button.
  const [all, setAll] = useState(false);
  const long = inCourse && sessions.length > 1;
  const list = long && !all ? sessions.slice(0, 2) : sessions;
  return (
    <section className="sr-block" aria-labelledby="sr-sessions-title">
      <div className="sr-block-head">
        <h2 id="sr-sessions-title">{c.sessions.title}</h2>
      </div>
      {sessions.length === 0 ? (
        <p className="sr-empty">{c.sessions.empty}</p>
      ) : (
        <ul className="sr-sessions" id="sr-sessions">
          {list.map((s, i) => {
            const t = tally(s);
            const open = s.status === "open";
            const about = [
              inCourse ? null : s.courseTitle,
              c.mode[s.mode],
              when(s.touchedAt, now, lang),
            ].filter(Boolean);
            return (
              <li key={s.id} inert={long && !all && i === 1}>
                <Link
                  to="/courses/$courseId/session/$sessionId"
                  params={{ courseId: s.courseId, sessionId: s.id }}
                >
                  <span className="sr-s-what">
                    <b>
                      <bdi>{sessionName(s, c)}</bdi>
                    </b>
                    <small>{about.join(" · ")}</small>
                  </span>
                  <span className="sr-s-bar">
                    <Bar value={t.answered} of={t.total} />
                    <span dir="ltr">
                      {t.answered}/{t.total}
                    </span>
                  </span>
                  <span className="sr-s-right">
                    {t.percent !== null
                      ? c.sessions.right(t.percent)
                      : s.mode === "exam" && open
                        ? c.sessions.unmarked
                        : c.sessions.none}
                  </span>
                  <span className="sr-s-go" data-open={open ? "" : undefined}>
                    {open ? c.sessions.continue : c.sessions.review}
                  </span>
                </Link>
                <button
                  type="button"
                  className="sr-s-remove"
                  aria-label={c.sessions.remove.button(sessionName(s, c))}
                  onClick={() => setLeaving(s)}
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {long && (
        <div className="sr-sessions-all">
          <button
            type="button"
            className="sr-btn sr-btn-quiet"
            aria-expanded={all}
            aria-controls="sr-sessions"
            onClick={() => setAll(!all)}
          >
            {all ? c.sessions.fewer : c.sessions.all}
          </button>
        </div>
      )}
      {onDeviceOnly && sessions.length > 0 && (
        <p className="sr-muted" style={{ marginTop: 14 }}>
          {c.sessions.device}
        </p>
      )}
      <RemoveSession
        lang={lang}
        session={leaving}
        onRemove={onRemove}
        onClose={() => setLeaving(null)}
      />
    </section>
  );
}

function RemoveSession({
  lang,
  session,
  onRemove,
  onClose,
}: {
  lang: RoomLang;
  session: StudySession | null;
  onRemove: (id: string) => Promise<void>;
  onClose: () => void;
}) {
  const c = ROOM[lang].sessions.remove;
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const close = () => {
    setState("idle");
    onClose();
  };
  return (
    <Dialog open={!!session} onOpenChange={(open) => !open && state !== "busy" && close()}>
      <DialogContent className="sr sr-dialog">
        <DialogTitle>{c.title}</DialogTitle>
        <DialogDescription>{c.text}</DialogDescription>
        {state === "failed" && (
          <p role="alert" className="sr-say" data-bad="" style={{ marginTop: 16 }}>
            {c.failed}
          </p>
        )}
        <div className="sr-dialog-go">
          <button
            type="button"
            className="sr-btn sr-btn-quiet"
            disabled={state === "busy"}
            onClick={close}
          >
            {c.keep}
          </button>
          <button
            type="button"
            className="sr-btn sr-btn-ink"
            disabled={state === "busy"}
            onClick={async () => {
              if (!session) return;
              setState("busy");
              try {
                await onRemove(session.id);
                close();
              } catch (e) {
                console.error("[study] session not removed", e);
                setState("failed");
              }
            }}
          >
            {c.yes}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function Arrow() {
  return <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" className="sr-turn" />;
}

export function Figure({
  label,
  value,
  note,
}: {
  label: string;
  value: number | string;
  note?: React.ReactNode;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <bdi>{typeof value === "number" ? num(value) : value}</bdi>
      </dd>
      {note && <dd>{note}</dd>}
    </div>
  );
}
