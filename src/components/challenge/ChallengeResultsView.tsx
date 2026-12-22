import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Clock, Trophy, X } from "lucide-react";
import { ChemText } from "@/components/ChemText";
import { QuestionImage } from "@/components/quiz/QuestionImage";
import { rehypeChem } from "@/lib/rehype-chem";
import { formatDuration, type ChallengeResults, type ChallengeReviewItem, type LeaderboardRow } from "@/lib/challenge";

const heading = { fontFamily: "var(--font-heading)" };
const BOARD_ROWS = 10;

type Outcome = "correct" | "wrong" | "missed";
const outcomeOf = (r: ChallengeReviewItem): Outcome => (r.isCorrect ? "correct" : r.timedOut ? "missed" : "wrong");
const OUTCOME = {
  correct: { label: "Correct", icon: Check, chip: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" },
  wrong: { label: "Wrong", icon: X, chip: "bg-destructive/10 text-destructive" },
  missed: { label: "Missed", icon: Clock, chip: "bg-muted text-muted-foreground" },
} as const;

const MEDAL: Record<number, string> = {
  1: "bg-amber-400 text-amber-950",
  2: "bg-slate-300 text-slate-900",
  3: "bg-orange-300 text-orange-950",
};

export function RankBadge({ rank }: { rank: number }) {
  return (
    <span className={`inline-grid h-7 min-w-7 place-items-center rounded-full px-1.5 text-xs font-bold tabular-nums ${MEDAL[rank] ?? "text-muted-foreground"}`}>{rank}</span>
  );
}

function BoardRow({ row }: { row: LeaderboardRow }) {
  return (
    <tr className={row.isMe ? "bg-primary/10 font-semibold" : ""}>
      <td className="w-14 py-2.5 pl-3"><RankBadge rank={row.rank} /></td>
      <td className="max-w-0 py-2.5 pr-2">
        <div className="flex items-center gap-2">
          <bdi className="truncate">{row.displayName}</bdi>
          {row.isMe && <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground">You</span>}
        </div>
      </td>
      <td className="w-20 py-2.5 pr-4 text-right tabular-nums">{row.score.toLocaleString("en-US")}</td>
      <td className="hidden w-24 py-2.5 pr-4 text-right tabular-nums text-muted-foreground sm:table-cell">{row.correct}/{row.total}</td>
      <td className="hidden w-24 py-2.5 pr-4 text-right tabular-nums text-muted-foreground sm:table-cell">{formatDuration(row.timeMs)}</td>
    </tr>
  );
}

function ReviewCard({ item, number }: { item: ChallengeReviewItem; number: number }) {
  const o = OUTCOME[outcomeOf(item)];
  const Icon = o.icon;
  return (
    <article id={`challenge-q-${number}`} className="scroll-mt-24 space-y-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <h3 className="font-semibold text-muted-foreground">Question {number}</h3>
        <div className="flex items-center gap-3 text-muted-foreground">
          <span className="tabular-nums">{item.points} pts</span>
          {!item.timedOut && <span className="tabular-nums">{(item.elapsedMs / 1000).toFixed(1)}s</span>}
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${o.chip}`}><Icon size={13} /> {o.label}</span>
        </div>
      </div>
      <p className="whitespace-pre-wrap font-semibold leading-relaxed"><ChemText text={item.stem} /></p>
      {item.image_url && <QuestionImage path={item.image_url} />}
      <ul className="space-y-2">
        {item.options.map((opt) => {
          const mine = item.selectedOptionIds.includes(opt.id);
          return (
            <li
              key={opt.id}
              className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 text-sm ${
                opt.is_correct ? "border-emerald-500/60 bg-emerald-500/10" : mine ? "border-destructive/60 bg-destructive/10" : "border-border"
              }`}
            >
              <b className="shrink-0">{opt.label}.</b>
              <span className="min-w-0 flex-1"><ChemText text={opt.text} /></span>
              {(opt.is_correct || mine) && (
                <span className="flex shrink-0 items-center gap-1 text-xs font-bold">
                  {opt.is_correct ? <Check size={13} /> : <X size={13} />}
                  {mine ? "Your answer" : "Right answer"}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {item.explanation && (
        <div className="overflow-x-auto rounded-xl bg-muted/50 p-4 text-sm leading-relaxed [&_h2]:text-base [&_h2]:font-bold [&_h3]:font-bold [&_li]:ml-4 [&_ol]:list-decimal [&_p]:my-1.5 [&_table]:my-2 [&_table]:w-full [&_table]:text-xs [&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_ul]:list-disc">
          <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeChem]}>{item.explanation}</ReactMarkdown>
        </div>
      )}
    </article>
  );
}

/** What a student sees after finishing: their rank, the leaderboard and a review of every question. */
export function ChallengeResultsView({ results }: { results: ChallengeResults }) {
  const { me, players, leaderboard, review, maxScore } = results;
  const [showAll, setShowAll] = useState(false);
  const [filter, setFilter] = useState<"all" | Outcome>("all");

  const rows = showAll ? leaderboard : leaderboard.slice(0, BOARD_ROWS);
  const numbered = review.map((item, i) => ({ item, number: i + 1, outcome: outcomeOf(item) }));
  const count = (o: Outcome) => numbered.filter((r) => r.outcome === o).length;
  const beaten = players > 1 ? Math.round(((players - me.rank) / (players - 1)) * 100) : null;
  const accuracy = me.total ? Math.round((me.correct / me.total) * 100) : 0;

  const stats = [
    { label: "Score", value: me.score.toLocaleString("en-US"), note: `of ${maxScore.toLocaleString("en-US")}` },
    { label: "Correct", value: `${me.correct}/${me.total}`, note: `${accuracy}% accuracy` },
    { label: "Total time", value: formatDuration(me.timeMs), note: `${(me.timeMs / Math.max(me.total, 1) / 1000).toFixed(1)}s per question` },
  ];
  const filters = [
    { id: "all", label: "All", n: review.length },
    { id: "correct", label: "Correct", n: count("correct") },
    { id: "wrong", label: "Wrong", n: count("wrong") },
    { id: "missed", label: "Missed", n: count("missed") },
  ] as const;

  function jump(number: number) {
    setFilter("all");
    // After the full list is back on screen.
    window.setTimeout(() => document.getElementById(`challenge-q-${number}`)?.scrollIntoView({ block: "start" }), 0);
  }

  return (
    <div className="space-y-10">
      <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between gap-4 p-6 sm:p-8">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">Challenge finished, <bdi className="font-semibold text-foreground">{me.displayName}</bdi></p>
            <h1 className="mt-1 text-3xl font-semibold leading-tight sm:text-4xl" style={heading}>
              You ranked #{me.rank} <span className="text-muted-foreground">of {players}</span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {beaten === null ? "You are the first to finish." : me.rank === 1 ? "Nobody is ahead of you." : `You did better than ${beaten}% of the other players.`}
              {" "}Your rank can change as more students finish.
            </p>
          </div>
          <Trophy size={44} strokeWidth={1.5} className="hidden shrink-0 text-amber-500 sm:block" />
        </div>
        <dl className="grid grid-cols-3 divide-x divide-border border-t border-border">
          {stats.map((s) => (
            <div key={s.label} className="px-3 py-4 sm:px-6">
              <dt className="text-xs font-medium text-muted-foreground">{s.label}</dt>
              <dd className="mt-0.5 text-lg font-bold tabular-nums sm:text-2xl">{s.value}</dd>
              <dd className="text-xs tabular-nums text-muted-foreground">{s.note}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold" style={heading}>Leaderboard</h2>
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-xs text-muted-foreground">
              <tr>
                <th className="py-2.5 pl-4 text-left font-medium">Rank</th>
                <th className="py-2.5 text-left font-medium">Player</th>
                <th className="py-2.5 pr-4 text-right font-medium">Score</th>
                <th className="hidden py-2.5 pr-4 text-right font-medium sm:table-cell">Correct</th>
                <th className="hidden py-2.5 pr-4 text-right font-medium sm:table-cell">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((r) => <BoardRow key={r.rank} row={r} />)}
              {!rows.some((r) => r.isMe) && (
                <>
                  <tr aria-hidden><td colSpan={5} className="py-1 text-center text-muted-foreground">…</td></tr>
                  <BoardRow row={me} />
                </>
              )}
            </tbody>
          </table>
          {leaderboard.length > BOARD_ROWS && (
            <button onClick={() => setShowAll((v) => !v)} className="w-full border-t border-border py-3 text-sm font-semibold text-primary hover:bg-muted">
              {showAll ? "Show the top 10" : `Show the top ${leaderboard.length}`}
            </button>
          )}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Ranked by points, then correct answers, then total time.</p>
      </section>

      <section>
        <h2 className="text-xl font-semibold" style={heading}>Review your answers</h2>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {numbered.map(({ number, outcome }) => {
            const o = OUTCOME[outcome];
            const Icon = o.icon;
            return (
              <button key={number} onClick={() => jump(number)} aria-label={`Question ${number}: ${o.label}`} title={o.label} className={`flex h-9 min-w-9 items-center justify-center gap-0.5 rounded-lg px-1.5 text-xs font-bold tabular-nums hover:ring-2 hover:ring-primary/40 ${o.chip}`}>
                {number}<Icon size={11} />
              </button>
            );
          })}
        </div>
        <div className="mb-4 mt-5 flex flex-wrap gap-2">
          {filters.map((f) => (
            <button
              key={f.id}
              aria-pressed={filter === f.id}
              disabled={f.n === 0}
              onClick={() => setFilter(f.id)}
              className={`min-h-10 rounded-full border px-4 text-sm font-semibold tabular-nums disabled:opacity-40 ${filter === f.id ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted"}`}
            >
              {f.label} {f.n}
            </button>
          ))}
        </div>
        <div className="space-y-4">
          {numbered.filter((r) => filter === "all" || r.outcome === filter).map((r) => <ReviewCard key={r.item.id} item={r.item} number={r.number} />)}
        </div>
      </section>
    </div>
  );
}
