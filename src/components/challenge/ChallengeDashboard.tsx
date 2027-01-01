import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import * as Switch from "@radix-ui/react-switch";
import * as Tabs from "@radix-ui/react-tabs";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Lock, RefreshCw, Search, Trash2, Trophy } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import "@/components/study/room/room.css";
import "./challenge-dashboard.css";

type Player = ChallengeAdminData["participants"][number];
type Settings = { enabled: boolean; subjectIds: string[]; count: number; seconds: number };

const TABS = [
  ["overview", "Overview"],
  ["players", "Players"],
  ["questions", "Questions"],
  ["settings", "Settings"],
] as const;

const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const scoreShare = (p: Player) => percent(p.score, p.total * CHALLENGE_MAX_POINTS);
const points = (n: number) => n.toLocaleString("en-US");
const settingsOf = (d: ChallengeAdminData): Settings => ({
  enabled: d.enabled,
  subjectIds: d.subjectIds,
  count: d.requestedCount,
  seconds: d.secondsPerQuestion,
});

function Empty({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="cd-empty">
      <Trophy size={28} aria-hidden="true" />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

function Waiting() {
  return (
    <div className="cd-wait" role="status" aria-label="Loading">
      <Loader2 className="animate-spin" aria-hidden="true" />
    </div>
  );
}

function Overview({
  data,
  finished,
  onSettings,
}: {
  data: ChallengeAdminData;
  finished: Player[];
  onSettings: () => void;
}) {
  const joined = data.stats.finished + data.stats.active;
  const { declined } = data.stats;
  if (!joined) {
    const ignored = declined > 0 && ` ${declined} chose to ignore it.`;
    return data.enabled ? (
      <Empty title="Nobody has played yet">
        Results appear here as soon as the first student joins.{ignored}
      </Empty>
    ) : (
      <Empty
        title="The challenge is off"
        action={
          <button type="button" className="sr-btn" onClick={onSettings}>
            Set it up
          </button>
        }
      >
        Choose its topics and turn it on. Students then see it on the course page.{ignored}
      </Empty>
    );
  }

  const sum = (pick: (p: Player) => number) => finished.reduce((n, p) => n + pick(p), 0);
  const none = finished.length === 0;
  const answered = sum((p) => p.total);
  const numbers = [
    { label: "Joined", value: points(joined), note: `${declined} ignored it` },
    {
      label: "Finished",
      value: `${percent(data.stats.finished, joined)}%`,
      note: `${data.stats.active} still playing`,
    },
    {
      label: "Average score",
      value: none ? "–" : points(Math.round(sum((p) => p.score) / finished.length)),
      note: none
        ? "No results yet"
        : `${percent(
            sum((p) => p.score),
            answered * CHALLENGE_MAX_POINTS,
          )}% of the maximum`,
    },
    {
      label: "Correct",
      value: none
        ? "–"
        : `${percent(
            sum((p) => p.correct),
            answered,
          )}%`,
      note: none ? "No results yet" : "of all answers",
    },
    {
      label: "Average time",
      value: none ? "–" : formatDuration(sum((p) => p.timeMs) / finished.length),
      note: none
        ? "No results yet"
        : `${(sum((p) => p.timeMs) / Math.max(answered, 1) / 1000).toFixed(1)}s a question`,
    },
  ];

  const buckets = Array.from({ length: 10 }, (_, i) => ({ from: i * 10, n: 0 }));
  finished.forEach((p) => {
    buckets[Math.min(9, Math.floor(scoreShare(p) / 10))]!.n += 1;
  });
  const tallest = Math.max(1, ...buckets.map((b) => b.n));

  return (
    <>
      <dl className="cd-numbers">
        {numbers.map((t) => (
          <div key={t.label}>
            <dt>{t.label}</dt>
            <dd>{t.value}</dd>
            <dd>{t.note}</dd>
          </div>
        ))}
      </dl>
      {none ? (
        <p className="cd-note">Scores and the top players appear once a student finishes.</p>
      ) : (
        <div className="cd-halves">
          <section aria-labelledby="cd-scores">
            <h3 id="cd-scores">Scores</h3>
            <p className="cd-small">Students by share of the maximum score</p>
            <div
              className="cd-chart"
              role="img"
              aria-label={buckets
                .filter((b) => b.n)
                .map((b) => `${b.from} to ${b.from + 10}%: ${b.n}`)
                .join(", ")}
            >
              {buckets.map((b) => (
                <div
                  key={b.from}
                  title={`${b.from}–${b.from + 10}%: ${b.n} ${b.n === 1 ? "student" : "students"}`}
                >
                  {b.n > 0 && (
                    <>
                      <span>{b.n}</span>
                      <i style={{ height: `${(b.n / tallest) * 86}%` }} />
                    </>
                  )}
                </div>
              ))}
            </div>
            <p className="cd-axis" aria-hidden="true">
              <span>0%</span>
              <span>50%</span>
              <span>100%</span>
            </p>
          </section>
          <section aria-labelledby="cd-top">
            <h3 id="cd-top">Top players</h3>
            <ol className="cd-top">
              {finished.slice(0, 5).map((p, i) => (
                <li key={p.id}>
                  <RankBadge rank={i + 1} />
                  <bdi>{p.displayName}</bdi>
                  <small>
                    {p.correct}/{p.total}
                  </small>
                  <b>{points(p.score)}</b>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </>
  );
}

function Players({ players, onRemove }: { players: Player[]; onRemove: (p: Player) => void }) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(50);
  const ranked = players.map((p, i) => ({ ...p, rank: p.status === "finished" ? i + 1 : null }));
  const found = ranked.filter((p) =>
    p.displayName.toLowerCase().includes(query.trim().toLowerCase()),
  );

  if (!players.length)
    return <Empty title="Nobody has joined yet">Every player will be listed here.</Empty>;
  return (
    <>
      <label className="cd-find">
        <span className="sr-only">Find a player</span>
        <Search size={18} aria-hidden="true" />
        <input
          className="sr-input"
          value={query}
          placeholder="Find a player"
          onChange={(e) => {
            setQuery(e.target.value);
            setLimit(50);
          }}
        />
      </label>
      {found.length > 0 && (
        <table className="cd-table">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Player</th>
              <th className="cd-wide">Correct</th>
              <th className="cd-wide">Time</th>
              <th>Score</th>
              <th>
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {found.slice(0, limit).map((p) => (
              <tr key={p.id}>
                <td>{p.rank ? <RankBadge rank={p.rank} /> : "–"}</td>
                <td>
                  <span>
                    <bdi>{p.displayName}</bdi>
                    {!p.rank && <small className="cd-tag">Playing</small>}
                  </span>
                </td>
                <td className="cd-wide">
                  {p.correct}/{p.total}
                </td>
                <td className="cd-wide">{formatDuration(p.timeMs)}</td>
                <td>{points(p.score)}</td>
                <td>
                  <button
                    type="button"
                    className="cd-remove"
                    onClick={() => onRemove(p)}
                    aria-label={`Remove ${p.displayName}`}
                    title="Remove player"
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {!found.length && <p className="cd-note">No player has that name.</p>}
      {found.length > limit && (
        <button
          type="button"
          className="sr-btn sr-btn-quiet cd-more"
          onClick={() => setLimit((n) => n + 100)}
        >
          Show more ({found.length - limit} left)
        </button>
      )}
    </>
  );
}

function Questions({
  stats,
  error,
  onRetry,
}: {
  stats: ChallengeQuestionStat[] | null;
  error: string | null;
  onRetry: () => void;
}) {
  const [limit, setLimit] = useState(20);
  if (error) {
    return (
      <div className="sr-say cd-trouble" data-bad="" role="alert">
        <span>{error}</span>
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  }
  if (!stats) return <Waiting />;
  const played = stats.filter((q) => q.answered > 0);
  if (!played.length)
    return (
      <Empty title="No answers yet">
        How each question went appears once students start answering.
      </Empty>
    );
  return (
    <>
      <p className="cd-note">
        Hardest first. When almost everyone gets a question wrong, its answer key may have a
        mistake.
      </p>
      <ul className="cd-questions">
        {played.slice(0, limit).map((q) => {
          const share = percent(q.correct, q.answered);
          return (
            <li key={q.id}>
              <div>
                <p dir="auto">
                  <ChemText text={q.stem} />
                </p>
                <small>
                  {q.topic && (
                    <>
                      <bdi>{q.topic}</bdi>,{" "}
                    </>
                  )}
                  {(q.avgMs / 1000).toFixed(1)}s average{q.missed > 0 && `, missed by ${q.missed}`}
                </small>
              </div>
              <div>
                <p>
                  <b>{share}% correct</b>
                  <small>
                    {q.correct} of {q.answered}
                  </small>
                </p>
                <span className="cd-bar" aria-hidden="true">
                  <i style={{ width: `${share}%` }} />
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      {played.length > limit && (
        <button
          type="button"
          className="sr-btn sr-btn-quiet cd-more"
          onClick={() => setLimit((n) => n + 50)}
        >
          Show more ({played.length - limit} left)
        </button>
      )}
    </>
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
  const pool = data.subjects
    .filter((s) => value.subjectIds.includes(s.id))
    .reduce((n, s) => n + s.count, 0);
  const used = value.count > 0 ? Math.min(value.count, pool) : pool;
  const set = (patch: Partial<Settings>) => onChange({ ...value, ...patch });
  return (
    <>
      <label className="cd-switch">
        <span>
          <b>Show the challenge to students</b>
          <small>
            When it is off, its questions are normal practice questions. Results are kept.
          </small>
        </span>
        <Switch.Root
          checked={value.enabled}
          onCheckedChange={(enabled) => set({ enabled })}
          aria-label="Show the challenge to students"
        >
          <Switch.Thumb />
        </Switch.Root>
      </label>

      {data.locked && (
        <p className="cd-locked">
          <Lock size={18} aria-hidden="true" />
          <span>
            Students have already played, so the {data.selectedQuestions} questions and the timer
            can't change. This keeps the ranking fair. To choose again, delete the results first.
          </span>
        </p>
      )}

      <fieldset disabled={data.locked} className="cd-form">
        <div className="sr-field">
          <span id="cd-topics">Topics to draw questions from</span>
          {data.subjects.length === 0 ? (
            <p className="cd-note">This course has no topics yet.</p>
          ) : (
            <div className="cd-topics" role="group" aria-labelledby="cd-topics">
              {data.subjects.map((s) => (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    checked={value.subjectIds.includes(s.id)}
                    onChange={(e) =>
                      set({
                        subjectIds: e.target.checked
                          ? [...value.subjectIds, s.id]
                          : value.subjectIds.filter((x) => x !== s.id),
                      })
                    }
                  />
                  <span>
                    <bdi>{s.name}</bdi>
                    {s.section && (
                      <small>
                        <bdi>{s.section}</bdi>
                      </small>
                    )}
                  </span>
                  <small>{s.count} questions</small>
                </label>
              ))}
            </div>
          )}
        </div>
        <div className="cd-pair">
          <label className="sr-field">
            <span>Number of questions</span>
            <input
              type="number"
              min={0}
              value={value.count}
              onChange={(e) => set({ count: Math.max(0, Number(e.target.value) || 0) })}
            />
            <small>0 uses all {pool} from the chosen topics.</small>
          </label>
          <label className="sr-field">
            <span>Seconds per question</span>
            <input
              type="number"
              min={5}
              max={600}
              value={value.seconds}
              onChange={(e) => set({ seconds: Number(e.target.value) })}
            />
            <small>From 5 to 600.</small>
          </label>
        </div>
        {!data.locked && (
          <p className="cd-note">
            Students will get <b>{used} questions</b>, up to{" "}
            {formatDuration(used * value.seconds * 1000)} in total. Saving picks them at random,
            then everyone gets the same ones in the same order.
          </p>
        )}
      </fieldset>

      <div className="cd-save">
        <button
          type="button"
          className="cd-delete"
          onClick={onReset}
          disabled={saving || (!data.locked && data.stats.declined === 0)}
        >
          Delete all results
        </button>
        {dirty && <span>Unsaved changes</span>}
        <button type="button" className="sr-btn" onClick={onSave} disabled={saving || !dirty}>
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </>
  );
}
/** Admin dashboard for a course's challenge: results, players, question difficulty and settings. */
export function ChallengeDashboard({
  courseId,
  onSaved,
}: {
  courseId: string;
  onSaved?: () => void;
}) {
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
  const [asking, setAsking] = useState<
    { kind: "reset" } | { kind: "remove"; player: Player } | null
  >(null);

  const dirty = Boolean(
    data && settings && JSON.stringify(settings) !== JSON.stringify(settingsOf(data)),
  );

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
  useEffect(() => {
    void load(false);
  }, [load]);

  useEffect(() => {
    if (tab !== "questions" || stats || statsError || loading) return;
    let cancelled = false;
    statsFn({ data: { courseId } })
      .then((s) => !cancelled && setStats(s))
      .catch(
        (e: any) =>
          !cancelled && setStatsError(e?.message || "Could not load the question results."),
      );
    return () => {
      cancelled = true;
    };
  }, [tab, stats, statsError, loading, courseId, statsFn]);

  const finished = useMemo(
    () => (data?.participants ?? []).filter((p) => p.status === "finished"),
    [data],
  );

  async function save() {
    if (!settings) return;
    setSaving(true);
    setError(null);
    try {
      const r = await saveFn({
        data: {
          courseId,
          enabled: settings.enabled,
          subjectIds: settings.subjectIds,
          count: settings.count,
          secondsPerQuestion: settings.seconds,
        },
      });
      toast.success(
        settings.enabled
          ? `Saved. The challenge is on with ${r.selected} questions.`
          : "Saved. The challenge is off.",
      );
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
    <div className="cd">
      <header>
        <h2>Challenge dashboard</h2>
        {data && (
          <span className="cd-state" data-on={data.enabled || undefined}>
            {data.enabled ? "On" : "Off"}
          </span>
        )}
        <button
          type="button"
          onClick={() => void load(dirty)}
          disabled={loading}
          aria-label="Refresh"
          title="Refresh"
        >
          <RefreshCw size={19} className={loading ? "animate-spin" : ""} aria-hidden="true" />
        </button>
      </header>

      {error && (
        <div className="sr-say cd-trouble" data-bad="" role="alert">
          <span>{error}</span>
          {!data && (
            <button type="button" onClick={() => void load(false)}>
              Try again
            </button>
          )}
        </div>
      )}
      {!data || !settings ? (
        !error && <Waiting />
      ) : (
        <Tabs.Root value={tab} onValueChange={setTab}>
          <Tabs.List className="cd-tabs" aria-label="Challenge dashboard">
            {TABS.map(([value, name]) => (
              <Tabs.Trigger key={value} value={value}>
                {name}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <Tabs.Content value="overview" className="cd-page">
            <Overview data={data} finished={finished} onSettings={() => setTab("settings")} />
          </Tabs.Content>
          <Tabs.Content value="players" className="cd-page">
            <Players
              players={data.participants}
              onRemove={(player) => setAsking({ kind: "remove", player })}
            />
          </Tabs.Content>
          <Tabs.Content value="questions" className="cd-page">
            <Questions stats={stats} error={statsError} onRetry={() => setStatsError(null)} />
          </Tabs.Content>
          <Tabs.Content value="settings" className="cd-page">
            <SettingsForm
              data={data}
              value={settings}
              onChange={setSettings}
              dirty={dirty}
              saving={saving}
              onSave={() => void save()}
              onReset={() => setAsking({ kind: "reset" })}
            />
          </Tabs.Content>
        </Tabs.Root>
      )}

      <AlertDialog open={Boolean(asking)} onOpenChange={(open) => !open && setAsking(null)}>
        <AlertDialogContent className="sr sr-dialog cd-ask">
          <AlertDialogTitle>
            {asking?.kind === "remove" ? (
              <>
                Remove <bdi>{asking.player.displayName}</bdi>?
              </>
            ) : (
              "Delete all results?"
            )}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {asking?.kind === "remove"
              ? "Their result is deleted for good. They will be able to join again."
              : "Every result in this challenge is deleted for good. Students who played or ignored it can decide again."}
          </AlertDialogDescription>
          <div className="sr-dialog-go">
            <AlertDialogCancel className="sr-btn sr-btn-quiet">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmAsked()} className="sr-btn sr-btn-bad">
              {asking?.kind === "remove" ? "Remove player" : "Delete results"}
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
