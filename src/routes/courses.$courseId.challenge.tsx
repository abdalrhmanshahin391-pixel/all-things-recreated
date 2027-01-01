import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Loader2, Lock } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { ChallengeIntro } from "@/components/challenge/ChallengeIntro";
import { ChallengePlay } from "@/components/challenge/ChallengePlay";
import { ChallengeResultsView } from "@/components/challenge/ChallengeResultsView";
import { useRoomCourse } from "@/components/study/room/data";
import { RoomShell } from "@/components/study/room/RoomShell";
import { useAuth } from "@/hooks/useAuth";
import { capitalizeFirst } from "@/lib/text";
import {
  getChallengeResultsServerFn,
  getChallengeStatusServerFn,
  nextChallengeQuestionServerFn,
  submitChallengeAnswerServerFn,
} from "@/lib/challenge.functions";
import type { ChallengeQuestion, ChallengeResults, ChallengeState } from "@/lib/challenge";

export const Route = createFileRoute("/courses/$courseId/challenge")({
  head: () => ({
    meta: [{ title: "Challenge — AquaQBank" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: ChallengePage,
});

type Phase = "loading" | "intro" | "playing" | "results" | "unavailable";

function ChallengePage() {
  const { courseId } = Route.useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const course = useRoomCourse(userId, courseId).page.data?.course;
  const statusFn = useServerFn(getChallengeStatusServerFn);
  const nextFn = useServerFn(nextChallengeQuestionServerFn);
  const submitFn = useServerFn(submitChallengeAnswerServerFn);
  const resultsFn = useServerFn(getChallengeResultsServerFn);

  const [phase, setPhase] = useState<Phase>("loading");
  const [state, setState] = useState<ChallengeState>("off");
  const [question, setQuestion] = useState<ChallengeQuestion | null>(null);
  const [deadline, setDeadline] = useState(0);
  const [limitMs, setLimitMs] = useState(30000);
  const [busy, setBusyState] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<ChallengeResults | null>(null);
  const [skipped, setSkipped] = useState(false);
  const [intro, setIntro] = useState({ total: 0, seconds: 30 });
  const autoSubmitted = useRef<string | null>(null);
  // Same value as `busy`, readable at once by the countdown and the focus listeners.
  const busyRef = useRef(false);
  const setBusy = (value: boolean) => {
    busyRef.current = value;
    setBusyState(value);
  };

  const loadResults = useCallback(async () => {
    try {
      setResults(await resultsFn({ data: { courseId } }));
      setPhase("results");
      window.scrollTo({ top: 0 });
    } catch (e: any) {
      setError(e?.message || "Could not load the results.");
      setPhase("unavailable");
    }
  }, [courseId, resultsFn]);

  const loadNext = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await nextFn({ data: { courseId } });
      if (res.forfeited) setSkipped(true);
      if (res.done) {
        await loadResults();
        return;
      }
      setQuestion(res.question);
      setDeadline(Date.now() + res.question.remainingMs);
      setPhase("playing");
    } catch (e: any) {
      setError(e?.message || "Could not load the next question.");
      // Before the first question there is nothing to show the error on, so use the error screen.
      setPhase((p) => (p === "playing" ? p : "unavailable"));
    } finally {
      setBusy(false);
    }
  }, [courseId, nextFn, loadResults]);

  const open = useCallback(async () => {
    setPhase("loading");
    setError(null);
    try {
      const s = await statusFn({ data: { courseId } });
      setState(s.state);
      setLimitMs(s.secondsPerQuestion * 1000);
      setIntro({ total: s.total, seconds: s.secondsPerQuestion });
      if (s.state === "active") await loadNext();
      else if (s.state === "finished") await loadResults();
      else if (s.state === "none") setPhase("intro");
      else setPhase("unavailable");
    } catch (e: any) {
      setError(e?.message || "Could not open the challenge.");
      setPhase("unavailable");
    }
  }, [courseId, statusFn, loadNext, loadResults]);

  // Depends on the user's id, not the user object: signing in again in the background (which happens when a tab
  // comes back) makes a new object, and reopening the challenge then would cost the student a question.
  useEffect(() => {
    if (authLoading) return;
    if (!userId) {
      navigate({ to: "/login" });
      return;
    }
    void open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, userId, courseId]);

  const submit = useCallback(
    async (optionIds: string[]) => {
      if (!question || busyRef.current) return;
      setBusy(true);
      setError(null);
      setSkipped(false);
      try {
        const res = await submitFn({ data: { courseId, questionId: question.id, optionIds } });
        if (res.finished) {
          await loadResults();
          setBusy(false);
        } else await loadNext();
      } catch (e: any) {
        const message = String(e?.message || "");
        // The answer had already reached the server (its reply was lost on the way): just carry on.
        if (/already answered|not the one that is open|not in an active challenge/i.test(message)) {
          setBusy(false);
          await open();
          return;
        }
        setError("Your answer was not saved. Check your connection and try again.");
        setBusy(false);
      }
    },
    [question, submitFn, courseId, loadResults, loadNext, open],
  );

  // When the countdown reaches zero the question is sent as unanswered (the server enforces the real time).
  const expire = useCallback(() => {
    if (!question || busyRef.current || autoSubmitted.current === question.id) return;
    autoSubmitted.current = question.id;
    void submit([]);
  }, [question, submit]);

  // Leaving the page (another tab or window) and coming back: the server skips the question that was open and
  // marks it wrong, and serves the next one. Asking for the next question is all the page has to do.
  useEffect(() => {
    if (phase !== "playing") return;
    let leftAt = 0;
    const left = () => { if (!leftAt) leftAt = Date.now(); };
    const back = () => {
      const away = leftAt ? Date.now() - leftAt : 0;
      leftAt = 0;
      if (away > 3000 && !busyRef.current) void loadNext();
    };
    const onVisibility = () => (document.hidden ? left() : back());
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", left);
    window.addEventListener("focus", back);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", left);
      window.removeEventListener("focus", back);
    };
  }, [phase, loadNext]);

  const backLink = (
    <Link to="/courses/$courseId" params={{ courseId }} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
      <ArrowLeft size={14} /> Back to the course
    </Link>
  );

  let content: React.ReactNode = null;
  if (phase === "loading") {
    content = (
      <div className="grid place-items-center py-24" role="status" aria-label="Loading">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  } else if (phase === "intro") {
    content = (
      <ChallengeIntro
        courseId={courseId}
        total={intro.total}
        secondsPerQuestion={intro.seconds}
        onJoined={() => { setState("active"); setPhase("loading"); void loadNext(); }}
        onDeclined={() => navigate({ to: "/courses/$courseId", params: { courseId } })}
      />
    );
  } else if (phase === "unavailable") {
    content = (
      <div className="space-y-4 rounded-2xl border border-border bg-card p-8 text-center">
        <Lock className="mx-auto text-muted-foreground" />
        <p className="font-semibold">
          {error ||
            (state === "declined"
              ? "You chose to ignore this challenge, so it is no longer available to you."
              : state === "preview"
                ? "Admins can't play, so the ranking stays fair. Open the dashboard on the course page to follow the results."
                : "There is no open challenge for this course.")}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4">
          {error && (
            <button onClick={() => void open()} className="min-h-11 rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground hover:bg-primary/90">Try again</button>
          )}
          {backLink}
        </div>
      </div>
    );
  } else if (phase === "playing" && question) {
    content = (
      <ChallengePlay
        question={question}
        deadline={deadline}
        limitMs={limitMs}
        busy={busy}
        error={error}
        skipped={skipped}
        onSubmit={(ids) => void submit(ids)}
        onExpire={expire}
        onContinue={() => void open()}
      />
    );
  } else if (phase === "results" && results) {
    content = (
      <>
        <ChallengeResultsView results={results} />
        <div className="mt-10 text-center">{backLink}</div>
      </>
    );
  }

  // The course's menu stays beside everything but an open question, where leaving costs that question.
  if (phase !== "playing") {
    const offered = state === "none" || state === "active" || state === "finished";
    return (
      <RoomShell
        place="challenge"
        course={course ? { id: courseId, title: capitalizeFirst(course.title) } : undefined}
        challenge={offered ? "page" : undefined}
      >
        <div className="sr-shared">{content}</div>
      </RoomShell>
    );
  }
  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* While playing, the wrapper makes the pinned header scroll away, leaving the top edge to the countdown. */}
      <div><SiteHeader /></div>
      <main className="mx-auto max-w-3xl px-4 pt-6 sm:pt-10">{content}</main>
    </div>
  );
}
