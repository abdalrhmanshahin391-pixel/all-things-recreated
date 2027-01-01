import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useLang } from "@/components/LanguageProvider";
import { ROOM } from "@/components/study/room/copy";
import { CourseFrame, useCourseRoom } from "@/components/study/room/CourseRoom";
import { storeFor, useForgetStudy } from "@/components/study/room/data";
import { NewSessionView, type NewSessionChoice } from "@/components/study/room/NewSessionView";
import { forgetTicks } from "@/components/study/room/TopicPicker";
import { loadCandidates } from "@/components/study/room/questions";
import { useAuth } from "@/hooks/useAuth";
import { latestMarks, pickQuestions } from "@/lib/study-room/progress";
import { newSession, type StudyFilter } from "@/lib/study-room/session";

export const Route = createFileRoute("/courses/$courseId/new")({
  validateSearch: (s: Record<string, unknown>): { topics?: string; only?: StudyFilter } => ({
    // Their ids with commas between, or "all".
    topics: typeof s.topics === "string" && s.topics ? s.topics : undefined,
    only: s.only === "new" || s.only === "wrong" || s.only === "flagged" ? s.only : undefined,
  }),
  head: () => ({
    meta: [{ title: "New session — AquaQBank" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: NewSessionPage,
});

function NewSessionPage() {
  const { courseId } = Route.useParams();
  const { topics, only } = Route.useSearch();
  const { user, loading } = useAuth();
  const { lang } = useLang();
  const navigate = useNavigate();
  const room = useCourseRoom(courseId);
  const forget = useForgetStudy(user?.id);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const starting = useRef(false);
  const c = ROOM[lang].make;

  useEffect(() => {
    if (loading || user) return;
    const kept = new URLSearchParams();
    if (topics) kept.set("topics", topics);
    if (only) kept.set("only", only);
    const next = `/courses/${courseId}/new${kept.size ? `?${kept}` : ""}`;
    navigate({ to: "/login", search: { next }, replace: true });
  }, [loading, user, courseId, topics, only, navigate]);

  // Without topics, the course's page asks for them first.
  useEffect(() => {
    if (!user || topics || only) return;
    void navigate({
      to: "/courses/$courseId",
      params: { courseId },
      search: { choose: 1 },
      replace: true,
    });
  }, [user, courseId, topics, only, navigate]);

  async function start(choice: NewSessionChoice) {
    if (!user || !room.course || starting.current) return;
    starting.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const open = room.groups
        .flatMap((g) => g.topics)
        .filter((t) => !room.challengeTopics.has(t.id));
      const chosen = choice.topics.length ? open.filter((t) => choice.topics.includes(t.id)) : open;
      const questionIds = pickQuestions({
        candidates: await loadCandidates(courseId, chosen),
        inOrder: room.inOrder,
        marks: latestMarks(room.attempts.data ?? []),
        flagged: new Set((room.flags.data ?? []).map((f) => f.questionId)),
        filter: choice.filter,
        count: choice.count,
      });
      if (!questionIds.length) {
        setProblem(c.none[choice.filter]);
        return;
      }
      const store = storeFor(user.id);
      const s = newSession(
        {
          id: crypto.randomUUID(),
          userId: user.id,
          courseId,
          courseTitle: room.course.title,
          topics: choice.topics.length ? chosen.map((t) => t.name) : [],
          mode: choice.mode,
          filter: choice.filter,
          subjectIds: choice.topics.length ? chosen.map((t) => t.id) : [],
          questionIds,
          minutes: choice.minutes,
        },
        Date.now(),
      );
      store.save(s);
      forgetTicks(courseId);
      void store.push(s.id).then(forget);
      await navigate({
        to: "/courses/$courseId/session/$sessionId",
        params: { courseId, sessionId: s.id },
      });
    } catch (e) {
      console.error("[study-room] could not start a session", e);
      setProblem(c.failed);
    } finally {
      starting.current = false;
      setBusy(false);
    }
  }

  // The choices show how many questions each leaves, so they wait for the student's own answers.
  const ask = !topics && !only;
  const ready =
    !ask && !!user && room.challengeKnown && !room.attempts.isPending && !room.flags.isPending;
  return (
    <CourseFrame room={room} place="new">
      {room.course && ready && (
        <NewSessionView
          key={`${topics ?? ""}:${only ?? ""}`}
          lang={lang}
          course={{ id: courseId, title: room.course.title }}
          groups={room.groups}
          progress={room.progress}
          challengeTopics={room.challengeTopics}
          firstTopics={topics && topics !== "all" ? topics.split(",") : []}
          firstFilter={only ?? "all"}
          busy={busy}
          problem={problem}
          onStart={start}
        />
      )}
    </CourseFrame>
  );
}
