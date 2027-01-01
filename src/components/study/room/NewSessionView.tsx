import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { num, ROOM } from "@/components/study/room/copy";
import type { RoomGroup } from "@/components/study/room/CourseView";
import { Arrow, type RoomLang } from "@/components/study/room/parts";
import { countFor, type TopicProgress } from "@/lib/study-room/progress";
import { MAX_QUESTIONS, type StudyFilter, type StudyMode } from "@/lib/study-room/session";

const FILTERS: StudyFilter[] = ["all", "new", "wrong", "flagged"];

export type NewSessionChoice = {
  mode: StudyMode;
  filter: StudyFilter;
  /** Empty for the whole course. */
  topics: string[];
  count: number;
  minutes: number | null;
};

/** An exam's time in minutes; null for no limit. */
const TIMES = [null, 10, 20, 50];

export function NewSessionView({
  lang,
  course,
  groups,
  progress,
  challengeTopics,
  firstTopics,
  firstFilter,
  busy,
  problem,
  onStart,
}: {
  lang: RoomLang;
  course: { id: string; title: string };
  groups: RoomGroup[];
  progress: Map<string, TopicProgress>;
  challengeTopics: Set<string>;
  firstTopics: string[];
  firstFilter: StudyFilter;
  busy: boolean;
  problem: string | null;
  onStart: (choice: NewSessionChoice) => void;
}) {
  const all = ROOM[lang];
  const c = all.make;
  const [mode, setMode] = useState<StudyMode>("practice");
  const [filter, setFilter] = useState<StudyFilter>(firstFilter);
  const [timed, setTimed] = useState<number | null>(null);

  const open = useMemo(
    () => groups.flatMap((g) => g.topics).filter((t) => !challengeTopics.has(t.id)),
    [groups, challengeTopics],
  );
  const picked = open.filter((t) => firstTopics.includes(t.id));
  const included = picked.length ? picked : open;
  const available = (f: StudyFilter) =>
    included.reduce((n, t) => n + countFor(f, t.questions, progress.get(t.id)), 0);
  // All of them, as many as one session can hold.
  const count = Math.min(MAX_QUESTIONS, available(filter));
  const minutes = mode === "exam" ? timed : null;

  return (
    <>
      <div className="sr-head">
        <div>
          <h1>{c.title}</h1>
          <p>
            <bdi>{course.title}</bdi>
            {" · "}
            {picked.length ? c.nTopics(picked.length) : c.allTopics}
            <Link to="/courses/$courseId" params={{ courseId: course.id }} className="sr-change">
              {c.change}
            </Link>
          </p>
        </div>
      </div>
      <form
        className="sr-make"
        onSubmit={(e) => {
          e.preventDefault();
          if (count > 0 && !busy) {
            onStart({ mode, filter, topics: picked.map((t) => t.id), count, minutes });
          }
        }}
      >
        <div>
          <fieldset>
            <legend>{c.kind}</legend>
            <div className="sr-pair">
              {(["practice", "exam"] as const).map((m) => (
                <label key={m} className="sr-pick">
                  <input
                    type="radio"
                    name="mode"
                    checked={mode === m}
                    onChange={() => setMode(m)}
                  />
                  <b>{m === "practice" ? c.practice : c.exam}</b>
                  <small>{m === "practice" ? c.practiceText : c.examText}</small>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>{c.which}</legend>
            <div className="sr-four">
              {FILTERS.map((f) => {
                const n = available(f);
                return (
                  <label key={f} className="sr-pick">
                    <input
                      type="radio"
                      name="filter"
                      checked={filter === f}
                      disabled={n === 0 && filter !== f}
                      onChange={() => setFilter(f)}
                    />
                    <b>{all.filter[f]}</b>
                    <small dir="ltr">{num(n)}</small>
                  </label>
                );
              })}
            </div>
            {count === 0 ? (
              <p className="sr-muted" style={{ marginTop: 12 }}>
                {c.none[filter]}
              </p>
            ) : (
              available(filter) > MAX_QUESTIONS && (
                <p className="sr-muted" style={{ marginTop: 12 }}>
                  {c.most(MAX_QUESTIONS)}
                </p>
              )
            )}
          </fieldset>

          {mode === "exam" && count > 0 && (
            <fieldset>
              <legend>{c.time}</legend>
              <div className="sr-times">
                {TIMES.map((m) => (
                  <label key={m ?? "none"} className="sr-pick">
                    <input
                      type="radio"
                      name="time"
                      checked={minutes === m}
                      onChange={() => setTimed(m)}
                    />
                    {m === null ? c.noLimit : c.minutes(m)}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {challengeTopics.size > 0 && !picked.length && (
            <p className="sr-muted" style={{ marginTop: 28 }}>
              {c.challengeOut}
            </p>
          )}
        </div>

        <aside className="sr-sum">
          <h2>{c.summary}</h2>
          <dl>
            <div>
              <dt>{c.sumKind}</dt>
              <dd>{all.mode[mode]}</dd>
            </div>
            <div>
              <dt>{c.sumWhich}</dt>
              <dd>{all.filter[filter]}</dd>
            </div>
            <div>
              <dt>{c.topics}</dt>
              <dd>{picked.length ? c.nTopics(picked.length) : c.allTopics}</dd>
            </div>
            {mode === "exam" && (
              <div>
                <dt>{c.time}</dt>
                <dd>{minutes ? c.minutes(minutes) : c.noLimit}</dd>
              </div>
            )}
          </dl>
          {problem && <p role="alert">{problem}</p>}
          <button type="submit" className="sr-btn" disabled={busy || count === 0}>
            {busy ? c.starting : c.start(count)}
            {!busy && count > 0 && <Arrow />}
          </button>
        </aside>
      </form>
    </>
  );
}
