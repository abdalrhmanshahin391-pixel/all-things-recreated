import { useRef, useState } from "react";
import { FileSignature, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  keepOldDriveNames,
  listDriveNames,
  readOldDriveNames,
  renameDriveFiles,
} from "@/lib/committee-drive.functions";
import {
  planRenames,
  type DriveEntry,
  type NamedRow,
  type Rename,
  type RenamePlan,
} from "@/lib/drive-names";

const AT_ONCE = 10;
const files = (n: number) => `${n} file${n === 1 ? "" : "s"}`;
const words = (e: unknown, otherwise: string) => (e instanceof Error && e.message) || otherwise;

async function readRows(): Promise<NamedRow[]> {
  const out: NamedRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("committee_resources")
      .select("drive_file_id,title")
      .eq("kind", "pdf")
      .not("drive_file_id", "is", null)
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as NamedRow[]));
    if ((data ?? []).length < 1000) return out;
  }
}

async function readDrive(): Promise<DriveEntry[]> {
  const out: DriveEntry[] = [];
  let page: string | null = null;
  do {
    const next: { files: DriveEntry[]; next: string | null } = await listDriveNames({
      data: { page },
    });
    out.push(...next.files);
    page = next.next;
  } while (page);
  return out;
}

/** Gives the PDFs in Google Drive the titles they have on the website. Nothing changes before the list is approved. */
export function DriveNamesPanel() {
  const [plan, setPlan] = useState<RenamePlan | null>(null);
  const [left, setLeft] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [undoing, setUndoing] = useState<Rename[] | null>(null);
  const stop = useRef(false);

  const chosen = plan?.renames.filter((r) => !left.has(r.fileId)) ?? [];

  async function look() {
    setBusy("Reading the names…");
    setUndoing(null);
    try {
      const [rows, drive] = await Promise.all([readRows(), readDrive()]);
      setPlan(planRenames(rows, drive));
      setLeft(new Set());
    } catch (e) {
      toast.error(words(e, "The names could not be read."));
    } finally {
      setBusy(null);
    }
  }

  async function rename(list: Rename[], done: string) {
    stop.current = false;
    setProblems([]);
    const failed: string[] = [];
    let ok = 0;
    for (let i = 0; i < list.length && !stop.current; i += AT_ONCE) {
      setBusy(`Renaming ${Math.min(i + AT_ONCE, list.length)} of ${list.length}…`);
      const part = list.slice(i, i + AT_ONCE);
      try {
        const res = await renameDriveFiles({
          data: { items: part.map((r) => ({ fileId: r.fileId, name: r.to })) },
        });
        ok += part.length - res.failed.length;
        for (const f of res.failed)
          failed.push(`${part.find((r) => r.fileId === f.fileId)?.from}: ${f.why}`);
      } catch (e) {
        failed.push(words(e, "Google Drive did not answer."));
        // Most likely every other one would fail the same way.
        break;
      }
    }
    setProblems(failed);
    if (ok) toast.success(`${files(ok)} ${done}.`);
    if (failed.length) toast.error("Some files were not renamed.");
    await look();
  }

  async function start() {
    if (!chosen.length) return;
    setBusy("Keeping the old names…");
    try {
      // Without the old names kept, nothing is renamed.
      await keepOldDriveNames({
        data: { names: chosen.map((r) => ({ fileId: r.fileId, name: r.from })) },
      });
    } catch (e) {
      setBusy(null);
      toast.error(`Nothing was renamed: ${words(e, "the old names could not be kept.")}`);
      return;
    }
    await rename(chosen, "renamed");
  }

  async function lookBack() {
    setBusy("Reading the old names…");
    try {
      const [old, drive] = await Promise.all([readOldDriveNames(), readDrive()]);
      const list = drive.flatMap((f) => {
        const name = old.names[f.id];
        return name && name !== f.name ? [{ fileId: f.id, from: f.name, to: name }] : [];
      });
      if (!list.length) toast.message("There are no old names to put back.");
      else setUndoing(list);
    } catch (e) {
      toast.error(words(e, "The old names could not be read."));
    } finally {
      setBusy(null);
    }
  }

  const shown = undoing ?? plan?.renames ?? [];
  return (
    <div className="rounded-2xl bg-card border border-border p-5 space-y-4">
      <div>
        <h2 className="font-bold text-sm text-foreground flex items-center gap-2">
          <FileSignature size={16} aria-hidden="true" /> Name PDFs as on the website
        </h2>
        <p className="text-sm text-muted-foreground mt-1 max-w-xl">
          Students download a PDF with the name it has in Google Drive. This gives each one its
          title on the website. Links keep working, and the old names are kept.
        </p>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        {undoing ? (
          <>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => void rename(undoing, "given the old name back")}
              className="px-4 py-2 rounded-xl text-sm font-bold bg-primary text-primary-foreground disabled:opacity-50"
            >
              Put {files(undoing.length)} back
            </button>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => setUndoing(null)}
              className="px-3 py-2 rounded-xl text-sm font-semibold bg-muted text-foreground disabled:opacity-50"
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            {!!plan?.renames.length && (
              <button
                type="button"
                disabled={!!busy || !chosen.length}
                onClick={() => void start()}
                className="px-4 py-2 rounded-xl text-sm font-bold bg-primary text-primary-foreground disabled:opacity-50"
              >
                Rename {files(chosen.length)}
              </button>
            )}
            <button
              type="button"
              disabled={!!busy}
              onClick={() => void look()}
              className="px-3 py-2 rounded-xl text-sm font-semibold bg-muted text-foreground disabled:opacity-50"
            >
              {plan ? "Read the names again" : "Show the names"}
            </button>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => void lookBack()}
              className="px-3 py-2 rounded-xl text-sm font-semibold text-muted-foreground inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Undo2 size={14} aria-hidden="true" /> Put old names back
            </button>
          </>
        )}
        {busy?.startsWith("Renaming") && (
          <button
            type="button"
            onClick={() => (stop.current = true)}
            className="px-3 py-2 rounded-xl text-sm font-semibold bg-muted text-foreground"
          >
            Stop
          </button>
        )}
        <span role="status" className="text-sm text-muted-foreground">
          {busy ??
            (plan && !undoing
              ? `${files(plan.renames.length)} to rename, ${plan.right} already right`
              : "")}
        </span>
      </div>

      {problems.length > 0 && (
        <ul role="alert" className="text-sm text-destructive space-y-1 max-h-40 overflow-y-auto">
          {problems.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      )}

      {shown.length > 0 && (
        <ul className="max-h-[28rem] overflow-y-auto border-t border-border divide-y divide-border">
          {shown.map((r) => (
            <li key={r.fileId}>
              <label className="flex items-start gap-3 py-2.5 text-sm">
                {!undoing && (
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 shrink-0"
                    checked={!left.has(r.fileId)}
                    disabled={!!busy}
                    onChange={() =>
                      setLeft((old) => {
                        const next = new Set(old);
                        if (!next.delete(r.fileId)) next.add(r.fileId);
                        return next;
                      })
                    }
                  />
                )}
                <span className="min-w-0 grid gap-x-6 flex-1 md:grid-cols-2">
                  <span className="text-muted-foreground break-words">
                    <bdi>{r.from}</bdi>
                  </span>
                  <span className="font-semibold text-foreground break-words">
                    <bdi>{r.to}</bdi>
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}

      {!undoing && !!plan?.blocked.length && (
        <details className="text-sm text-muted-foreground">
          <summary className="cursor-pointer">
            {files(plan.blocked.length)} can't be renamed from here (not in the website's Drive)
          </summary>
          <ul className="mt-2 max-h-40 overflow-y-auto space-y-1">
            {plan.blocked.map((t, i) => (
              <li key={i}>
                <bdi>{t}</bdi>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
