import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Loader2, Timer, Zap } from "lucide-react";
import { ChemText } from "@/components/ChemText";
import { QuestionImage } from "@/components/quiz/QuestionImage";
import { challengePoints, type ChallengeQuestion } from "@/lib/challenge";

/** The countdown keeps its own state, so the question itself is not redrawn several times a second. */
function Countdown({ deadline, limitMs, onExpire }: { deadline: number; limitMs: number; onExpire: () => void }) {
  const [leftMs, setLeftMs] = useState(() => Math.max(0, deadline - Date.now()));
  const expire = useRef(onExpire);
  expire.current = onExpire;

  useEffect(() => {
    const tick = () => {
      const left = Math.max(0, deadline - Date.now());
      setLeftMs(left);
      if (left === 0) expire.current();
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [deadline]);

  const seconds = Math.ceil(leftMs / 1000);
  const share = Math.min(1, leftMs / Math.max(limitMs, 1));
  const urgent = seconds <= Math.min(10, Math.ceil(limitMs / 4000));
  const worth = leftMs > 0 ? challengePoints(true, limitMs - leftMs, limitMs) : 0;

  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Zap size={14} className="text-amber-500" />
          <span>Worth <b className="tabular-nums text-foreground">{worth}</b> points now</span>
        </p>
        <p role="timer" aria-label={`${seconds} seconds left`} className={`flex items-center gap-1.5 text-2xl font-bold tabular-nums leading-none ${urgent ? "text-destructive" : ""}`}>
          <Timer size={18} /> {seconds}s
        </p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-primary/15">
        <div className={`h-full rounded-full transition-[width] duration-200 ease-linear motion-reduce:transition-none ${urgent ? "bg-destructive" : "bg-primary"}`} style={{ width: `${share * 100}%` }} />
      </div>
      <p aria-live="polite" className="sr-only">{urgent && seconds > 0 ? "Time is almost up. Lock your answer." : ""}</p>
    </div>
  );
}

/** One challenge question: countdown, options and the lock button. */
export function ChallengePlay({
  question,
  deadline,
  limitMs,
  busy,
  error,
  skipped,
  onSubmit,
  onExpire,
  onContinue,
}: {
  question: ChallengeQuestion;
  deadline: number;
  limitMs: number;
  busy: boolean;
  error: string | null;
  skipped: boolean;
  onSubmit: (optionIds: string[]) => void;
  onExpire: () => void;
  /** Asks the server for the question that is open now, after something went wrong. */
  onContinue: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const multiple = question.answer_mode === "multiple";

  useEffect(() => {
    setSelected([]);
    window.scrollTo({ top: 0 });
  }, [question.id]);

  function toggle(id: string) {
    if (busy) return;
    setSelected((cur) => (!multiple ? [id] : cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  // Keyboard: 1, 2, 3… or the option's letter chooses it, Enter locks the answer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (busy || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest("input, textarea, [role=dialog]")) return;
      if (e.key === "Enter") {
        const option = target?.closest<HTMLElement>("[data-option]");
        // Enter on another button or link, or on an option that is not chosen yet, keeps its normal meaning.
        if (option ? !selected.includes(option.dataset.option!) : target?.closest("a, button")) return;
        if (!selected.length) return;
        e.preventDefault();
        onSubmit(selected);
        return;
      }
      const n = Number(e.key);
      const option = n >= 1 ? question.options[n - 1] : question.options.find((o) => o.label.toLowerCase() === e.key.toLowerCase());
      if (option) toggle(option.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="space-y-5">
      {skipped && (
        <div role="status" className="flex gap-2.5 rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
          <span>You left the page, so the question you were on was marked wrong. Stay here until the end.</span>
        </div>
      )}

      <div className="flex items-center gap-3 text-sm">
        <span className="shrink-0 font-semibold tabular-nums">Question {question.index} of {question.total}</span>
        <div role="progressbar" aria-label="Questions done" aria-valuemin={0} aria-valuemax={question.total} aria-valuenow={question.index - 1} className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-foreground/50" style={{ width: `${((question.index - 1) / question.total) * 100}%` }} />
        </div>
      </div>

      <div className="sticky top-0 z-20 -mx-4 bg-background px-4 py-3">
        <Countdown key={question.id} deadline={deadline} limitMs={limitMs} onExpire={onExpire} />
      </div>

      <div>
        <p className="whitespace-pre-wrap text-lg font-semibold leading-relaxed"><ChemText text={question.stem} /></p>
        {question.image_url && <div className="mt-4"><QuestionImage path={question.image_url} /></div>}
      </div>

      <div role={multiple ? "group" : "radiogroup"} aria-label="Answer options" className="space-y-2.5">
        {multiple && <p className="text-sm font-semibold text-muted-foreground">Select all that apply</p>}
        {question.options.map((o) => {
          const on = selected.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              role={multiple ? "checkbox" : "radio"}
              aria-checked={on}
              data-option={o.id}
              disabled={busy}
              onClick={() => toggle(o.id)}
              className={`flex w-full items-start gap-3 rounded-2xl border px-4 py-3.5 text-left text-base transition-colors disabled:cursor-default ${
                on ? "border-primary bg-primary/10 ring-1 ring-primary" : "border-border bg-card hover:border-primary/50 hover:bg-muted/50"
              } ${busy && !on ? "opacity-60" : ""}`}
            >
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-sm font-bold ${on ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
                {on ? <Check size={15} /> : o.label}
              </span>
              <span className="min-w-0 pt-0.5 leading-relaxed"><ChemText text={o.text} /></span>
            </button>
          );
        })}
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 border-t border-border bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        {error && (
          <div role="alert" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm">
            <span>{error}</span>
            <button type="button" onClick={onContinue} disabled={busy} className="rounded-lg border border-border bg-card px-3 py-1.5 font-semibold hover:bg-muted disabled:opacity-50">Continue</button>
          </div>
        )}
        <div className="flex items-center justify-between gap-4">
          <p className="hidden text-xs text-muted-foreground lg:block">Press 1 to {question.options.length} to choose, Enter to lock</p>
          <button
            type="button"
            onClick={() => onSubmit(selected)}
            disabled={busy || selected.length === 0}
            className="ml-auto inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-8 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 sm:w-auto"
          >
            {busy && <Loader2 size={15} className="animate-spin" />}
            {busy ? "Saving" : selected.length === 0 ? "Choose an answer" : "Lock answer"}
          </button>
        </div>
      </div>
    </div>
  );
}
