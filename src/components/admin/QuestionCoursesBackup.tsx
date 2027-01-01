import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Loader2, RefreshCw, Upload } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import {
  QC_BACKUP_FORMAT,
  backupCourseOutline,
  backupQuestionPage,
  findExistingCourses,
  listQuestionCoursesForBackup,
  restoreCourseOutline,
  restoreQuestionBatch,
} from "@/lib/question-courses-backup.functions";

type Row = Record<string, any>;
type CourseFile = { course: Row; groups: Row[]; subjects: Row[]; questions: Row[]; options: Row[]; translations: Row[] };
type ManifestCourse = { id: string; title: string; file: string; questions: number };
type Manifest = { format: string; version: number; exported_at: string; courses: ManifestCourse[] };
type Opened = { manifest: Manifest; files: Record<string, Uint8Array>; onSite: Set<string> };

const RESTORE_BATCH = 100;

function groupBy(rows: Row[], key: string) {
  const map = new Map<string, Row[]>();
  for (const r of rows) {
    const list = map.get(r[key]);
    if (list) list.push(r);
    else map.set(r[key], [r]);
  }
  return map;
}

/** Admin: one file with every Questions course, and a restore where the admin picks the courses. */
export function QuestionCoursesBackup() {
  const listCourses = useServerFn(listQuestionCoursesForBackup);
  const readOutline = useServerFn(backupCourseOutline);
  const readPage = useServerFn(backupQuestionPage);
  const findExisting = useServerFn(findExistingCourses);
  const writeOutline = useServerFn(restoreCourseOutline);
  const writeQuestions = useServerFn(restoreQuestionBatch);

  const [busy, setBusy] = useState<null | "export" | "read" | "restore">(null);
  const [progress, setProgress] = useState<{ label: string; pct: number } | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [overwrite, setOverwrite] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string; details: string[] } | null>(null);

  async function exportAll() {
    if (busy) return;
    setBusy("export");
    setResult(null);
    setProgress({ label: "Reading the list of courses…", pct: 0 });
    try {
      const courses = await listCourses();
      if (!courses.length) throw new Error("There are no Questions courses.");
      const { zipSync, strToU8 } = await import("fflate");
      const files: Record<string, Uint8Array> = {};
      const manifest: Manifest = { format: QC_BACKUP_FORMAT, version: 1, exported_at: new Date().toISOString(), courses: [] };
      let total = 0;
      for (let i = 0; i < courses.length; i++) {
        const c = courses[i];
        const outline = await readOutline({ data: { courseId: c.id } });
        const file: CourseFile = { course: outline.course, groups: outline.groups, subjects: outline.subjects, questions: [], options: [], translations: [] };
        let after: string | null = null;
        do {
          setProgress({
            label: `${c.title}: ${file.questions.length} of ${outline.questionCount} questions`,
            pct: ((i + (outline.questionCount ? file.questions.length / outline.questionCount : 0)) / courses.length) * 100,
          });
          const page: { questions: Row[]; options: Row[]; translations: Row[]; next: string | null } = await readPage({ data: { courseId: c.id, after } });
          file.questions.push(...page.questions);
          file.options.push(...page.options);
          file.translations.push(...page.translations);
          after = page.next;
        } while (after);
        // never hand over a file that is missing questions
        if (file.questions.length < outline.questionCount) {
          throw new Error(`"${c.title}": only ${file.questions.length} of ${outline.questionCount} questions were read. No file was saved; try again.`);
        }
        const name = `courses/${c.id}.json`;
        files[name] = strToU8(JSON.stringify(file));
        manifest.courses.push({ id: c.id, title: c.title, file: name, questions: file.questions.length });
        total += file.questions.length;
      }
      setProgress({ label: "Saving the file…", pct: 100 });
      files["manifest.json"] = strToU8(JSON.stringify(manifest, null, 2));
      const url = URL.createObjectURL(new Blob([zipSync(files, { level: 6 }) as BlobPart], { type: "application/zip" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `questions-courses-backup-${manifest.exported_at.slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setResult({ ok: true, text: `Backup saved: ${manifest.courses.length} courses, ${total.toLocaleString()} questions. Keep the file somewhere safe.`, details: [] });
    } catch (e: any) {
      toast.error(e?.message ?? "The backup did not finish");
      setResult({ ok: false, text: e?.message ?? "The backup did not finish.", details: [] });
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }

  async function openFile(file: File) {
    setBusy("read");
    setResult(null);
    setOpened(null);
    try {
      const { unzipSync, strFromU8 } = await import("fflate");
      let files: Record<string, Uint8Array>;
      try {
        files = unzipSync(new Uint8Array(await file.arrayBuffer()));
      } catch {
        throw new Error("This file is not a backup .zip, or it is damaged.");
      }
      const manifest = files["manifest.json"] ? (JSON.parse(strFromU8(files["manifest.json"])) as Manifest) : null;
      if (manifest?.format !== QC_BACKUP_FORMAT) throw new Error("This is not a Questions courses backup.");
      const onSite = new Set(await findExisting({ data: { ids: manifest.courses.map((c) => c.id) } }));
      setOpened({ manifest, files, onSite });
      setPicked(new Set(manifest.courses.filter((c) => !onSite.has(c.id)).map((c) => c.id)));
      setOverwrite(false);
    } catch (e: any) {
      toast.error(e?.message ?? "Could not read this file");
    } finally {
      setBusy(null);
    }
  }

  async function restore() {
    if (!opened || !picked.size || busy) return;
    setBusy("restore");
    setResult(null);
    const list = opened.manifest.courses.filter((c) => picked.has(c.id));
    const sum = { added: 0, updated: 0, kept: 0, courses: 0 };
    const details: string[] = [];
    try {
      const { strFromU8 } = await import("fflate");
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        try {
          setProgress({ label: item.title, pct: (i / list.length) * 100 });
          const file = JSON.parse(strFromU8(opened.files[item.file])) as CourseFile;
          const outline = await writeOutline({ data: { course: file.course, groups: file.groups, subjects: file.subjects, overwrite } });
          if (outline.courseCreated) sum.courses++;
          const options = groupBy(file.options, "question_id");
          const translations = groupBy(file.translations, "question_id");
          for (let from = 0; from < file.questions.length; from += RESTORE_BATCH) {
            setProgress({ label: `${item.title}: ${from} of ${file.questions.length} questions`, pct: ((i + from / file.questions.length) / list.length) * 100 });
            const questions = file.questions.slice(from, from + RESTORE_BATCH);
            const res = await writeQuestions({
              data: {
                questions,
                options: questions.flatMap((q) => options.get(q.id) ?? []),
                translations: questions.flatMap((q) => translations.get(q.id) ?? []),
                overwrite,
              },
            });
            sum.added += res.added;
            sum.updated += res.updated;
            sum.kept += res.kept;
            details.push(...res.failed.map((f) => `${item.title}: ${f}`));
          }
        } catch (e: any) {
          details.push(`${item.title}: stopped. ${e?.message ?? "Unknown error"}`);
        }
      }
      const parts = [`${sum.added.toLocaleString()} questions brought back`];
      if (sum.courses) parts.unshift(`${sum.courses} deleted course${sum.courses === 1 ? "" : "s"} recreated`);
      if (overwrite) parts.push(`${sum.updated.toLocaleString()} set back to the backup`);
      parts.push(`${sum.kept.toLocaleString()} already there and left alone`);
      setResult({
        ok: details.length === 0,
        text: `${parts.join(", ")}.${details.length ? ` ${details.length} problem${details.length === 1 ? "" : "s"}; you can run the restore again safely.` : ""}`,
        details,
      });
      if (!details.length) setOpened(null);
    } finally {
      setBusy(null);
      setProgress(null);
    }
  }

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <section className="mb-4 rounded-2xl border border-border bg-card p-5">
      <h2 className="font-semibold">Questions courses</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        One file with every Questions course: sections, topics, questions, answers, explanations and translations. When you restore, you choose which courses to bring back.
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => void exportAll()}
          disabled={!!busy}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {busy === "export" ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />} Back up all courses
        </button>
        <label
          className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-border px-4 py-3 text-sm font-semibold hover:bg-muted focus-within:ring-2 focus-within:ring-primary/30 ${busy ? "pointer-events-none opacity-50" : ""}`}
        >
          {busy === "read" ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />} Restore from a file
          <input
            type="file"
            accept=".zip,application/zip"
            className="sr-only"
            disabled={!!busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.currentTarget.value = "";
              if (f) void openFile(f);
            }}
          />
        </label>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Pictures stay on the site and are kept as links. Student access is not in this file; the full site backup below includes it.
      </p>

      {progress && (
        <div className="mt-4" role="status">
          <div className="mb-1.5 flex justify-between gap-3 text-xs font-semibold text-foreground">
            <span className="min-w-0 truncate">{progress.label}</span>
            <span className="tabular-nums">{Math.round(progress.pct)}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-emerald-600 transition-all" style={{ width: `${progress.pct}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">Keep this page open until it finishes.</p>
        </div>
      )}

      {opened && (
        <div className="mt-4 border-t border-border pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Backup from {new Date(opened.manifest.exported_at).toLocaleString()}</h3>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => setPicked(picked.size === opened.manifest.courses.length ? new Set() : new Set(opened.manifest.courses.map((c) => c.id)))}
              className="rounded-lg px-2 py-1 text-xs font-semibold text-primary hover:bg-primary/10"
            >
              {picked.size === opened.manifest.courses.length ? "Clear all" : "Select all"}
            </button>
          </div>
          <div className="mt-2 max-h-72 divide-y divide-border overflow-auto rounded-xl border border-border">
            {opened.manifest.courses.map((c) => (
              <label key={c.id} className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm hover:bg-muted">
                <input type="checkbox" checked={picked.has(c.id)} disabled={!!busy} onChange={() => toggle(c.id)} />
                <span className="min-w-0 flex-1 break-words font-medium">
                  {c.title}
                  {!opened.onSite.has(c.id) && <span className="block text-xs font-semibold text-rose-700">Deleted from site</span>}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{c.questions.toLocaleString()} questions</span>
              </label>
            ))}
          </div>
          <fieldset className="mt-3 space-y-2 text-sm" disabled={!!busy}>
            <legend className="mb-1 font-semibold">How to restore</legend>
            <label className="flex cursor-pointer items-start gap-2">
              <input type="radio" name="qc-restore" className="mt-1" checked={!overwrite} onChange={() => setOverwrite(false)} />
              <span>Only bring back what is missing. Questions on the site now are not changed.</span>
            </label>
            <label className="flex cursor-pointer items-start gap-2">
              <input type="radio" name="qc-restore" className="mt-1" checked={overwrite} onChange={() => setOverwrite(true)} />
              <span>
                Also undo later edits and moves. Changes made to these questions after the backup are lost.
              </span>
            </label>
          </fieldset>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void restore()}
              disabled={!!busy || !picked.size}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {busy === "restore" ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Restore {picked.size} course{picked.size === 1 ? "" : "s"}
            </button>
            <button type="button" onClick={() => setOpened(null)} disabled={!!busy} className="rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted">
              Cancel
            </button>
          </div>
        </div>
      )}

      {result && (
        <div role="status" className={`mt-4 flex gap-3 rounded-xl p-4 text-sm ${result.ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
          {result.ok ? <CheckCircle2 size={18} className="mt-0.5 shrink-0" /> : <AlertTriangle size={18} className="mt-0.5 shrink-0" />}
          <div className="min-w-0">
            <p>{result.text}</p>
            {result.details.length > 0 && (
              <ul className="mt-2 max-h-40 list-disc space-y-1 overflow-auto pl-4 text-xs">
                {result.details.slice(0, 50).map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
