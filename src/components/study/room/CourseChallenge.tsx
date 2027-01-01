import { lazy, Suspense } from "react";
import { Link } from "@tanstack/react-router";
import { Trophy } from "lucide-react";
import { challengeIsVisible } from "@/components/challenge/useChallengeStatus";
import { CHALLENGE as c } from "@/components/study/room/menu-copy";
import { RoomBlank } from "@/components/study/room/RoomWait";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { ChallengeStatus } from "@/lib/challenge";

// Only an admin ever needs it, so a student's browser never fetches it.
const ChallengeDashboard = lazy(() =>
  import("@/components/challenge/ChallengeDashboard").then((m) => ({
    default: m.ChallengeDashboard,
  })),
);

/** The course's challenge, on its page: a student's way in, or an admin's to the dashboard. */
export function ChallengeCard({
  courseId,
  status,
  onDashboard,
}: {
  courseId: string;
  status: ChallengeStatus | null;
  /** Admins only. */
  onDashboard?: () => void;
}) {
  const seen = challengeIsVisible(status) ? status : null;
  if (!seen && !onDashboard) return null;
  const words = onDashboard
    ? seen
      ? c.on(seen.total, seen.secondsPerQuestion)
      : c.off
    : seen!.state === "active"
      ? c.active
      : seen!.state === "finished"
        ? c.finished
        : c.none(seen!.total, seen!.secondsPerQuestion);
  return (
    <section className="sr-trophy" aria-labelledby="sr-challenge-title">
      <Trophy size={26} aria-hidden="true" />
      <div>
        <h2 id="sr-challenge-title">{words.title}</h2>
        <p>{words.text}</p>
      </div>
      {onDashboard ? (
        <button
          type="button"
          className={`sr-btn${seen ? "" : " sr-btn-quiet"}`}
          onClick={onDashboard}
        >
          {words.button}
        </button>
      ) : (
        <Link to="/courses/$courseId/challenge" params={{ courseId }} className="sr-btn">
          {words.button}
        </Link>
      )}
    </section>
  );
}

/** An admin's dashboard of the challenge: results, players, questions and settings. */
export function ChallengeDialog({
  courseId,
  open,
  onOpenChange,
  onSaved,
}: {
  courseId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="block h-[100dvh] [--font-heading:Inter,Tajawal,sans-serif] max-w-5xl overflow-y-auto p-0 sm:h-[88vh]"
      >
        <DialogTitle className="sr-only">{c.dashboard}</DialogTitle>
        <Suspense fallback={<RoomBlank />}>
          <ChallengeDashboard courseId={courseId} onSaved={onSaved} />
        </Suspense>
      </DialogContent>
    </Dialog>
  );
}
