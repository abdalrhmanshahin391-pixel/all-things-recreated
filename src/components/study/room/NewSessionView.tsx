import { useMemo, useState } from "react";
import { Search } from "lucide-react";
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

/** A minute a question, rounded to five, with less and more around it. */
export function timeChoices(count: number): number[] {
  const five = (n: number) => Math.max(5, Math.round(n / 5) * 5);
  return [...new Set([five(count * 0.75), five(count), five(count * 1.5)])];
}

export function NewSessionView({
  lang,
  courseTitle,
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
  courseTitle: string;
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
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(firstTopics));
  const [wanted, setWanted] = useState(20);
  const [timed, setTimed] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  const open = useMemo(
    () => groups.flatMap((g) => g.topics).filter((t) => !challengeTopics.has(t.id)),
    [groups, challengeTopics],
  );
  const picked = open.filter((t) => chosen.has(t.id));
  const included = picked.length ? picked : open;
  const available = (f: StudyFilter) =>
    included.reduce((n, t) => n + countFor(f, t.questions, progress.get(t.id)), 0);
  const most = Math.min(MAX_QUESTIONS, available(filter));
  const count = Math.max(0, Math.min(wanted, most));
  const times = timeChoices(count);
  // The limit belongs to a number of questions: when that changes, the middle choice takes over.
  const minutes =
    mode === "exam" && timed !== null
      ? times.includes(timed)
        ? timed
        : times[Math.floor(times.length / 2)]!
      : null;

  const toggle = (ids: string[], on: boolean) =>
    setChosen((old) => {
      const next = new Set(old);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  const word = search.trim().toLowerCase();
  const shown = groups
    .map((g) => ({
      ...g,
      topics: g.topics.filter((t) => !word || t.name.toLowerCase().includes(word)),
    }))
    .filter((g) => g.topics.length > 0);

  return (
    <>
      <div className="sr-head">
        <div>
          <h1>{c.title}</h1>
          <p>
            <bdi>{courseTitle}</bdi>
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
          </fieldset>

          <fieldset>
            <legend>{c.howMany}</legend>
            {most === 0 ? (
              <p className="sr-muted">{c.none[filter]}</p>
            ) : (
              <>
                <div className="sr-many">
                  <input
                    type="range"
                    min={1}
                    max={most}
                    value={count}
                    aria-label={c.count}
                    onChange={(e) => setWanted(Number(e.target.value))}
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={most}
                    value={count}
                    aria-label={c.count}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => {
                      const n = Math.floor(Number(e.target.value));
                      if (Number.isFinite(n)) setWanted(Math.max(1, n));
                    }}
                  />
                </div>
                <p className="sr-muted" style={{ marginTop: 8 }}>
                  {c.available(available(filter))}
                </p>
              </>
            )}
          </fieldset>

          {mode === "exam" && most > 0 && (
            <fieldset>
              <legend>{c.time}</legend>
              <div className="sr-times">
                {[null, ...times].map((m) => (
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

          <fieldset>
            <legend>{c.topics}</legend>
            <div className="sr-block-head" style={{ marginTop: -10, marginBottom: 8 }}>
              <p className="sr-muted">{c.topicsText}</p>
              {picked.length > 0 && (
                <button type="button" className="sr-link" onClick={() => setChosen(new Set())}>
                  {c.clear}
                </button>
              )}
            </div>
            {open.length > 8 && (
              <label className="sr-search">
                <Search size={19} aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  placeholder={c.search}
                  aria-label={c.search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                />
              </label>
            )}
            {shown.length === 0 && <p className="sr-empty">{c.noMatch}</p>}
            {shown.map((g) => {
              const free = g.topics.filter((t) => !challengeTopics.has(t.id));
              const on = free.length > 0 && free.every((t) => chosen.has(t.id));
              return (
                <div key={g.id}>
                  {groups.length > 1 && (
                    <label className="sr-check" data-group="">
                      <input
                        type="checkbox"
                        checked={on}
                        disabled={free.length === 0}
                        onChange={() =>
                          toggle(
                            free.map((t) => t.id),
                            !on,
                          )
                        }
                      />
                      <span>
                        <bdi>{g.name}</bdi>
                      </span>
                    </label>
                  )}
                  {g.topics.map((t) => {
                    const off = challengeTopics.has(t.id);
                    return (
                      <label key={t.id} className="sr-check">
                        <input
                          type="checkbox"
                          checked={chosen.has(t.id) && !off}
                          disabled={off}
                          onChange={() => toggle([t.id], !chosen.has(t.id))}
                        />
                        <span>
                          <bdi>{t.name}</bdi>
                          {off && <small className="sr-tag">{all.course.challenge}</small>}
                        </span>
                        <em dir="ltr">{num(countFor(filter, t.questions, progress.get(t.id)))}</em>
                      </label>
                    );
                  })}
                </div>
              );
            })}
            {challengeTopics.size > 0 && (
              <p className="sr-muted" style={{ marginTop: 14 }}>
                {c.challengeOut}
              </p>
            )}
          </fieldset>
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
