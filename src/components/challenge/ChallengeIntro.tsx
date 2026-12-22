import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Gauge, ListChecks, Loader2, MonitorCheck, Timer, Trophy, UserRound, Zap } from "lucide-react";
import { declineChallengeServerFn, joinChallengeServerFn } from "@/lib/challenge.functions";
import { formatDuration, validateDisplayName } from "@/lib/challenge";

const secondary = "min-h-11 rounded-xl border border-border px-5 py-2.5 text-sm font-semibold hover:bg-muted disabled:opacity-50";
const primary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50";

/**
 * The explanation shown before a student's one attempt at the challenge, with the choice to join (and pick a
 * leaderboard name) or ignore it for good.
 */
export function ChallengeIntro({
  courseId,
  total,
  secondsPerQuestion,
  onJoined,
  onDeclined,
}: {
  courseId: string;
  total: number;
  secondsPerQuestion: number;
  onJoined: () => void;
  onDeclined: () => void;
}) {
  const declineFn = useServerFn(declineChallengeServerFn);
  const joinFn = useServerFn(joinChallengeServerFn);
  const [step, setStep] = useState<"intro" | "name" | "confirm">("intro");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const go = (next: typeof step) => {
    setError(null);
    setStep(next);
  };

  async function ignore() {
    setBusy(true);
    setError(null);
    try {
      await declineFn({ data: { courseId } });
      onDeclined();
    } catch (e: any) {
      setError(e?.message || "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  async function start() {
    const checked = validateDisplayName(name);
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await joinFn({ data: { courseId, displayName: checked.name } });
      onJoined();
    } catch (e: any) {
      setError(e?.message || "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  const facts = [
    { icon: ListChecks, value: String(total), label: total === 1 ? "question" : "questions" },
    { icon: Timer, value: `${secondsPerQuestion}s`, label: "for each one" },
    { icon: Gauge, value: formatDuration(total * secondsPerQuestion * 1000), label: "at most" },
  ];
  const rules = [
    { icon: Zap, title: "Be right, then be fast", text: "A correct answer earns 500 points, plus up to 500 more for speed. Wrong or missed answers earn 0." },
    { icon: MonitorCheck, title: "Stay on this page", text: "If you leave or switch tabs, the question you were on is marked wrong. You can't go back to a question." },
    { icon: UserRound, title: "Play under a nickname", text: "You choose the name shown on the leaderboard. Your real name is never shown." },
    { icon: Trophy, title: "See everything at the end", text: "Your rank, the right answers and the explanations open when you finish." },
  ];

  const errorLine = error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>;

  return (
    <div className="mx-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-border bg-card shadow-[var(--shadow-card)]">
      {step === "intro" && (
        <>
          <div className="px-6 pt-7 sm:px-8">
            <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <Trophy size={16} className="text-amber-500" /> Course challenge
            </div>
            <h1 className="mt-2 text-3xl font-semibold leading-tight" style={{ fontFamily: "var(--font-heading)" }}>
              One attempt. Make it count.
            </h1>
          </div>

          <dl className="mx-6 mt-6 grid grid-cols-3 divide-x divide-border rounded-2xl border border-border sm:mx-8">
            {facts.map(({ icon: Icon, value, label }) => (
              <div key={label} className="flex flex-col-reverse px-3 py-4 text-center">
                <dt className="mt-0.5 flex items-center justify-center gap-1 text-xs text-muted-foreground"><Icon size={12} className="hidden sm:block" /> {label}</dt>
                <dd className="whitespace-nowrap text-lg font-bold tabular-nums sm:text-2xl">{value}</dd>
              </div>
            ))}
          </dl>

          <ul className="grid gap-5 px-6 py-6 sm:grid-cols-2 sm:px-8">
            {rules.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3">
                <Icon size={18} className="mt-0.5 shrink-0 text-primary" />
                <div>
                  <p className="text-sm font-bold">{title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="border-t border-border bg-muted/40 px-6 py-5 sm:px-8">
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button onClick={() => go("confirm")} className={secondary}>Ignore challenge</button>
              <button onClick={() => go("name")} className={primary}>Join the challenge</button>
            </div>
          </div>
        </>
      )}

      {step === "name" && (
        <form
          className="space-y-4 p-6 sm:p-8"
          onSubmit={(e) => {
            e.preventDefault();
            if (!busy) void start();
          }}
        >
          <h1 className="text-2xl font-semibold" style={{ fontFamily: "var(--font-heading)" }}>Choose your leaderboard name</h1>
          <div>
            <label htmlFor="challenge-name" className="text-sm font-semibold">Nickname</label>
            <input
              id="challenge-name"
              autoFocus
              autoComplete="off"
              dir="auto"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={20}
              placeholder="Dr. Fox"
              aria-describedby="challenge-name-hint"
              className="mt-1.5 w-full rounded-xl border border-border bg-background px-4 py-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            <p id="challenge-name-hint" className="mt-1.5 text-xs text-muted-foreground">2 to 20 characters. Everyone in the challenge can see it.</p>
          </div>
          {errorLine}
          <p className="rounded-xl bg-muted/60 p-3 text-sm">The first question's timer begins as soon as you press Start.</p>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => go("intro")} disabled={busy} className={secondary}>Back</button>
            <button type="submit" disabled={busy} className={primary}>
              {busy && <Loader2 size={14} className="animate-spin" />} Start
            </button>
          </div>
        </form>
      )}

      {step === "confirm" && (
        <div className="space-y-4 p-6 sm:p-8">
          <h1 className="text-2xl font-semibold" style={{ fontFamily: "var(--font-heading)" }}>Ignore this challenge?</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Its questions become normal practice questions for you, and you will not be able to join this challenge later.
          </p>
          {errorLine}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button onClick={() => go("intro")} disabled={busy} className={secondary}>Go back</button>
            <button
              onClick={() => void ignore()}
              disabled={busy}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-destructive px-6 py-2.5 text-sm font-bold text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
            >
              {busy && <Loader2 size={14} className="animate-spin" />} Ignore challenge
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
