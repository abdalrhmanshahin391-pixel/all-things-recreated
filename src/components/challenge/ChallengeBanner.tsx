import { Link } from "@tanstack/react-router";
import { BarChart3, Trophy } from "lucide-react";
import type { ChallengeStatus } from "@/lib/challenge";
import { challengeIsVisible } from "@/components/challenge/useChallengeStatus";

/** Small tag shown next to a question group that is part of the course challenge. */
export function ChallengeTag() {
  return (
    <span
      title="This group is part of the challenge"
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300"
    >
      <Trophy size={10} /> Challenge
    </span>
  );
}

/**
 * The challenge card shown at the top of the course's question groups once the challenge is on.
 * Students get the button that fits where they are (join / resume / results). Admins get the dashboard.
 */
export function ChallengeBanner({
  courseId,
  status,
  onShowDashboard,
}: {
  courseId: string;
  status: ChallengeStatus | null;
  /** Admins only: opens the participants dashboard. */
  onShowDashboard?: () => void;
}) {
  if (!challengeIsVisible(status)) return null;

  const size = `${status.total} ${status.total === 1 ? "question" : "questions"}, ${status.secondsPerQuestion} seconds each`;
  const copy = {
    none: { title: "Take the course challenge", text: `${size}. One attempt, ranked against your classmates.`, cta: "View challenge" },
    active: { title: "Your challenge is in progress", text: "The question you left is marked wrong. Continue with the next one.", cta: "Resume" },
    finished: { title: "Challenge finished", text: "See your rank, the leaderboard and the right answers.", cta: "See results" },
    preview: { title: "The challenge is on", text: `${size}. Students can join it from here.`, cta: "" },
  }[status.state as "none" | "active" | "finished" | "preview"];

  const button =
    "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground hover:bg-primary/90 sm:w-auto";

  return (
    <section aria-label="Course challenge" className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5">
      <Trophy size={28} strokeWidth={1.75} className="shrink-0 text-amber-500" />
      <div className="min-w-0 flex-1 basis-52">
        <h2 className="text-lg font-semibold leading-tight" style={{ fontFamily: "var(--font-heading)" }}>{copy.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{copy.text}</p>
      </div>
      {status.state === "preview" ? (
        onShowDashboard && (
          <button type="button" onClick={onShowDashboard} className={button}>
            <BarChart3 size={15} /> Open dashboard
          </button>
        )
      ) : (
        <Link to="/courses/$courseId/challenge" params={{ courseId }} className={button}>
          {copy.cta}
        </Link>
      )}
    </section>
  );
}
