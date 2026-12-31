import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderOpen,
  Library,
  ListChecks,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { IconButton } from "@/components/committee/parts";
import {
  CommitteeDialog,
  Field,
  inputCls,
  primaryBtn,
  primaryBtnStyle,
} from "@/components/committee/Dialog";
import { useCommitteeLibrary, type LibraryFile } from "@/components/committee/ExistingFilePicker";
import { touchCommitteeSnapshot } from "@/lib/committee-snapshot-touch";

export type BestSource = {
  id: string;
  subject_id: string;
  title: string;
  kind: string;
  rating: number;
  note: string | null;
  url: string | null;
  resource_id: string | null;
  is_top: boolean;
  sort_order: number;
};

const KINDS = [
  { key: "book", label: "Book", Icon: BookOpen },
  { key: "video", label: "Video", Icon: Video },
  { key: "notes", label: "Lecture notes", Icon: NotebookPen },
  { key: "qbank", label: "Question bank", Icon: ListChecks },
  { key: "other", label: "Other", Icon: Library },
] as const;

const kindOf = (k: string) => KINDS.find((x) => x.key === k) ?? KINDS[4];

function Stars({ value }: { value: number }) {
  return (
    <span className="cm-stars" role="img" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={16} data-on={n <= value || undefined} aria-hidden="true" />
      ))}
    </span>
  );
}

export function BestSources({
  subjectId,
  canManage,
  enabled,
}: {
  subjectId: string;
  canManage: boolean;
  enabled: boolean;
}) {
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<BestSource | "new" | null>(null);

  const { data } = useQuery({
    queryKey: ["committee-best-sources", subjectId],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("committee_best_sources")
        .select("id, subject_id, title, kind, rating, note, url, resource_id, is_top, sort_order")
        .eq("subject_id", subjectId)
        .order("sort_order");
      if (error) throw error;
      return (rows ?? []) as BestSource[];
    },
    enabled: enabled || canManage,
    staleTime: 5 * 60_000,
  });

  const items = useMemo(
    () =>
      (data ?? [])
        .slice()
        .sort((a, b) => Number(b.is_top) - Number(a.is_top) || a.sort_order - b.sort_order),
    [data],
  );

  const hasLinked = items.some((i) => !!i.resource_id);
  const { data: library } = useCommitteeLibrary(hasLinked);
  const libMap = useMemo(() => new Map((library ?? []).map((f) => [f.id, f] as const)), [library]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["committee-best-sources", subjectId] });
    touchCommitteeSnapshot();
  };

  const toggle = useMutation({
    mutationFn: async (next: boolean) => {
      const { error } = await supabase
        .from("committee_subjects")
        .update({ best_sources_enabled: next })
        .eq("id", subjectId);
      if (error) throw error;
      return next;
    },
    onSuccess: (next) => {
      qc.invalidateQueries({ queryKey: ["committee-subject", subjectId] });
      touchCommitteeSnapshot();
      toast.success(next ? "Best sources is now visible" : "Best sources hidden");
    },
    onError: (e: { message?: string }) => toast.error(e.message ?? "Could not save"),
  });

  async function move(item: BestSource, dir: -1 | 1) {
    const list = (data ?? []).slice().sort((a, b) => a.sort_order - b.sort_order);
    const idx = list.findIndex((i) => i.id === item.id);
    const other = list[idx + dir];
    if (!other) return;
    await Promise.all([
      supabase
        .from("committee_best_sources")
        .update({ sort_order: other.sort_order })
        .eq("id", item.id),
      supabase
        .from("committee_best_sources")
        .update({ sort_order: item.sort_order })
        .eq("id", other.id),
    ]);
    refresh();
  }

  async function del(item: BestSource) {
    if (!confirm(`Remove "${item.title}" from the best sources?`)) return;
    const { error } = await supabase.from("committee_best_sources").delete().eq("id", item.id);
    if (error) return toast.error(error.message);
    toast.success("Removed");
    refresh();
  }

  if (!enabled && !canManage) return null;
  const button = canManage && (
    <button
      type="button"
      onClick={() => toggle.mutate(!enabled)}
      disabled={toggle.isPending}
      className="cm-btn"
    >
      {enabled ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
      {enabled ? "Turn off" : "Turn on"}
    </button>
  );
  if (!enabled && canManage && items.length === 0) {
    return (
      <div className="cm-off">
        <p>
          <b>Best sources of study</b> Turn it on to list what previously passed students recommend.
        </p>
        {button}
      </div>
    );
  }

  return (
    <section className="cm-sec" aria-labelledby="cm-best-title">
      <div className="cm-sec-top">
        <div>
          <h2 id="cm-best-title">Best sources of study</h2>
          <p>
            Based on previously passed students
            {!enabled && canManage && ". Hidden from students right now."}
          </p>
        </div>
        {canManage && (
          <div className="cm-row">
            {button}
            <button type="button" onClick={() => setDialog("new")} className="cm-btn">
              <Plus size={17} aria-hidden="true" /> Add source
            </button>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <p className="cm-small">No sources added yet.</p>
      ) : (
        <ul className="cm-best">
          {items.map((s, i) => {
            const { Icon, label } = kindOf(s.kind);
            const file = s.resource_id ? libMap.get(s.resource_id) : undefined;
            return (
              <li key={s.id} data-top={s.is_top || undefined}>
                <Icon className="cm-kind" size={24} strokeWidth={1.7} aria-hidden="true" />
                <div>
                  {s.is_top && <span className="cm-tag">Top pick</span>}
                  <h3>
                    <bdi>{s.title}</bdi>
                  </h3>
                  <p className="cm-best-facts">
                    {label}
                    <Stars value={s.rating} />
                  </p>
                  {s.note && <p>{s.note}</p>}
                  {file ? (
                    <LibraryLink file={file} />
                  ) : (
                    s.url && (
                      <a href={s.url} target="_blank" rel="noopener noreferrer" className="cm-go">
                        Open source
                        <ExternalLink size={16} strokeWidth={2.2} aria-hidden="true" />
                      </a>
                    )
                  )}
                  {canManage && (
                    <div className="cm-row">
                      <IconButton
                        icon={ArrowUp}
                        label="Move up"
                        disabled={i === 0}
                        onClick={() => move(s, -1)}
                      />
                      <IconButton
                        icon={ArrowDown}
                        label="Move down"
                        disabled={i === items.length - 1}
                        onClick={() => move(s, 1)}
                      />
                      <IconButton icon={Pencil} label="Edit source" onClick={() => setDialog(s)} />
                      <IconButton
                        icon={Trash2}
                        label="Delete source"
                        danger
                        onClick={() => del(s)}
                      />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {dialog && (
        <SourceDialog
          existing={dialog === "new" ? null : dialog}
          subjectId={subjectId}
          nextOrder={items.length ? Math.max(...items.map((i) => i.sort_order)) + 1 : 0}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            refresh();
          }}
        />
      )}
    </section>
  );
}

function SourceDialog({
  existing,
  subjectId,
  nextOrder,
  onClose,
  onSaved,
}: {
  existing: BestSource | null;
  subjectId: string;
  nextOrder: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(existing?.title ?? "");
  const [kind, setKind] = useState(existing?.kind ?? "book");
  const [rating, setRating] = useState(existing?.rating ?? 5);
  const [note, setNote] = useState(existing?.note ?? "");
  const [url, setUrl] = useState(existing?.url ?? "");
  const [isTop, setIsTop] = useState(existing?.is_top ?? false);
  const [resourceId, setResourceId] = useState<string | null>(existing?.resource_id ?? null);
  const [mode, setMode] = useState<"library" | "manual">(
    existing ? (existing.resource_id ? "library" : "manual") : "library",
  );
  const [q, setQ] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: library, isLoading: loadingLib } = useCommitteeLibrary(mode === "library");
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const all = library ?? [];
    if (!needle) return all.slice(0, 200);
    return all
      .filter(
        (f) => f.title.toLowerCase().includes(needle) || f.path.toLowerCase().includes(needle),
      )
      .slice(0, 200);
  }, [library, q]);
  const picked = useMemo(
    () => (resourceId ? ((library ?? []).find((f) => f.id === resourceId) ?? null) : null),
    [library, resourceId],
  );

  function pick(f: LibraryFile) {
    setResourceId(f.id);
    setTitle(f.title);
    setKind(f.kind === "video" ? "video" : "notes");
    setUrl("");
  }

  async function save() {
    if (mode === "library" && !resourceId) return toast.error("Pick a file from the committee");
    if (!title.trim()) return toast.error("Source name is required");
    setSaving(true);
    const payload = {
      title: title.trim(),
      kind,
      rating,
      note: note.trim() || null,
      url: mode === "library" ? null : url.trim() || null,
      resource_id: mode === "library" ? resourceId : null,
      is_top: isTop,
    };
    const { error } = existing
      ? await supabase.from("committee_best_sources").update(payload).eq("id", existing.id)
      : await supabase
          .from("committee_best_sources")
          .insert({ ...payload, subject_id: subjectId, sort_order: nextOrder });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(existing ? "Source updated" : "Source added");
    onSaved();
  }

  return (
    <CommitteeDialog title={existing ? "Edit source" : "Add best source"} onClose={onClose}>
      <div className="cm-switch" role="group" aria-label="Where the source is">
        {(
          [
            ["library", "From the committee"],
            ["manual", "Write it manually"],
          ] as const
        ).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)}>
            {label}
          </button>
        ))}
      </div>

      {mode === "library" ? (
        <Field label="File already in the committee">
          <div className="relative mb-2">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by title or location…"
              className={`${inputCls} pl-9 pr-8`}
            />
            {q && (
              <button
                type="button"
                onClick={() => setQ("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <div className="max-h-[240px] overflow-y-auto rounded-xl border border-border divide-y divide-border">
            {loadingLib ? (
              <div className="p-4 text-sm text-muted-foreground">Loading library…</div>
            ) : list.length === 0 ? (
              <div className="p-4 text-sm text-muted-foreground">No stored files match.</div>
            ) : (
              list.map((f) => {
                const on = resourceId === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => pick(f)}
                    className={`flex w-full min-h-12 items-center gap-3 p-2.5 text-left ${
                      on ? "bg-primary/10" : "hover:bg-muted"
                    }`}
                  >
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                        on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {on ? (
                        <Check size={15} />
                      ) : f.kind === "video" ? (
                        <Video size={15} />
                      ) : (
                        <FileText size={15} />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{f.title}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {f.path}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
          {picked && (
            <p className="mt-1.5 truncate text-[11px] text-muted-foreground">
              Selected: {picked.title} · {picked.path}
            </p>
          )}
        </Field>
      ) : null}

      <Field label={mode === "library" ? "Shown name" : "Source name"}>
        <input
          className={inputCls}
          value={title}
          placeholder="e.g. Robbins & Cotran"
          onChange={(e) => setTitle(e.target.value)}
        />
      </Field>
      <Field label="Type">
        <select className={inputCls} value={kind} onChange={(e) => setKind(e.target.value)}>
          {KINDS.map((k) => (
            <option key={k.key} value={k.key}>
              {k.label}
            </option>
          ))}
        </select>
      </Field>
      <Field group label="Students' rating">
        <div className="cm-stars cm-rate">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} stars`}>
              <Star size={24} data-on={n <= rating || undefined} aria-hidden="true" />
            </button>
          ))}
        </div>
      </Field>
      <Field label="Note (optional)">
        <input
          className={inputCls}
          value={note}
          placeholder="e.g. best for chapters 1–6"
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      {mode === "manual" && (
        <Field label="Link (optional)">
          <input
            className={inputCls}
            value={url}
            placeholder="https://…"
            onChange={(e) => setUrl(e.target.value)}
          />
        </Field>
      )}
      <label className="cm-check">
        <input type="checkbox" checked={isTop} onChange={(e) => setIsTop(e.target.checked)} />
        Mark as top pick
      </label>
      <button onClick={save} disabled={saving} className={primaryBtn} style={primaryBtnStyle}>
        {saving ? "Saving..." : "Save"}
      </button>
    </CommitteeDialog>
  );
}
/** Opens a committee file (Drive preview or stored file) straight from a best-source card. */
function LibraryLink({ file }: { file: LibraryFile }) {
  const [busy, setBusy] = useState(false);

  async function open() {
    const direct = file.drive_web_link ? file.drive_web_link.replace(/\/view$/, "/preview") : null;
    if (direct) {
      window.open(direct, "_blank", "noopener,noreferrer");
      return;
    }
    if (!file.file_path) return;
    const tab = window.open("", "_blank");
    setBusy(true);
    const { data, error } = await supabase.storage
      .from("committee-files")
      .createSignedUrl(file.file_path, 3600);
    setBusy(false);
    if (error || !data?.signedUrl) {
      tab?.close();
      return toast.error(error?.message ?? "Could not open the file");
    }
    if (tab) tab.location.href = data.signedUrl;
    else window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <>
      <button type="button" onClick={open} disabled={busy} className="cm-go">
        {busy ? "Opening…" : "Open file"}
        <FolderOpen size={17} strokeWidth={2.2} aria-hidden="true" />
      </button>
      <p className="cm-small">{file.path}</p>
    </>
  );
}
