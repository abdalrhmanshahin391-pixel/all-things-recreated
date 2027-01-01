import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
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
}: {
  sessions: StudySession[];
  lang: RoomLang;
  now: number;
  /** On a course's own page its name is not repeated. */
  inCourse?: boolean;
  onDeviceOnly?: boolean;
}) {
  const c = ROOM[lang];
  return (
    <section className="sr-block" aria-labelledby="sr-sessions-title">
      <div className="sr-block-head">
        <h2 id="sr-sessions-title">{c.sessions.title}</h2>
      </div>
      {sessions.length === 0 ? (
        <p className="sr-empty">{c.sessions.empty}</p>
      ) : (
        <ul className="sr-sessions">
          {sessions.map((s) => {
            const t = tally(s);
            const open = s.status === "open";
            const about = [
              inCourse ? null : s.courseTitle,
              c.mode[s.mode],
              when(s.touchedAt, now, lang),
            ].filter(Boolean);
            return (
              <li key={s.id}>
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
              </li>
            );
          })}
        </ul>
      )}
      {onDeviceOnly && sessions.length > 0 && (
        <p className="sr-muted" style={{ marginTop: 14 }}>
          {c.sessions.device}
        </p>
      )}
    </section>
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
