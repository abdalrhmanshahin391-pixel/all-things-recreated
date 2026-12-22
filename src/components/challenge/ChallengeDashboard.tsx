import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Lock, RefreshCw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChemText } from "@/components/ChemText";
import { RankBadge } from "@/components/challenge/ChallengeResultsView";
import {
  adminChallengeQuestionStatsServerFn,
  adminGetChallengeServerFn,
  adminRemoveChallengeParticipantServerFn,
  adminResetChallengeServerFn,
  adminSaveChallengeServerFn,
  type ChallengeAdminData,
  type ChallengeQuestionStat,
} from "@/lib/challenge.functions";
import { CHALLENGE_MAX_POINTS, formatDuration } from "@/lib/challenge";

const heading = { fontFamily: "var(--font-heading)" };
const panel = "rounded-2xl border border-border bg-card";
const field = "mt-1.5 w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm tabular-nums outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

type Player = ChallengeAdminData["participants"][number];
type Settings = { enabled: boolean; subjectIds: string[]; count: number; seconds: number };

const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const scoreShare = (p: Player) => percent(p.score, p.total * CHALLENGE_MAX_POINTS);
const settingsOf = (d: ChallengeAdminData): Settings => ({
  enabled: d.enabled,
  subjectIds: d.subjectIds,
  count: d.requestedCount,
  seconds: d.secondsPerQuestion,
});

function Empty({ children }: { children: ReactNode }) {
  return <p className="px-4 py-10 text-center text-sm text-muted-foreground">{children}</p>;
}

function Overview({ data, finished }: { data: ChallengeAdminData; finished: Player[] }) {
  const joined = data.stats.finished + data.stats.active;
  const sum = (pick: (p: Player) => number) => finished.reduce((n, p) => n + pick(p), 0);
  const none = finished.length === 0;
  const answered = sum((p) => p.total);
  const tiles = [
    { label: "Players joined", value: String(joined), note: `${data.stats.declined} chose to ignore it` },
    { label: "Finished", value: joined ? `${percent(data.stats.finished, joined)}%` : "–", note: `${data.stats.finished} finished, ${data.stats.active} still playing` },
    { label: "Average score", value: none ? "–" : Math.round(sum((p) => p.score) / finished.length).toLocaleString("en-US"), note: none ? "No results yet" : `${percent(sum((p) => p.score), answered * CHALLENGE_MAX_POINTS)}% of the maximum` },
    { label: "Correct answers", value: none ? "–" : `${percent(sum((p) => p.correct), answered)}%`, note: "Across everyone who finished" },
    { label: "Average time", value: none ? "–" : formatDuration(sum((p) => p.timeMs) / finished.length), note: none ? "No results yet" : `${(sum((p) => p.timeMs) / Math.max(answered, 1) / 1000).toFixed(1)}s per question` },
  ];

  const buckets = Array.from({ length: 10 }, (_, i) => ({ from: i * 10, n: 0 }));
  finished.forEach((p) => { buckets[Math.min(9, Math.floor(scoreShare(p) / 10))].n += 1; });
  const tallest = Math.max(1, ...buckets.map((b) => b.n));

  return (
    <div className="space-y-5">
      <dl className={`${panel} grid grid-cols-2 gap-x-6 gap-y-5 p-5 md:grid-cols-5`}>
        {tiles.map((t) => (
          <div key={t.label}>
            <dt className="text-sm text-muted-foreground">{t.label}</dt>
            <dd className="mt-1 text-2xl font-semibold">{t.value}</dd>
            <dd className="mt-0.5 text-xs text-muted-foreground">{t.note}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
        <section className={`${panel} p-5`}>
          <h3 className="font-semibold">Score distribution</h3>
          <p className="text-xs text-muted-foreground">Number of students by share of the maximum score</p>
          {none ? (
            <Empty>The chart appears once a student finishes.</Empty>
          ) : (
            <div className="mt-5" role="img" aria-label={buckets.filter((b) => b.n).map((b) => `${b.from} to ${b.from + 10}%: ${b.n}`).join(", ")}>
              <div className="flex h-48 items-end border-b border-border">
                {buckets.map((b) => (
                  <div key={b.from} title={`${b.from}–${b.from + 10}%: ${b.n} ${b.n === 1 ? "student" : "students"}`} className="flex h-full flex-1 flex-col items-center justify-end">
                    {b.n > 0 && (
                      <>
                        <span className="mb-1 text-xs font-semibold tabular-nums">{b.n}</span>
                        <div className="w-full max-w-6 rounded-t bg-primary" style={{ height: `${(b.n / tallest) * 82}%` }} />
                      </>
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-1.5 grid grid-cols-3 text-xs tabular-nums text-muted-foreground"><span>0%</span><span className="text-center">50%</span><span className="text-right">100%</span></div>
            </div>
          )}
        </section>

        <section className={`${panel} p-5`}>
          <h3 className="font-semibold">Top players</h3>
          {none ? (
            <Empty>No results yet.</Empty>
          ) : (
            <ol className="mt-3 divide-y divide-border">
              {finished.slice(0, 5).map((p, i) => (
                <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <RankBadge rank={i + 1} />
                  <span className="min-w-0 flex-1 truncate font-medium"><bdi>{p.displayName}</bdi></span>
                  <span className="tabular-nums text-muted-foreground">{p.correct}/{p.total}</span>
                  <span className="w-16 text-right font-semibold tabular-nums">{p.score.toLocaleString("en-US")}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}

function Players({ players, onRemove }: { players: Player[]; onRemove: (p: Player) => void }) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(50);
  const ranked = players.map((p, i) => ({ ...p, rank: p.status === "finished" ? i + 1 : null }));
  const found = ranked.filter((p) => p.displayName.toLowerCase().includes(query.trim().toLowerCase()));

  if (!players.length) return <div className={panel}><Empty>Nobody has joined yet.</Empty></div>;
  return (
    <div className="space-y-3">
      <label className="relative block sm:max-w-xs">
        <span className="sr-only">Find a player</span>
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input value={query} onChange={(e) => { setQuery(e.target.value); setLimit(50); }} placeholder="Find a player" className={`${field} mt-0 pl-9`} />
      </label>
      <div className={`${panel} overflow-hidden`}>
        <table className="w-full text-sm">
          <thead className="border-b border-border text-xs text-muted-foreground">
            <tr>
              <th className="w-14 py-2.5 pl-4 text-left font-medium">Rank</th>
              <th className="py-2.5 text-left font-medium">Player</th>
              <th className="hidden w-28 py-2.5 pr-4 text-right font-medium sm:table-cell">Correct</th>
              <th className="hidden w-28 py-2.5 pr-4 text-right font-medium sm:table-cell">Time</th>
              <th className="w-20 py-2.5 pr-2 text-right font-medium">Score</th>
              <th className="w-12"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {found.slice(0, limit).map((p) => (
              <tr key={p.id} className="hover:bg-muted/40">
                <td className="py-2 pl-3">{p.rank ? <RankBadge rank={p.rank} /> : <span className="pl-2 text-muted-foreground">–</span>}</td>
                <td className="max-w-0 py-2 pr-2">
                  <div className="flex items-center gap-2">
                    <bdi className="truncate font-medium">{p.displayName}</bdi>
                    {!p.rank && <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">Playing</span>}
                  </div>
                </td>
                <td className="hidden py-2 pr-4 text-right tabular-nums text-muted-foreground sm:table-cell">{p.correct}/{p.total}</td>
                <td className="hidden py-2 pr-4 text-right tabular-nums text-muted-foreground sm:table-cell">{formatDuration(p.timeMs)}</td>
                <td className="py-2 pr-2 text-right font-semibold tabular-nums">{p.score.toLocaleString("en-US")}</td>
                <td className="py-1 pr-2 text-right">
                  <button onClick={() => onRemove(p)} aria-label={`Remove ${p.displayName}`} title="Remove player" className="inline-grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive">
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!found.length && <Empty>No player has that name.</Empty>}
        {found.length > limit && (
          <button onClick={() => setLimit((n) => n + 100)} className="w-full border-t border-border py-3 text-sm font-semibold text-primary hover:bg-muted">Show more ({found.length - limit} left)</button>
        )}
      </div>
    </div>
  );
}

function Questions({ stats, error, onRetry }: { stats: ChallengeQuestionStat[] | null; error: string | null; onRetry: () => void }) {
  const [limit, setLimit] = useState(20);
  if (error) {
    return (
      <div className={`${panel} p-8 text-center text-sm`}>
        <p>{error}</p>
        <button onClick={onRetry} className="mt-3 rounded-xl border border-border px-4 py-2 font-semibold hover:bg-muted">Try again</button>
      </div>
    );
  }
  if (!stats) return <div className="grid place-items-center py-16" role="status" aria-label="Loading"><Loader2 className="animate-spin text-primary" /></div>;
  const played = stats.filter((q) => q.answered > 0);
  if (!played.length) return <div className={panel}><Empty>Question results appear once students start answering.</Empty></div>;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Hardest first. A question almost everyone gets wrong may have a mistake in its answer key.</p>
      <ul className={`${panel} divide-y divide-border`}>
        {played.slice(0, limit).map((q) => {
          const share = percent(q.correct, q.answered);
          return (
            <li key={q.id} className="grid gap-x-6 gap-y-2.5 p-4 sm:grid-cols-[1fr_13rem] sm:items-center">
              <div className="min-w-0">
                <p className="line-clamp-2 text-sm font-medium leading-relaxed"><ChemText text={q.stem} /></p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {q.topic && <><bdi>{q.topic}</bdi>, </>}{(q.avgMs / 1000).toFixed(1)}s average{q.missed > 0 && `, missed by ${q.missed}`}
                </p>
              </div>
              <div>
                <p className="flex justify-between text-sm"><b className="tabular-nums">{share}% correct</b><span className="tabular-nums text-muted-foreground">{q.correct} of {q.answered}</span></p>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-primary/15"><div className="h-full rounded-full bg-primary" style={{ width: `${share}%` }} /></div>
              </div>
            </li>
          );
        })}
      </ul>
      {played.length > limit && (
        <button onClick={() => setLimit((n) => n + 50)} className="w-full rounded-xl border border-border py-3 text-sm font-semibold text-primary hover:bg-muted">Show more ({played.length - limit} left)</button>
      )}
    </div>
  );
}

function SettingsForm({
  data,
  value,
  onChange,
  dirty,
  saving,
  onSave,
  onReset,
}: {
  data: ChallengeAdminData;
  value: Settings;
  onChange: (next: Settings) => void;
  dirty: boolean;
  saving: boolean;
  onSave: () => void;
  onReset: () => void;
}) {
  const pool = data.subjects.filter((s) => value.subjectIds.includes(s.id)).reduce((n, s) => n + s.count, 0);
  const used = value.count > 0 ? Math.min(value.count, pool) : pool;
  const set = (patch: Partial<Settings>) => onChange({ ...value, ...patch });
  return (
    <div className="space-y-5">
      <label className={`${panel} flex cursor-pointer items-center gap-4 p-5`}>
        <span className="flex-1">
          <span className="block font-semibold">Show the challenge to students</span>
          <span className="block text-sm text-muted-foreground">When it is off, its questions are normal practice questions. Results are kept.</span>
        </span>
        <Switch checked={value.enabled} onCheckedChange={(enabled) => set({ enabled })} aria-label="Show the challenge to students" />
      </label>

      {data.locked && (
        <p className="flex gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
          <Lock size={16} className="mt-0.5 shrink-0 text-amber-600" />
          Students have already played, so the {data.selectedQuestions} questions and the timer can't change. This keeps the ranking fair. To choose again, delete the results first.
        </p>
      )}

      <fieldset disabled={data.locked} className={`${panel} space-y-5 p-5 ${data.locked ? "opacity-60" : ""}`}>
        <div>
          <legend className="font-semibold">Topics to draw questions from</legend>
          <div className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-border p-1.5">
            {data.subjects.length === 0 && <Empty>This course has no topics yet.</Empty>}
            {data.subjects.map((s) => (
              <label key={s.id} className="flex min-h-10 cursor-pointer items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm hover:bg-muted">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-primary"
                  checked={value.subjectIds.includes(s.id)}
                  onChange={(e) => set({ subjectIds: e.target.checked ? [...value.subjectIds, s.id] : value.subjectIds.filter((x) => x !== s.id) })}
                />
                <span className="min-w-0 flex-1">
                  <bdi>{s.name}</bdi>
                  {s.section && <span className="block text-xs text-muted-foreground"><bdi>{s.section}</bdi></span>}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{s.count} questions</span>
              </label>
            ))}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Number of questions
            <input type="number" min={0} value={value.count} onChange={(e) => set({ count: Math.max(0, Number(e.target.value) || 0) })} className={field} />
            <span className="mt-1 block text-xs font-normal text-muted-foreground">0 uses all {pool} from the chosen topics.</span>
          </label>
          <label className="block text-sm font-semibold">
            Seconds per question
            <input type="number" min={5} max={600} value={value.seconds} onChange={(e) => set({ seconds: Number(e.target.value) })} className={field} />
            <span className="mt-1 block text-xs font-normal text-muted-foreground">From 5 to 600.</span>
          </label>
        </div>
        {!data.locked && (
          <p className="text-sm text-muted-foreground">
            Students will get <b className="text-foreground">{used} questions</b>, up to {formatDuration(used * value.seconds * 1000)} in total. Saving picks them at random, then everyone gets the same ones in the same order.
          </p>
        )}
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button onClick={onReset} disabled={saving || (!data.locked && data.stats.declined === 0)} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-40">Delete all results</button>
        <div className="flex items-center gap-3">
          {dirty && <span className="text-sm text-muted-foreground">Unsaved changes</span>}
          <button onClick={onSave} disabled={saving || !dirty} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
            {saving && <Loader2 size={14} className="animate-spin" />} Save changes
          </button>
        </div>
      </div>
    </div>
  );
}

/** Admin dashboard for a course's challenge: results, players, question difficulty and settings. */
export function ChallengeDashboard({ courseId, onSaved }: { courseId: string; onSaved?: () => void }) {
  const getFn = useServerFn(adminGetChallengeServerFn);
  const statsFn = useServerFn(adminChallengeQuestionStatsServerFn);
  const saveFn = useServerFn(adminSaveChallengeServerFn);
  const resetFn = useServerFn(adminResetChallengeServerFn);
  const removeFn = useServerFn(adminRemoveChallengeParticipantServerFn);

  const [data, setData] = useState<ChallengeAdminData | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState("overview");
  const [stats, setStats] = useState<ChallengeQuestionStat[] | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [asking, setAsking] = useState<{ kind: "reset" } | { kind: "remove"; player: Player } | null>(null);

  const dirty = Boolean(data && settings && JSON.stringify(settings) !== JSON.stringify(settingsOf(data)));

  /** `keepEdits` leaves settings the admin is still changing as they are. */
  const load = useCallback(
    async (keepEdits: boolean) => {
      setLoading(true);
      setError(null);
      try {
        const d = await getFn({ data: { courseId } });
        setData(d);
        if (!keepEdits) setSettings(settingsOf(d));
        setStats(null); // read again when the Questions tab is next shown
        setStatsError(null);
      } catch (e: any) {
        setError(e?.message || "Could not load the challenge.");
      } finally {
        setLoading(false);
      }
    },
    [courseId, getFn],
  );
  useEffect(() => { void load(false); }, [load]);

  useEffect(() => {
    if (tab !== "questions" || stats || statsError || loading) return;
    let cancelled = false;
    statsFn({ data: { courseId } })
      .then((s) => !cancelled && setStats(s))
      .catch((e: any) => !cancelled && setStatsError(e?.message || "Could not load the question results."));
    return () => { cancelled = true; };
  }, [tab, stats, statsError, loading, courseId, statsFn]);

  const finished = useMemo(() => (data?.participants ?? []).filter((p) => p.status === "finished"), [data]);

  async function save() {
    if (!settings) return;
    setSaving(true);
    setError(null);
    try {
      const r = await saveFn({ data: { courseId, enabled: settings.enabled, subjectIds: settings.subjectIds, count: settings.count, secondsPerQuestion: settings.seconds } });
      toast.success(settings.enabled ? `Saved. The challenge is on with ${r.selected} questions.` : "Saved. The challenge is off.");
      await load(false);
      onSaved?.();
    } catch (e: any) {
      setError(e?.message || "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmAsked() {
    if (!asking) return;
    try {
      if (asking.kind === "reset") {
        await resetFn({ data: { courseId } });
        toast.success("All challenge results were deleted.");
      } else {
        await removeFn({ data: { courseId, participantId: asking.player.id } });
        toast.success("Player removed.");
      }
      await load(dirty);
    } catch (e: any) {
      setError(e?.message || "Could not finish that. Please try again.");
    }
  }

  return (
    <div className="min-h-full bg-background text-foreground">
      <header className="flex items-center gap-3 px-5 pb-4 pt-6 sm:px-7">
        <h2 className="text-2xl font-semibold" style={heading}>Challenge dashboard</h2>
        {data && (
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${data.enabled ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300" : "bg-muted text-muted-foreground"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${data.enabled ? "bg-emerald-500" : "bg-muted-foreground"}`} /> {data.enabled ? "On" : "Off"}
          </span>
        )}
        <button onClick={() => void load(dirty)} disabled={loading} aria-label="Refresh" title="Refresh" className="ml-auto mr-8 grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-border hover:bg-muted disabled:opacity-50">
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
        </button>
      </header>

      <div className="px-5 pb-7 sm:px-7">
        {error && (
          <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
            <span className="min-w-0 flex-1">{error}</span>
            {!data && <button onClick={() => void load(false)} className="rounded-lg border border-border bg-card px-3 py-1.5 font-semibold hover:bg-muted">Try again</button>}
          </div>
        )}
        {!data || !settings ? (
          !error && <div className="grid place-items-center py-24" role="status" aria-label="Loading"><Loader2 className="animate-spin text-primary" /></div>
        ) : (
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList className="mb-4 grid h-11 w-full grid-cols-4 sm:inline-flex sm:w-auto">
              {["overview", "players", "questions", "settings"].map((t) => (
                <TabsTrigger key={t} value={t} className="h-9 px-1 text-xs capitalize sm:px-4 sm:text-sm">{t}</TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="overview"><Overview data={data} finished={finished} /></TabsContent>
            <TabsContent value="players"><Players players={data.participants} onRemove={(player) => setAsking({ kind: "remove", player })} /></TabsContent>
            <TabsContent value="questions"><Questions stats={stats} error={statsError} onRetry={() => setStatsError(null)} /></TabsContent>
            <TabsContent value="settings">
              <SettingsForm data={data} value={settings} onChange={setSettings} dirty={dirty} saving={saving} onSave={() => void save()} onReset={() => setAsking({ kind: "reset" })} />
            </TabsContent>
          </Tabs>
        )}
      </div>

      <AlertDialog open={Boolean(asking)} onOpenChange={(open) => !open && setAsking(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{asking?.kind === "remove" ? <>Remove <bdi>{asking.player.displayName}</bdi>?</> : "Delete all results?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {asking?.kind === "remove"
                ? "Their result is deleted for good. They will be able to join again."
                : "Every result in this challenge is deleted for good. Students who played or ignored it can decide again."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmAsked()} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {asking?.kind === "remove" ? "Remove player" : "Delete results"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
