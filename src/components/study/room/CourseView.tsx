import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { num, ROOM } from "@/components/study/room/copy";
import { Arrow, Bar, Figure, SessionList, type RoomLang } from "@/components/study/room/parts";
import type { TopicProgress } from "@/lib/study-room/progress";
import type { StudySession } from "@/lib/study-room/session";

export type RoomTopic = { id: string; name: string; label: string | null; questions: number };
export type RoomGroup = { id: string; name: string; topics: RoomTopic[] };

export function CourseView({
  lang,
  now,
  course,
  groups,
  progress,
  sessions,
  challengeTopics,
  challenge,
  onDeviceOnly,
}: {
  lang: RoomLang;
  now: number;
  course: { id: string; title: string; year: number | null };
  groups: RoomGroup[];
  progress: Map<string, TopicProgress>;
  sessions: StudySession[];
  /** Topics kept for the course challenge until the student plays or ignores it. */
  challengeTopics: Set<string>;
  challenge?: ReactNode;
  onDeviceOnly: boolean;
}) {
  const c = ROOM[lang];
  const topics = groups.flatMap((g) => g.topics);
  const total = topics.reduce((n, t) => n + t.questions, 0);
  const sum = topics.reduce(
    (n, t) => {
      const p = progress.get(t.id);
      return {
        done: n.done + (p?.done ?? 0),
        right: n.right + (p?.right ?? 0),
        wrong: n.wrong + (p?.wrong ?? 0),
        flagged: n.flagged + (p?.flagged ?? 0),
      };
    },
    { done: 0, right: 0, wrong: 0, flagged: 0 },
  );
  const practise = (only: "wrong" | "flagged") => (
    <Link to="/courses/$courseId/new" params={{ courseId: course.id }} search={{ only }}>
      {c.course.practise}
    </Link>
  );
  return (
    <>
      <div className="sr-head">
        <div>
          <h1>
            <bdi>{course.title}</bdi>
          </h1>
          <p>
            {course.year ? `${c.course.year(course.year)} · ` : ""}
            {c.course.facts(topics.length, num(total))}
          </p>
        </div>
        {topics.length > 0 && (
          <Link to="/courses/$courseId/new" params={{ courseId: course.id }} className="sr-btn">
            {c.nav.newSession}
            <Arrow />
          </Link>
        )}
      </div>
      <dl className="sr-figures">
        <Figure label={c.course.done} value={sum.done} note={c.course.of(num(total))} />
        <Figure
          label={c.course.percent}
          value={sum.done ? `${Math.round((sum.right / sum.done) * 100)}%` : "0%"}
          note={sum.done ? null : c.dash.figures.noAnswers}
        />
        <Figure
          label={c.course.wrong}
          value={sum.wrong}
          note={sum.wrong > 0 ? practise("wrong") : null}
        />
        <Figure
          label={c.course.flagged}
          value={sum.flagged}
          note={sum.flagged > 0 ? practise("flagged") : null}
        />
      </dl>
      {challenge && <div className="sr-block">{challenge}</div>}

      <SessionList sessions={sessions} lang={lang} now={now} inCourse onDeviceOnly={onDeviceOnly} />

      <section className="sr-block" aria-labelledby="sr-topics-title">
        <h2 id="sr-topics-title">{c.course.topics}</h2>
        {topics.length === 0 ? (
          <p className="sr-empty">{c.course.noTopics}</p>
        ) : (
          <p className="sr-muted" style={{ marginTop: 6 }}>
            {c.course.topicsText}
          </p>
        )}
        {groups
          .filter((g) => g.topics.length > 0)
          .map((g) => (
            <div key={g.id} className="sr-group">
              {groups.length > 1 && (
                <h3>
                  <bdi>{g.name}</bdi>
                </h3>
              )}
              <ul className="sr-topics">
                {g.topics.map((t) => {
                  const done = Math.min(t.questions, progress.get(t.id)?.done ?? 0);
                  const inside = (
                    <>
                      <span>
                        <bdi>{t.name}</bdi>
                        {t.label && <small className="sr-tag">{t.label}</small>}
                        {challengeTopics.has(t.id) && (
                          <small className="sr-tag">{c.course.challenge}</small>
                        )}
                      </span>
                      <Bar value={done} of={t.questions} />
                      <em dir="ltr">{c.course.topicCount(done, t.questions)}</em>
                    </>
                  );
                  return (
                    <li key={t.id}>
                      {t.questions === 0 || challengeTopics.has(t.id) ? (
                        <span data-off="">{inside}</span>
                      ) : (
                        <Link
                          to="/courses/$courseId/new"
                          params={{ courseId: course.id }}
                          search={{ topics: t.id }}
                        >
                          {inside}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
      </section>
    </>
  );
}
