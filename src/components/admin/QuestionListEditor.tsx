import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { QuestionImagePicker } from "@/components/admin/QuestionImagePicker";
import { ChemText } from "@/components/ChemText";
import { deleteQuestionImage } from "@/lib/question-image";
import { AMG_MODELS, amgRewriteSubjectExplanations } from "@/lib/aqua-mcq-gen.functions";
import { Button } from "@/components/ui/button";
import { formatQuestionStem } from "@/lib/question-format";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type EditableQuestionOption = { id?: string; label: string; text: string; is_correct: boolean; sort_order: number };
export type EditableQuestion = {
  id: string;
  stem: string;
  explanation: string | null;
  sort_order: number;
  image_url: string | null;
  answer_mode: "single" | "multiple";
  options: EditableQuestionOption[];
};
type RewriteProgress = { done: number; failed: number; total: number; message: string; error: string | null; failedIds?: string[]; state?: "active" | "paused" | "failed" | "completed" };

const LETTERS = "ABCDEFGHIJ".split("");

export function QuestionListEditor({ subjectId }: { subjectId: string }) {
  const [rows, setRows] = useState<EditableQuestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState("");
  // Keep typing responsive: filtering the (possibly large) list happens at a
  // lower priority than the keystroke itself.
  const deferredQuery = useDeferredValue(query);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<EditableQuestion | null>(null);
  const [busy, setBusy] = useState(false);
  const rewriteExplanations = useServerFn(amgRewriteSubjectExplanations);
  const [provider, setProvider] = useState<"google" | "openai">("google");
  const [model, setModel] = useState<string>(AMG_MODELS.google[1].id);
  const [onlyEmpty, setOnlyEmpty] = useState(false);
  const [rewriting, setRewriting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [progress, setProgress] = useState<RewriteProgress | null>(null);
  const stopRef = useRef(false);
  const rewriteStorageKey = `course-explanation-rewrite:${subjectId}`;

  const load = useCallback(async () => {
    if (!subjectId) {
      setRows([]);
      return;
    }
    setLoading(true);
    const { data, error } = await (supabase.from as any)("questions")
      .select("id, stem, explanation, sort_order, image_url, answer_mode, question_options(id, label, text, is_correct, sort_order)")
      .eq("subject_id", subjectId)
      .order("sort_order", { ascending: true });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    const list: EditableQuestion[] = (data ?? []).map((q: any) => ({
      id: q.id,
      stem: q.stem ?? "",
      explanation: q.explanation ?? null,
      sort_order: q.sort_order ?? 0,
      image_url: q.image_url ?? null,
      answer_mode: q.answer_mode === "multiple" ? "multiple" : "single",
      options: [...(q.question_options ?? [])]
        .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((o: any, i: number) => ({
          id: o.id,
          label: o.label ?? LETTERS[i] ?? String(i + 1),
          text: o.text ?? "",
          is_correct: !!o.is_correct,
          sort_order: o.sort_order ?? i,
        })),
    }));
    setRows(list);
    setSelected(new Set());
  }, [subjectId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(rewriteStorageKey);
      if (!raw) { setProgress(null); return; }
      const saved = JSON.parse(raw) as RewriteProgress & { provider?: "google" | "openai"; model?: string; onlyEmpty?: boolean };
      setProgress(saved);
      if (saved.provider) setProvider(saved.provider);
      if (saved.model) setModel(saved.model);
      if (typeof saved.onlyEmpty === "boolean") setOnlyEmpty(saved.onlyEmpty);
    } catch {
      window.localStorage.removeItem(rewriteStorageKey);
    }
  }, [rewriteStorageKey]);

  function persistRewrite(next: RewriteProgress) {
    setProgress(next);
    window.localStorage.setItem(rewriteStorageKey, JSON.stringify({ ...next, provider, model, onlyEmpty }));
  }

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.stem.toLowerCase().includes(q) ||
        (r.explanation ?? "").toLowerCase().includes(q) ||
        r.options.some((o) => o.text.toLowerCase().includes(q)),
    );
  }, [rows, deferredQuery]);

  // Position lookup: doing rows.findIndex() inside the render loop made the
  // list quadratic, which is what made typing feel laggy on big subjects.
  const indexById = useMemo(() => {
    const m = new Map<string, number>();
    rows.forEach((r, i) => m.set(r.id, i));
    return m;
  }, [rows]);

  async function deleteQuestions(ids: string[]) {
    if (ids.length === 0) return;
    const ok = window.confirm(
      ids.length === 1 ? "Delete this question?" : `Delete ${ids.length} questions?`,
    );
    if (!ok) return;
    setBusy(true);
    // A few at a time, so the site keeps answering while many are deleted.
    let gone = 0;
    let problem: string | null = null;
    for (let i = 0; i < ids.length && !problem; i += 20) {
      const part = ids.slice(i, i + 20);
      const { error: optErr } = await (supabase.from as any)("question_options").delete().in("question_id", part);
      if (optErr) {
        problem = optErr.message;
        break;
      }
      const { data, error } = await (supabase.from as any)("questions").delete().in("id", part).select("id");
      if (error) problem = error.message;
      else if (!data?.length) problem = "You may not have permission.";
      gone += data?.length ?? 0;
    }
    setBusy(false);
    if (problem) {
      toast.error(`${gone} of ${ids.length} deleted. ${problem}`);
      void load();
      return;
    }
    toast.success(ids.length === 1 ? "Question deleted." : `${ids.length} questions deleted.`);
    void load();
  }

  async function move(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= rows.length) return;
    const a = rows[index];
    const b = rows[target];
    setBusy(true);
    const first = await (supabase.from as any)("questions").update({ sort_order: b.sort_order }).eq("id", a.id);
    const second = await (supabase.from as any)("questions").update({ sort_order: a.sort_order }).eq("id", b.id);
    setBusy(false);
    const moveErr = first.error ?? second.error;
    if (moveErr) toast.error(moveErr.message);
    void load();
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function rewriteAll() {
    setConfirmOpen(false);
    stopRef.current = false;
    setRewriting(true);
    const continuing = progress && progress.state !== "completed";
    const initial: RewriteProgress = continuing
      ? { ...progress, message: "Continuing…", state: "active" }
      : { done: 0, failed: 0, total: 0, message: "Starting…", error: null, failedIds: [], state: "active" };
    persistRewrite(initial);
    try {
      let done = initial.done;
      let failed = initial.failed;
      let total = initial.total;
      const failedIds = new Set(initial.failedIds ?? []);
      for (;;) {
        const result: any = await rewriteExplanations({ data: { subjectId, provider, model, onlyEmpty, limit: 4, excludeIds: [...failedIds] } });
        done += result.rewritten ?? 0;
        failed += result.failures?.length ?? 0;
        for (const failure of result.failures ?? []) if (failure?.id) failedIds.add(String(failure.id));
        if (typeof result.total === "number" && !total) total = result.total;
        const lastError = result.failures?.length ? String(result.failures[0]?.message ?? result.failures[0]) : null;
        persistRewrite({
          done,
          failed,
          total,
          message: total ? `Rewriting… ${done} of ${total} done` : `Rewriting… ${done} done`,
          error: lastError,
          failedIds: [...failedIds],
          state: "active",
        });
        if (!result.rewritten && !result.failures?.length) {
          persistRewrite({
            done,
            failed,
            total,
            message: done ? `Finished. ${done} explanation(s) rewritten.` : onlyEmpty
              ? "Every question in this subject already has an explanation."
              : "All explanations in this subject already use the new format.",
            error: lastError,
            failedIds: [...failedIds],
            state: "completed",
          });
          break;
        }
        if (!result.remaining) {
          persistRewrite({ done, failed, total, message: `Finished. ${done} rewritten${failed ? `, ${failed} failed` : ""}.`, error: lastError, failedIds: [...failedIds], state: "completed" });
          break;
        }
        if (stopRef.current) {
          persistRewrite({ done, failed, total, message: `Paused. ${done} rewritten${failed ? `, ${failed} failed` : ""}. You can continue later.`, error: lastError, failedIds: [...failedIds], state: "paused" });
          break;
        }
      }
      if (done) toast.success(`Rewrote ${done} explanation(s).`);
      await load();
    } catch (e: any) {
      const message = e?.message || "Could not rewrite explanations";
      const next: RewriteProgress = { ...(progress ?? { done: 0, failed: 0, total: 0 }), message: "Paused because of an error. You can continue later.", error: message, state: "failed" };
      persistRewrite(next);
      toast.error(message);
    }
    finally { setRewriting(false); stopRef.current = false; }
  }

  if (!subjectId) return null;

  return (
    <section className="rounded-2xl border border-white/10 bg-zinc-900 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-bold text-lg text-white">Questions in this subject</h2>
          <p className="text-xs text-white/50 mt-0.5">
            {loading ? "Loading…" : `${rows.length} question${rows.length === 1 ? "" : "s"}`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {selected.size > 0 && (
            <button
              type="button"
              onClick={() => deleteQuestions([...selected])}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-lg border border-rose-500/50 px-3 py-2 text-xs font-bold text-rose-300 hover:bg-rose-500/10 disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete selected ({selected.size})
            </button>
          )}
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-xs font-bold text-white/70 hover:bg-white/5 disabled:opacity-40"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search questions, options, explanations…"
          className="w-full rounded-lg border border-white/15 bg-black/40 pl-9 pr-4 py-2.5 text-sm text-white placeholder:text-white/30 outline-none focus:border-amber-400"
        />
      </div>

      <div className="mb-4 grid gap-3 rounded-xl border border-white/10 bg-black/30 p-4 md:grid-cols-[1fr_1fr_auto]">
        <Select value={provider} onValueChange={(value: "google" | "openai") => {
          setProvider(value); setModel(AMG_MODELS[value][0].id);
        }}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="google">Google AI Studio</SelectItem><SelectItem value="openai">OpenAI</SelectItem></SelectContent>
        </Select>
        <Select value={model} onValueChange={setModel}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{AMG_MODELS[provider].map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent>
        </Select>
        <Button onClick={() => {
          if (progress && progress.state !== "completed") void rewriteAll();
          else { setProgress(null); setConfirmOpen(true); }
        }} disabled={rewriting || !rows.length}>{rewriting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}{progress && progress.state !== "completed" ? "Continue rewriting" : "Rewrite explanations"}</Button>
        <label className="flex items-center gap-2 text-xs text-white/70 md:col-span-3">
          <input type="checkbox" checked={onlyEmpty} onChange={(event) => setOnlyEmpty(event.target.checked)} className="accent-amber-400" />
          Only questions without an explanation
        </label>

        {confirmOpen && !rewriting && (
          <div className="md:col-span-3 rounded-xl border border-amber-400/40 bg-amber-400/5 p-4 text-sm text-white/80">
            <p className="font-bold text-white">Replace {onlyEmpty ? "missing" : "old"} explanations in this subject?</p>
            <p className="mt-1 text-xs text-white/60">
              Model: {AMG_MODELS[provider].find((m) => m.id === model)?.label ?? model} ({provider === "google" ? "Google AI Studio" : "OpenAI"}).
              Questions, options and answers will not change.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => void rewriteAll()}><Sparkles className="mr-2 h-4 w-4" />Start rewriting</Button>
              <Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            </div>
          </div>
        )}

        {(rewriting || progress) && (
          <div className="md:col-span-3 rounded-xl border border-white/10 bg-black/40 p-4 text-sm text-white/80">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                {rewriting && <Loader2 className="h-4 w-4 animate-spin text-amber-300" />}
                {progress?.message ?? "Starting…"}
              </span>
              {rewriting
                ? <Button variant="outline" onClick={() => { stopRef.current = true; }}>Stop</Button>
                : <Button variant="outline" onClick={() => setProgress(null)}>Hide</Button>}
            </div>
            {progress?.failed ? <p className="mt-2 text-xs text-amber-300">{progress.failed} question(s) failed.</p> : null}
            {progress?.error ? <p className="mt-1 text-xs text-rose-300 break-words">{progress.error}</p> : null}
          </div>
        )}
      </div>

      {!loading && filtered.length === 0 && (
        <div className="rounded-lg border border-white/10 bg-black/30 px-4 py-6 text-center text-sm text-white/50">
          {rows.length === 0 ? "No questions in this subject yet." : "No questions match your search."}
        </div>
      )}

      <div className="space-y-3">
        {filtered.map((q) => {
          const index = indexById.get(q.id) ?? 0;
          return (
            <div key={q.id} className="rounded-xl border border-white/10 bg-black/30 p-4">
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={selected.has(q.id)}
                  onChange={() => toggle(q.id)}
                  className="mt-1 accent-amber-400"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white/40">#{index + 1}</div>
                  <div className="text-sm text-white whitespace-pre-wrap break-words">{formatQuestionStem(q.stem)}</div>
                  <ul className="mt-2 space-y-1">
                    {q.options.map((o) => (
                      <li
                        key={o.id ?? o.label}
                        className={`text-xs flex items-start gap-2 ${o.is_correct ? "text-emerald-300" : "text-white/60"}`}
                      >
                        <span className="font-bold">{o.label}.</span>
                        <span className="break-words"><ChemText text={o.text} /></span>
                        {o.is_correct && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 text-[11px] text-white/35">
                    {q.explanation?.trim() ? "Has explanation" : "No explanation"}
                  </div>
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditing(q)}
                    title="Edit question"
                    className="p-1.5 rounded-md text-white/60 hover:text-amber-300 hover:bg-white/10"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteQuestions([q.id])}
                    disabled={busy}
                    title="Delete question"
                    className="p-1.5 rounded-md text-white/60 hover:text-rose-400 hover:bg-white/10 disabled:opacity-40"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={busy || index === 0 || !!query.trim()}
                    title="Move up"
                    className="p-1.5 rounded-md text-white/60 hover:text-sky-300 hover:bg-white/10 disabled:opacity-25"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={busy || index === rows.length - 1 || !!query.trim()}
                    title="Move down"
                    className="p-1.5 rounded-md text-white/60 hover:text-sky-300 hover:bg-white/10 disabled:opacity-25"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {editing && (
        <EditQuestionDialog
          question={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      )}
    </section>
  );
}

export function EditQuestionDialog({
  question,
  onClose,
  onSaved,
  onPersist,
}: {
  question: EditableQuestion;
  onClose: () => void;
  onSaved: () => void;
  onPersist?: (value: { stem: string; explanation: string | null; imageUrl: string | null; answerMode: "single" | "multiple"; options: Array<{ text: string; isCorrect: boolean }> }) => Promise<void>;
}) {
  const [stem, setStem] = useState(question.stem);
  const [explanation, setExplanation] = useState(question.explanation ?? "");
  const [options, setOptions] = useState<EditableQuestionOption[]>(
    question.options.length
      ? question.options
      : [
          { label: "A", text: "", is_correct: true, sort_order: 0 },
          { label: "B", text: "", is_correct: false, sort_order: 1 },
        ],
  );
  const [multi, setMulti] = useState(question.answer_mode === "multiple");
  const [imagePath, setImagePath] = useState<string | null>(question.image_url);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);


  async function save() {
    setErr(null);
    if (!stem.trim() && !imagePath) {
      setErr("Write the question text or add a picture.");
      return;
    }
    const clean = options.filter((o) => o.text.trim());
    if (clean.length < 2) {
      setErr("Keep at least two answer choices.");
      return;
    }
    const correctCount = clean.filter((o) => o.is_correct).length;
    if (correctCount < 1) {
      setErr("Mark at least one choice as correct.");
      return;
    }
    if (multi && correctCount < 2) {
      setErr("Mark at least two correct choices, or turn off “More than one answer”.");
      return;
    }
    setSaving(true);
    try {
      if (onPersist) {
        await onPersist({
          stem: formatQuestionStem(stem.trim()), explanation: explanation.trim() || null, imageUrl: imagePath,
          answerMode: multi ? "multiple" : "single",
          options: clean.map((option) => ({ text: option.text.trim(), isCorrect: !!option.is_correct })),
        });
        if (question.image_url !== imagePath) void deleteQuestionImage(question.image_url).catch(() => {});
        toast.success("Question updated.");
        onSaved();
        return;
      }
      const { data: changed, error: qErr } = await (supabase.from as any)("questions")
        .update({
          stem: formatQuestionStem(stem.trim()),
          explanation: explanation.trim() || null,
          answer_mode: multi ? "multiple" : "single",
          image_url: imagePath,
        })
        .eq("id", question.id)
        .select("id");
      if (qErr) throw qErr;
      if (!changed?.length) throw new Error("Nothing was saved: you may not have permission. Sign in again and try once more.");

      const { error: delErr } = await (supabase.from as any)("question_options")
        .delete()
        .eq("question_id", question.id);
      if (delErr) throw delErr;

      const rows = clean.map((o, i) => ({
        question_id: question.id,
        label: LETTERS[i] ?? String(i + 1),
        text: o.text.trim(),
        is_correct: !!o.is_correct,
        sort_order: i,
      }));
      const { error: insErr } = await (supabase.from as any)("question_options").insert(rows);
      if (insErr) {
        // The old choices go back, so the question is never left without any.
        await (supabase.from as any)("question_options").insert(
          question.options.map((o, i) => ({
            question_id: question.id,
            label: o.label,
            text: o.text,
            is_correct: !!o.is_correct,
            sort_order: o.sort_order ?? i,
          })),
        );
        throw insErr;
      }

      // Only now is it safe to remove a replaced/removed picture.
      if (question.image_url !== imagePath) void deleteQuestionImage(question.image_url).catch(() => {});
      toast.success("Question updated.");
      onSaved();
    } catch (e: any) {
      setErr(e?.message ?? "Could not save the question.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-zinc-900 text-white overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="font-bold">Edit question</div>
          <button type="button" onClick={onClose} className="p-1 text-white/60 hover:text-white">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {err && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {err}
            </div>
          )}

          <label className="block space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-white/50">Question</span>
            <textarea
              value={stem}
              onChange={(e) => setStem(e.target.value)}
              className="min-h-28 w-full rounded-lg border border-white/15 bg-black/40 px-4 py-3 text-sm outline-none focus:border-amber-400"
            />
          </label>

          <QuestionImagePicker path={imagePath} onChange={setImagePath} />


          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-widest text-white/50">
                {multi ? "Choices · tick every correct one" : "Choices · pick the correct one"}
              </span>
              <label className="inline-flex items-center gap-2 text-xs text-white/70">
                <input
                  type="checkbox"
                  checked={multi}
                  onChange={(e) => {
                    const on = e.target.checked;
                    setMulti(on);
                    if (!on) {
                      setOptions((curr) => {
                        const first = curr.findIndex((x) => x.is_correct);
                        return curr.map((x, j) => ({ ...x, is_correct: j === (first === -1 ? 0 : first) }));
                      });
                    }
                  }}
                  className="accent-emerald-400"
                />
                More than one answer
              </label>
            </div>
            {options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setOptions((curr) =>
                      multi
                        ? curr.map((x, j) => (j === i ? { ...x, is_correct: !x.is_correct } : x))
                        : curr.map((x, j) => ({ ...x, is_correct: j === i })),
                    )
                  }
                  title="Mark as correct"
                  className={`grid place-items-center h-9 w-9 shrink-0 rounded-md border text-xs font-bold transition ${
                    o.is_correct
                      ? "border-emerald-400 bg-emerald-400 text-black"
                      : "border-white/15 bg-black/40 text-white/50 hover:border-emerald-400/50"
                  }`}
                >
                  {LETTERS[i] ?? i + 1}
                </button>
                <input
                  value={o.text}
                  onChange={(e) =>
                    setOptions((curr) => curr.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))
                  }
                  placeholder={`Choice ${LETTERS[i] ?? i + 1}`}
                  className="flex-1 rounded-lg border border-white/15 bg-black/40 px-3 py-2 text-sm outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => setOptions((curr) => curr.filter((_, j) => j !== i))}
                  disabled={options.length <= 2}
                  title="Remove choice"
                  className="p-1.5 rounded-md text-white/50 hover:text-rose-400 hover:bg-white/10 disabled:opacity-25"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
            {options.length < LETTERS.length && (
              <button
                type="button"
                onClick={() =>
                  setOptions((curr) => [
                    ...curr,
                    { label: LETTERS[curr.length], text: "", is_correct: false, sort_order: curr.length },
                  ])
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-bold text-white/70 hover:bg-white/5"
              >
                <Plus className="w-3.5 h-3.5" /> Add choice
              </button>
            )}
          </div>

          <label className="block space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-white/50">Explanation</span>
            <textarea
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              className="min-h-24 w-full rounded-lg border border-white/15 bg-black/40 px-4 py-3 text-sm outline-none focus:border-amber-400"
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg px-4 py-2 text-sm font-bold text-white/60 hover:text-white hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-5 py-2 text-sm font-bold text-black hover:bg-amber-300 disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save changes
          </button>
        </div>
      </div>
    </div>
  );
}
