/** Challenge mode: shared types, scoring and rules (safe to import in the browser). */

export const CHALLENGE_MAX_POINTS = 1000;
export const CHALLENGE_MIN_CORRECT_POINTS = 500;
/** A little slack for network delay before an unanswered question counts as timed out. */
export const CHALLENGE_GRACE_MS = 2500;
/**
 * Coming back to a question that was already on screen longer than this means the student left it (closed or
 * reloaded the page, or switched away). That question is skipped and marked wrong. The short allowance keeps
 * a double request or a quick refresh right after a question appears from costing anyone a question.
 */
export const CHALLENGE_LEAVE_GRACE_MS = 4000;

/**
 * Points for one question. A wrong or missing answer earns 0. A correct answer earns 500, plus up to 500
 * more the faster it was given (answered instantly = 1000, at the time limit = 500).
 */
export function challengePoints(correct: boolean, elapsedMs: number, limitMs: number): number {
  if (!correct) return 0;
  const used = Math.min(1, Math.max(0, elapsedMs / Math.max(limitMs, 1)));
  return Math.round(CHALLENGE_MIN_CORRECT_POINTS + (CHALLENGE_MAX_POINTS - CHALLENGE_MIN_CORRECT_POINTS) * (1 - used));
}

/** "preview" is what an admin sees: the challenge is on, but admins don't play. */
export type ChallengeState = "off" | "none" | "declined" | "active" | "finished" | "preview";

export type ChallengeStatus = {
  state: ChallengeState;
  total: number;
  secondsPerQuestion: number;
  displayName: string | null;
  /** The subjects (question groups) the challenge draws from, so the course page can mark them. */
  subjectIds: string[];
};

/**
 * Challenge groups are kept out of normal practice until the student has finished or ignored the challenge.
 * Only a challenge that is waiting ("none") or in progress ("active") restricts anything.
 */
export function restrictedSubjectIds(status: ChallengeStatus | null | undefined): string[] {
  return status && (status.state === "none" || status.state === "active") ? status.subjectIds : [];
}

export type GateDecision =
  | { kind: "pass" } // nothing to do: the session runs normally
  | { kind: "all"; excluded: string[] } // "all questions": the challenge groups are left out (one-time notice)
  | { kind: "challenge" } // only challenge groups were chosen: go to the challenge instead
  | { kind: "mixed" }; // challenge groups mixed with others: not allowed

/** What to do when a student starts a session. `subjectsParam` is "all" or a comma-separated list of subject ids. */
export function decideGate(status: ChallengeStatus | null | undefined, subjectsParam: string): GateDecision {
  const restricted = new Set(restrictedSubjectIds(status));
  if (!restricted.size) return { kind: "pass" };
  if (subjectsParam === "all") return { kind: "all", excluded: [...restricted] };
  const chosen = subjectsParam.split(",").filter(Boolean);
  const inChallenge = chosen.filter((id) => restricted.has(id));
  if (!inChallenge.length) return { kind: "pass" };
  return inChallenge.length === chosen.length ? { kind: "challenge" } : { kind: "mixed" };
}
export type ChallengeQuestion = {
  id: string;
  stem: string;
  image_url: string | null;
  answer_mode: "single" | "multiple";
  options: { id: string; label: string; text: string }[];
  index: number;
  total: number;
  remainingMs: number;
};

export type LeaderboardRow = {
  rank: number;
  displayName: string;
  score: number;
  correct: number;
  total: number;
  timeMs: number;
  isMe: boolean;
};

export type ChallengeReviewItem = {
  id: string;
  stem: string;
  image_url: string | null;
  explanation: string | null;
  options: { id: string; label: string; text: string; is_correct: boolean }[];
  selectedOptionIds: string[];
  isCorrect: boolean;
  timedOut: boolean;
  points: number;
  elapsedMs: number;
};

export type ChallengeResults = {
  me: LeaderboardRow;
  /** Everyone who finished; the leaderboard itself holds the first 100. */
  players: number;
  leaderboard: LeaderboardRow[];
  review: ChallengeReviewItem[];
  maxScore: number;
};

/** Display names are public on the leaderboard, so keep them short and free of contact details. */
export function validateDisplayName(raw: string): { ok: true; name: string } | { ok: false; error: string } {
  const name = raw.replace(/\s+/g, " ").trim();
  if (name.length < 2 || name.length > 20) {
    return { ok: false, error: "Use 2 to 20 characters." };
  }
  if (!/^[\p{L}\p{N} _.\-]+$/u.test(name)) {
    return { ok: false, error: "Use only letters, numbers, spaces, dot, dash or underscore." };
  }
  if (/https?|www\.|@/i.test(name)) {
    return { ok: false, error: "Do not use links or emails in your name." };
  }
  return { ok: true, name };
}

export function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}m ${String(s % 60).padStart(2, "0")}s` : `${s}s`;
}
