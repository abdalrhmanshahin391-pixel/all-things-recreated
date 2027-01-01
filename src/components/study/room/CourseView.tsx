import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ProtectionNotice } from "@/components/protect/ProtectionNotice";
import { num, ROOM } from "@/components/study/room/copy";
import type { CourseTools } from "@/components/study/room/CourseTools";
import { StartButtons, TopicPicker, useTopicChoice } from "@/components/study/room/TopicPicker";
import { Figure, SessionList, type RoomLang } from "@/components/study/room/parts";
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
  badged,
  challenge,
  onDeviceOnly,
  onRemoveSession,
  ask,
  onAsked,
  tools,
}: {
  lang: RoomLang;
  now: number;
  /** `zero`: the preparatory course, which has a number in the database but is no year. */
  course: { id: string; title: string; year: number | null; zero: boolean };
  groups: RoomGroup[];
  progress: Map<string, TopicProgress>;
  sessions: StudySession[];
  /** Topics kept for the course challenge until the student plays or ignores it. */
  challengeTopics: Set<string>;
  /** The topics of a challenge this person can see: they and their sections say so. */
  badged: string[];
  challenge?: ReactNode;
  onDeviceOnly: boolean;
  onRemoveSession: (id: string) => Promise<void>;
  /** Arrived by "New session" from another page. */
  ask: boolean;
  onAsked: () => void;
  /** An admin's menus on the sections and topics. */
  tools?: CourseTools;
}) {
  const c = ROOM[lang];
  const choice = useTopicChoice({ courseId: course.id, groups, challengeTopics, ask, onAsked });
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
            {course.zero
              ? `${c.course.zero} · `
              : course.year
                ? `${c.course.year(course.year)} · `
                : ""}
            {c.course.facts(topics.length, num(total))}
          </p>
        </div>
        {choice.all.length > 0 && <StartButtons lang={lang} choice={choice} />}
      </div>
      <ProtectionNotice className="mt-6" />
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

      <SessionList
        sessions={sessions}
        lang={lang}
        now={now}
        inCourse
        onDeviceOnly={onDeviceOnly}
        onRemove={onRemoveSession}
      />

      <TopicPicker
        lang={lang}
        groups={groups}
        progress={progress}
        badged={badged}
        choice={choice}
        tools={tools}
      />
    </>
  );
}
