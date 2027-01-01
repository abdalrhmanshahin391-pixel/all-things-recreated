import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronDown, Flag, Trophy } from "lucide-react";
import type { CourseTools } from "@/components/study/room/CourseTools";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { num, ROOM } from "@/components/study/room/copy";
import type { RoomGroup, RoomTopic } from "@/components/study/room/CourseView";
import { Arrow, Bar, type RoomLang } from "@/components/study/room/parts";
import type { TopicProgress } from "@/lib/study-room/progress";

/** What was ticked in each course, for going to the new session and back to change it. */
const kept = new Map<string, Set<string>>();
/** A session started: the next one is chosen afresh. */
export const forgetTicks = (courseId: string) => void kept.delete(courseId);

type Way = "new" | "study";

/** Which topics are ticked on a course's page, and where the two buttons go with them. */
export function useTopicChoice({
  courseId,
  groups,
  challengeTopics,
  ask,
  onAsked,
}: {
  courseId: string;
  groups: RoomGroup[];
  challengeTopics: Set<string>;
  /** "New session" was pressed somewhere else: the same as pressing it here. */
  ask: boolean;
  onAsked: () => void;
}) {
  const navigate = useNavigate();
  const [ticked, setTicked] = useState<Set<string>>(() => kept.get(courseId) ?? new Set());
  const [asking, setAsking] = useState<Way | null>(null);
  useEffect(() => void kept.set(courseId, ticked), [courseId, ticked]);
  const can = (t: RoomTopic) => t.questions > 0 && !challengeTopics.has(t.id);
  const all = groups.flatMap((g) => g.topics).filter(can);
  const chosen = all.filter((t) => ticked.has(t.id));

  const go = (way: Way, topics: string) => {
    const params = { courseId };
    if (way === "new") void navigate({ to: "/courses/$courseId/new", params, search: { topics } });
    else
      void navigate({
        to: "/courses/$courseId/run",
        params,
        search: {
          mode: "study",
          subjects: topics,
          timed: 0,
          duration: 0,
          pool: "all",
          t: undefined,
        },
      });
  };
  const start = (way: Way) => {
    if (!chosen.length) setAsking(way);
    else go(way, chosen.length === all.length ? "all" : chosen.map((t) => t.id).join(","));
  };
  const latest = useRef({ start, onAsked });
  latest.current = { start, onAsked };
  useEffect(() => {
    if (!ask) return;
    latest.current.onAsked();
    latest.current.start("new");
  }, [ask]);

  return {
    all,
    chosen,
    can,
    ticked,
    asking,
    start,
    startAll: () => go(asking ?? "new", "all"),
    stopAsking: () => setAsking(null),
    tick: (topics: RoomTopic[], on: boolean) =>
      setTicked((old) => {
        const next = new Set(old);
        for (const t of topics) {
          if (on) next.add(t.id);
          else next.delete(t.id);
        }
        return next;
      }),
  };
}
export type TopicChoice = ReturnType<typeof useTopicChoice>;

/** A tick for several topics at once: a line through it while only some of them are ticked. */
function TickAll({
  label,
  topics,
  choice,
}: {
  label: string;
  topics: RoomTopic[];
  choice: TopicChoice;
}) {
  const n = topics.filter((t) => choice.ticked.has(t.id)).length;
  const on = topics.length > 0 && n === topics.length;
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={on}
      disabled={topics.length === 0}
      ref={(el) => {
        if (el) el.indeterminate = n > 0 && !on;
      }}
      onChange={() => choice.tick(topics, !on)}
    />
  );
}

/** Study mode shows the answers; a new session asks for them. */
export function StartButtons({ lang, choice }: { lang: RoomLang; choice: TopicChoice }) {
  const c = ROOM[lang].nav;
  return (
    <div className="sr-start">
      <button type="button" className="sr-btn sr-btn-quiet" onClick={() => choice.start("study")}>
        {c.study}
      </button>
      <button type="button" className="sr-btn" onClick={() => choice.start("new")}>
        {c.newSession}
        <Arrow />
      </button>
    </div>
  );
}

/** The course's sections, closed until they are pressed, with a tick on each section and topic. */
export function TopicPicker({
  lang,
  groups,
  progress,
  badged,
  choice,
  tools,
}: {
  lang: RoomLang;
  groups: RoomGroup[];
  progress: Map<string, TopicProgress>;
  badged: string[];
  choice: TopicChoice;
  /** An admin's menus. */
  tools?: CourseTools;
}) {
  const c = ROOM[lang];
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const filled = groups.filter((g) => g.topics.length > 0 || tools);
  const flaggedIn = (t: RoomTopic) => Math.min(t.questions, progress.get(t.id)?.flagged ?? 0);
  const flag = (n: number) =>
    n > 0 && (
      <span className="sr-flagged">
        <Flag size={14} fill="currentColor" aria-hidden="true" />
        {c.course.flaggedCount(n)}
      </span>
    );

  const badge = (topics: RoomTopic[]) =>
    topics.some((t) => badged.includes(t.id)) && (
      <span className="sr-challenge">
        <Trophy size={13} aria-hidden="true" />
        {c.course.challenge}
      </span>
    );

  return (
    <section className="sr-block" aria-labelledby="sr-topics-title">
      <div className="sr-block-head">
        <h2 id="sr-topics-title" tabIndex={-1}>
          {c.course.topics}
        </h2>
        {choice.all.length > 0 && (
          <label className="sr-all">
            <TickAll label={c.make.allTopics} topics={choice.all} choice={choice} />
            {c.make.allTopics}
          </label>
        )}
      </div>
      {filled.length === 0 ? (
        <p className="sr-empty">{c.course.noTopics}</p>
      ) : (
        <p className="sr-muted">{c.course.topicsText}</p>
      )}
      <div className="sr-sections">
        {filled.map((g) => {
          const free = g.topics.filter(choice.can);
          const n = free.filter((t) => choice.ticked.has(t.id)).length;
          const shown = open.has(g.id);
          return (
            <div key={g.id} className="sr-section">
              <div className="sr-section-head">
                <TickAll label={c.course.tickSection(g.name)} topics={free} choice={choice} />
                <h3>
                  <button
                    type="button"
                    aria-expanded={shown}
                    aria-controls={`sr-section-${g.id}`}
                    onClick={() =>
                      setOpen((old) => {
                        const next = new Set(old);
                        if (!next.delete(g.id)) next.add(g.id);
                        return next;
                      })
                    }
                  >
                    <span>
                      <bdi>{g.name}</bdi>
                      {badge(g.topics)}
                      <small>
                        {c.make.nTopics(g.topics.length)}
                        {n > 0 && ` · ${c.course.chosen(n)}`}
                      </small>
                    </span>
                    {flag(g.topics.reduce((sum, t) => sum + flaggedIn(t), 0))}
                    <ChevronDown size={22} aria-hidden="true" />
                  </button>
                </h3>
                {tools?.menu("section", g.id)}
              </div>
              <ul id={`sr-section-${g.id}`} className="sr-topics" hidden={!shown}>
                {g.topics.map((t) => {
                  const done = Math.min(t.questions, progress.get(t.id)?.done ?? 0);
                  return (
                    <li key={t.id}>
                      <label>
                        <input
                          type="checkbox"
                          disabled={!choice.can(t)}
                          checked={choice.can(t) && choice.ticked.has(t.id)}
                          onChange={(e) => choice.tick([t], e.target.checked)}
                        />
                        <span className="sr-topic-name">
                          <bdi>{t.name}</bdi>
                          {t.label && <small className="sr-tag">{t.label}</small>}
                          {badge([t])}
                          {flag(flaggedIn(t))}
                        </span>
                        <Bar value={done} of={t.questions} />
                        <em dir="ltr">{c.course.topicCount(done, t.questions)}</em>
                      </label>
                      {tools?.menu("topic", t.id)}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>

      {choice.chosen.length > 0 && (
        <div className="sr-chosen">
          <p role="status">
            <b>{c.make.nTopics(choice.chosen.length)}</b>{" "}
            <span>
              {c.course.questions(num(choice.chosen.reduce((s, t) => s + t.questions, 0)))}
            </span>
          </p>
          <button type="button" className="sr-link" onClick={() => choice.tick(choice.all, false)}>
            {c.make.clear}
          </button>
          <StartButtons lang={lang} choice={choice} />
        </div>
      )}
      <AskTopics lang={lang} choice={choice} />
    </section>
  );
}

/** "New session" or "Study mode" with nothing ticked: pick the topics, or take them all. */
function AskTopics({ lang, choice }: { lang: RoomLang; choice: TopicChoice }) {
  const c = ROOM[lang].course.ask;
  const pick = useRef(false);
  return (
    <Dialog open={!!choice.asking} onOpenChange={(open) => !open && choice.stopAsking()}>
      <DialogContent
        className="sr sr-dialog"
        onCloseAutoFocus={(e) => {
          if (!pick.current) return;
          pick.current = false;
          e.preventDefault();
          const title = document.getElementById("sr-topics-title");
          title?.focus({ preventScroll: true });
          title?.scrollIntoView({ block: "start" });
        }}
      >
        <DialogTitle>{c.title}</DialogTitle>
        <DialogDescription>{c.text}</DialogDescription>
        <div className="sr-dialog-go">
          <button type="button" className="sr-btn sr-btn-quiet" onClick={choice.startAll}>
            {ROOM[lang].make.allTopics}
          </button>
          <button
            type="button"
            className="sr-btn"
            onClick={() => {
              pick.current = true;
              choice.stopAsking();
            }}
          >
            {c.choose}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
