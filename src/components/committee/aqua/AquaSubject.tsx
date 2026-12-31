import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown, ArrowUp, ChevronLeft, Clock, ExternalLink, Eye, FileText, Link as LinkIcon, Loader2, Pencil, Play, Plus, Save, Send, Trash2, Undo2, Upload, Video,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { supabase } from "@/integrations/supabase/client";
import { iconOf } from "@/lib/committee-meta";
import { committeeYearQuery } from "@/lib/committee-queries";
import { useCommitteeRole } from "@/hooks/useCommitteeRole";
import {
  AQUA_MIGRATION, aquaCountsQuery, aquaSubjectInfoQuery, aquaSubjectQuery, ensureAquaCategory, explainAquaError, firstClosed,
  type AquaResource,
} from "@/lib/committee-aqua";
import { uploadFileToDrive, removeDriveFile, type DriveUploadPhase } from "@/lib/committee-drive";
import { touchCommitteeSnapshot } from "@/lib/committee-snapshot-touch";
import { sendAquaToQa } from "@/lib/aqua-review.functions";
import { CommitteeDialog, Field, inputCls, primaryBtn, primaryBtnStyle } from "@/components/committee/Dialog";
import { PdfPreviewModal } from "@/components/committee/PdfPreviewModal";
import { VideoModal } from "@/components/committee/VideoModal";
import { SubjectTag } from "@/components/committee/SubjectTag";
import { LinkedCourses } from "@/components/committee/LinkedCourses";
import { AquaBackdrop, AquaBadge, AquaSetupNotice, OpenToggle, StateChip } from "@/components/committee/aqua/AquaParts";
import { VersionSwitch } from "@/components/committee/aqua/VersionSwitch";
import { useAquaOpen } from "@/components/committee/aqua/useAquaOpen";

/** A PDF a member attaches for QA only (private Drive file). */
type QaExtraFile = { drive_file_id: string; name: string; size: number | null };
const MAX_QA_EXTRAS = 5;

const bySort = (a: AquaResource, b: AquaResource) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.title.localeCompare(b.title);

function fmtSize(bytes?: number | null) {
  if (!bytes) return "";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** One subject in the AQUA version: the AQUA summaries, and (for the committee) the tools to manage them. */
export function AquaSubjectPage({ year, subject }: { year: string; subject: string }) {
  const { canManage } = useCommitteeRole();
  const qc = useQueryClient();
  const aqua = useAquaOpen();
  const { data: info, isLoading: infoLoading } = useQuery(aquaSubjectInfoQuery(subject));
  const { data: yearData } = useQuery(committeeYearQuery(year));
  const { data, isLoading, isError, isFetching, refetch } = useQuery(aquaSubjectQuery(subject));
  const [dialog, setDialog] = useState<{ editing: AquaResource | null } | null>(null);

  const resources = useMemo(() => (data?.resources ?? []).slice().sort(bySort), [data]);
  const Icon = iconOf(info?.icon_key ?? "book");
  const semester = (yearData?.semesters ?? []).find((s: { id: string }) => s.id === info?.semester_id) as { name: string } | undefined;
  const yearName = (yearData?.year as { display_name?: string } | null | undefined)?.display_name ?? "";

  const closed = info
    ? firstClosed(aqua.state, [
        { type: "year", id: info.year_id },
        { type: "semester", id: info.semester_id },
        { type: "module", id: info.module_id },
        { type: "subject", id: info.id },
      ])
    : null;
  const subjectOpen = info ? aqua.isOpen("subject", info.id) : false;
  const blocked = !canManage && !!closed;

  const ancestors = info
    ? [
        info.module_id ? { type: "module" as const, id: info.module_id } : null,
        info.semester_id ? { type: "semester" as const, id: info.semester_id } : null,
        { type: "year" as const, id: info.year_id },
      ]
    : [];

  function refresh() {
    qc.invalidateQueries({ queryKey: ["committee-aqua-subject", subject] });
    qc.invalidateQueries({ queryKey: aquaCountsQuery.queryKey });
    touchCommitteeSnapshot();
  }

  async function persistOrder(next: AquaResource[]) {
    qc.setQueryData(aquaSubjectQuery(subject).queryKey, (prev: typeof data) =>
      prev ? { ...prev, resources: next.map((r, i) => ({ ...r, sort_order: i })) } : prev,
    );
    const results = await Promise.all(
      next.map((r, i) => supabase.from("committee_resources").update({ sort_order: i }).eq("id", r.id)),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) toast.error(failed.error.message);
    refresh();
  }

  async function move(r: AquaResource, dir: -1 | 1) {
    const i = resources.findIndex((x) => x.id === r.id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= resources.length) return;
    const next = resources.slice();
    [next[i], next[j]] = [next[j]!, next[i]!];
    await persistOrder(next);
  }

  async function remove(r: AquaResource) {
    if (!confirm(`Delete "${r.title}"? The file is removed too if no other place uses it.`)) return;
    try {
      let shared = false;
      if (r.drive_file_id) {
        const { count } = await supabase.from("committee_resources").select("id", { count: "exact", head: true }).eq("drive_file_id", r.drive_file_id);
        shared = (count ?? 0) > 1;
        if (!shared) await removeDriveFile(r.drive_file_id);
      } else if (r.file_path) {
        const { count } = await supabase.from("committee_resources").select("id", { count: "exact", head: true }).eq("file_path", r.file_path);
        shared = (count ?? 0) > 1;
        if (!shared) await supabase.storage.from("committee-files").remove([r.file_path]);
      }
      // the private attachments for QA go with it (the row itself is removed by the database)
      const { data: extras } = await (supabase.from as any)("committee_resource_qa_extras").select("files").eq("resource_id", r.id).maybeSingle();
      const { error } = await supabase.from("committee_resources").delete().eq("id", r.id);
      if (error) throw new Error(error.message);
      for (const f of (Array.isArray(extras?.files) ? extras.files : []) as QaExtraFile[]) {
        if (f?.drive_file_id) await removeDriveFile(f.drive_file_id);
      }
      toast.success("Deleted");
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete.");
    }
  }

  return (
    <div className="aqua-theme relative min-h-screen bg-background text-foreground">
      <SiteHeader />
      <AquaBackdrop />

      <main className="relative z-10 mx-auto max-w-4xl px-4 pb-24 pt-16 md:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3 pt-10">
          <Link
            to="/committee/$year"
            params={{ year }}
            search={{ sem: info?.semester_id ?? undefined, mod: info?.module_id ?? undefined }}
            // until the subject is loaded the semester and module are not known: wait, so the button lands on this subject's list and not on the semesters
            aria-disabled={infoLoading}
            onClick={(e) => { if (infoLoading) e.preventDefault(); }}
            className={`inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground ${infoLoading ? "opacity-50" : ""}`}
          >
            <ChevronLeft size={16} /> Back to subjects
          </Link>
          <VersionSwitch />
        </div>

        <header className="aqua-rise relative mt-6 overflow-hidden rounded-3xl border border-primary/25 bg-card p-6 md:p-8">
          <div aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full bg-primary/15 blur-3xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-4">
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
                <Icon size={26} strokeWidth={1.8} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <AquaBadge>AQUA summaries</AquaBadge>
                  <SubjectTag label={info?.tag_label} color={info?.tag_color} />
                </div>
                <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">{info?.name ?? (infoLoading ? "…" : "Subject")}</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {[yearName, semester?.name].filter(Boolean).join(" · ")}
                  {!blocked && resources.length > 0 ? ` · ${resources.length} summar${resources.length === 1 ? "y" : "ies"}` : ""}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
              {info && (canManage ? (
                <OpenToggle
                  open={subjectOpen}
                  busy={aqua.busy("subject", info.id)}
                  onToggle={() => aqua.toggle({ type: "subject", id: info.id }, ancestors, !subjectOpen)}
                />
              ) : (
                <StateChip open={!closed} />
              ))}
              {canManage && (
                <button
                  type="button"
                  onClick={() => setDialog({ editing: null })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
                >
                  <Plus size={15} /> Add summary
                </button>
              )}
            </div>
          </div>
        </header>

        {aqua.state?.missingTable && canManage && (
          <div className="mt-6">
            <AquaSetupNotice migration={AQUA_MIGRATION} />
          </div>
        )}

        {canManage && closed && (
          <div className="mt-6 rounded-xl border border-dashed border-border bg-card/70 px-4 py-3 text-sm text-muted-foreground">
            Students cannot see this subject yet because a {closed.type} above it (or the subject itself) is still{" "}
            <b className="text-foreground">coming soon</b>. Use the switch to open it.
          </div>
        )}

        {!blocked && (
          <div className="mt-8">
            <LinkedCourses subjectId={subject} canManage={canManage} tone="aqua" />
          </div>
        )}

        <div className="mt-2">
          {blocked ? (
            <div className="rounded-3xl border border-dashed border-border bg-card py-20 text-center">
              <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-muted text-muted-foreground">
                <FileText size={24} />
              </div>
              <p className="text-lg font-bold">Coming soon · قريباً</p>
              <p className="mt-2 text-sm text-muted-foreground">The AQUA summaries for this subject are on the way.</p>
            </div>
          ) : isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-20 animate-pulse rounded-2xl bg-card" />
              ))}
            </div>
          ) : isError && !data ? (
            <div className="rounded-3xl border border-dashed border-border bg-card py-16 text-center">
              <p className="font-semibold">Could not load the summaries</p>
              <p className="mt-1 text-sm text-muted-foreground">Check your connection and that you are signed in, then try again.</p>
              <button
                type="button"
                disabled={isFetching}
                onClick={() => void refetch()}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"
              >
                {isFetching && <Loader2 size={14} className="animate-spin" />} Try again
              </button>
            </div>
          ) : resources.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card py-16 text-center">
              <p className="font-semibold">No summaries here yet</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {canManage ? "Press “Add summary” to upload the first one." : "The AQUA team is preparing them."}
              </p>
            </div>
          ) : (
            <ul className="aqua-stagger space-y-3">
              {resources.map((r, i) => (
                <li key={r.id} className="group flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40 sm:flex-nowrap">
                  <KindTile kind={r.kind} />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold leading-snug">{r.title}</div>
                    {r.description && <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{r.description}</p>}
                    {r.file_size ? <div className="mt-0.5 text-[11px] text-muted-foreground">{fmtSize(r.file_size)}</div> : null}
                    {canManage && <ReviewState r={r} onChanged={refresh} />}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <SummaryActions r={r} />
                    {canManage && (
                      <div className="flex items-center gap-1">
                        <IconBtn label="Move up" disabled={i === 0} onClick={() => move(r, -1)}><ArrowUp size={14} /></IconBtn>
                        <IconBtn label="Move down" disabled={i === resources.length - 1} onClick={() => move(r, 1)}><ArrowDown size={14} /></IconBtn>
                        <IconBtn label="Edit" onClick={() => setDialog({ editing: r })}><Pencil size={14} /></IconBtn>
                        <IconBtn label="Delete" danger onClick={() => remove(r)}><Trash2 size={14} /></IconBtn>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>

      {dialog && (
        <SummaryDialog
          subjectId={subject}
          editing={dialog.editing}
          nextOrder={resources.length}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            refresh();
          }}
        />
      )}
    </div>
  );
}

/**
 * Where a summary is in QA, for the committee (students never get these rows).
 * Pending: waiting in Final approval, or not sent yet (then it can be sent again). Returned: QA's reason and report.
 */
function ReviewState({ r, onChanged }: { r: AquaResource; onChanged: () => void }) {
  const [sending, setSending] = useState(false);
  const [opening, setOpening] = useState(false);
  const status = r.review_status ?? "published";
  if (status === "published") return null;

  async function resend() {
    setSending(true);
    try {
      const result = await sendAquaToQa({ data: { resourceId: r.id } });
      if (result.ok) toast.success("Sent to QA");
      else toast.error(result.error);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send it to QA.");
    } finally {
      setSending(false);
      onChanged();
    }
  }

  async function openReport() {
    setOpening(true);
    const tab = window.open("", "_blank");
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Sign in again to open the report.");
      const response = await fetch(`/api/aqua-review-report?id=${encodeURIComponent(r.id)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error(((await response.json().catch(() => ({}))) as { error?: string }).error || "Could not open the report.");
      const url = URL.createObjectURL(await response.blob());
      if (tab) tab.location.href = url;
      else window.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      tab?.close();
      toast.error(e instanceof Error ? e.message : "Could not open the report.");
    } finally {
      setOpening(false);
    }
  }

  const chip = "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold";
  if (status === "returned") {
    return (
      <div className="mt-2 rounded-xl border border-destructive/30 bg-destructive/5 p-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`${chip} bg-destructive/15 text-destructive`}>
            <Undo2 size={12} /> Returned by QA
          </span>
          <span className="text-muted-foreground">Hidden from students. Edit it to fix it: it goes back to QA.</span>
        </div>
        {r.review_reason && <p className="mt-1.5 whitespace-pre-wrap text-foreground">{r.review_reason}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-3 text-muted-foreground">
          {r.review_reviewer && <span>{r.review_reviewer}</span>}
          {r.review_report_drive_id && (
            <button type="button" onClick={openReport} disabled={opening} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline disabled:opacity-60">
              {opening ? <Loader2 size={12} className="animate-spin" /> : <FileText size={12} />} Report PDF
            </button>
          )}
        </div>
      </div>
    );
  }

  const sent = Boolean(r.review_sent_at);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
      <span className={`${chip} bg-amber-500/15 text-amber-700 dark:text-amber-300`}>
        <Clock size={12} /> Pending approval
      </span>
      {sent ? (
        <span className="text-muted-foreground">Waiting for QA · hidden from students</span>
      ) : (
        <>
          <span className="text-destructive">Not sent to QA yet{r.review_send_error ? `: ${r.review_send_error}` : ""}</span>
          <button
            type="button"
            onClick={resend}
            disabled={sending}
            className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 font-semibold hover:bg-muted disabled:opacity-60"
          >
            {sending ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />} Send to QA
          </button>
        </>
      )}
    </div>
  );
}

function KindTile({ kind }: { kind: AquaResource["kind"] }) {
  const Icon = kind === "video" ? Video : kind === "link" ? LinkIcon : FileText;
  return (
    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
      <Icon size={22} strokeWidth={1.8} />
    </div>
  );
}

function IconBtn({
  children,
  label,
  onClick,
  disabled,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`grid h-8 w-8 place-items-center rounded-md border border-border bg-background text-muted-foreground transition-colors disabled:opacity-30 ${
        danger ? "hover:bg-destructive/10 hover:text-destructive" : "hover:bg-muted hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

/** View / save / open / play, depending on what the summary is. */
function SummaryActions({ r }: { r: AquaResource }) {
  const [preview, setPreview] = useState(false);
  const [video, setVideo] = useState<string | null>(null);
  const pill = "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition-opacity hover:opacity-90";

  if (r.kind === "link") {
    return r.url ? (
      <a href={r.url} target="_blank" rel="noopener noreferrer" className={`${pill} bg-primary text-primary-foreground`}>
        Open <ExternalLink size={12} />
      </a>
    ) : null;
  }

  if (r.kind === "video") {
    const src = r.drive_web_link ? r.drive_web_link.replace(/\/view.*$/, "/preview") : r.url;
    return (
      <>
        <button type="button" disabled={!src} onClick={() => src && setVideo(src)} className={`${pill} bg-primary text-primary-foreground disabled:opacity-50`}>
          <Play size={12} /> Play
        </button>
        {video && <VideoModal src={video} title={r.title} openUrl={r.url ?? r.drive_web_link ?? null} onClose={() => setVideo(null)} />}
      </>
    );
  }

  async function save() {
    if (r.drive_download_link) {
      const a = document.createElement("a");
      a.href = r.drive_download_link;
      a.rel = "noopener";
      a.download = `${r.title}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    if (r.file_path) {
      const { data, error } = await supabase.storage.from("committee-files").createSignedUrl(r.file_path, 3600, { download: `${r.title}.pdf` });
      if (error || !data?.signedUrl) return void toast.error(error?.message ?? "Could not open this file.");
      window.location.href = data.signedUrl;
    }
  }

  const canOpen = Boolean(r.drive_web_link || r.file_path || r.url);
  return (
    <>
      {canOpen && r.allow_preview !== false && (
        <button type="button" onClick={() => setPreview(true)} className={`${pill} bg-primary text-primary-foreground`}>
          <Eye size={12} /> View
        </button>
      )}
      {(r.drive_download_link || r.file_path) && (
        <button type="button" onClick={save} className={`${pill} border border-border bg-background text-foreground hover:bg-muted`}>
          <Save size={12} /> Save
        </button>
      )}
      {preview && (
        <PdfPreviewModal title={r.title} filePath={r.file_path} driveWebLink={r.drive_web_link ?? null} url={r.url} onClose={() => setPreview(false)} />
      )}
    </>
  );
}

function SummaryDialog({
  subjectId,
  editing,
  nextOrder,
  onClose,
  onSaved,
}: {
  subjectId: string;
  editing: AquaResource | null;
  nextOrder: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [kind, setKind] = useState<"pdf" | "link" | "video">(editing && editing.kind !== "folder" ? editing.kind : "pdf");
  const [title, setTitle] = useState(editing?.title ?? "");
  const [description, setDescription] = useState(editing?.description ?? "");
  const [url, setUrl] = useState(editing?.url ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [pct, setPct] = useState<number | null>(null);
  const [phase, setPhase] = useState<DriveUploadPhase>("uploading");
  const [err, setErr] = useState<string | null>(null);

  // For QA only: a note and extra PDFs that help QA check the summary (never shown to students, deleted on approval)
  const extrasQuery = useQuery({
    queryKey: ["aqua-qa-extras", editing?.id ?? ""],
    enabled: Boolean(editing?.id),
    queryFn: async () => {
      const { data } = await (supabase.from as any)("committee_resource_qa_extras")
        .select("note, files")
        .eq("resource_id", editing!.id)
        .maybeSingle();
      return { note: String(data?.note ?? ""), files: (Array.isArray(data?.files) ? data.files : []) as QaExtraFile[] };
    },
  });
  const [qaNote, setQaNote] = useState<string | null>(null);
  const [keptExtras, setKeptExtras] = useState<QaExtraFile[] | null>(null);
  const [newExtras, setNewExtras] = useState<File[]>([]);
  const savedNote = extrasQuery.data?.note ?? "";
  const savedExtras = extrasQuery.data?.files ?? [];
  const note = qaNote ?? savedNote;
  const kept = keptExtras ?? savedExtras;
  const extrasChanged = note.trim() !== savedNote.trim() || kept.length !== savedExtras.length || newExtras.length > 0;
  const contentChanged =
    !editing ||
    title.trim() !== editing.title ||
    (description.trim() || null) !== (editing.description || null) ||
    (kind !== "pdf" && (url.trim() || null) !== (editing.url || null)) ||
    kind !== editing.kind ||
    Boolean(file);
  // attachments travel with a review: new summaries, ones waiting for QA or returned, and ones being changed now
  const showExtras = !editing || (editing.review_status ?? "published") !== "published" || contentChanged;

  const kinds = [
    { k: "pdf" as const, label: "PDF", icon: <FileText size={18} /> },
    { k: "video" as const, label: "Video", icon: <Video size={18} /> },
    { k: "link" as const, label: "Link", icon: <LinkIcon size={18} /> },
  ];

  async function save() {
    if (!title.trim()) return void toast.error("Title required");
    if (kind === "link" && !url.trim()) return void toast.error("URL required");
    if (kind === "pdf" && !editing && !file) return void toast.error("Pick a PDF file");
    if (kind === "video" && !editing && !file && !url.trim()) return void toast.error("Provide a video URL or upload a file");
    if (file && file.size > 1024 * 1024 * 1024) return void toast.error("File is over 1 GB");

    setSaving(true);
    setErr(null);
    let drive: Awaited<ReturnType<typeof uploadFileToDrive>> | null = null;
    try {
      const categoryId = await ensureAquaCategory(subjectId);
      if ((kind === "pdf" || kind === "video") && file) {
        setPct(0);
        setPhase("uploading");
        drive = await uploadFileToDrive(file, { categoryId, fileName: file.name, onProgress: setPct, onPhase: setPhase });
      }
      const driveFields = drive
        ? {
            storage_provider: "drive",
            drive_file_id: drive.fileId,
            drive_web_link: drive.webViewLink,
            drive_download_link: drive.downloadLink,
            file_size: drive.size,
            file_path: null,
          }
        : {};
      const base = {
        title: title.trim(),
        kind,
        description: description.trim() || null,
        url: kind === "pdf" ? null : url.trim() || null,
      };
      const query = (supabase.from("committee_resources") as any);
      const { data: saved, error } = editing
        ? await query.update({ ...base, ...driveFields }).eq("id", editing.id).select("id, review_status, review_sent_at").maybeSingle()
        : await query
            .insert({ ...base, ...driveFields, category_id: categoryId, parent_resource_id: null, sort_order: nextOrder })
            .select("id, review_status, review_sent_at")
            .single();
      if (error) {
        if (drive?.fileId) await removeDriveFile(drive.fileId);
        throw new Error(explainAquaError(error));
      }
      // the file this one replaced is not needed any more (unless another place still uses it)
      if (drive && editing?.drive_file_id) {
        const { count } = await supabase.from("committee_resources").select("id", { count: "exact", head: true }).eq("drive_file_id", editing.drive_file_id);
        if ((count ?? 0) === 0) await removeDriveFile(editing.drive_file_id);
      }
      // The attachments for QA: upload the new PDFs to the private folder, then save the note and the list.
      if (saved?.id && showExtras && extrasChanged) {
        const uploaded: QaExtraFile[] = [];
        for (const [i, extra] of newExtras.entries()) {
          setPct(0);
          setPhase("uploading");
          toast.message(`Uploading attachment ${i + 1} of ${newExtras.length} for QA`);
          const up = await uploadFileToDrive(extra, {
            categoryId,
            fileName: extra.name,
            privateQa: true,
            onProgress: setPct,
            onPhase: setPhase,
          });
          uploaded.push({ drive_file_id: up.fileId, name: extra.name, size: extra.size });
        }
        const { error: extrasError } = await (supabase.from as any)("committee_resource_qa_extras").upsert(
          { resource_id: saved.id, note: note.trim().slice(0, 4000), files: [...kept, ...uploaded], updated_at: new Date().toISOString() },
          { onConflict: "resource_id" },
        );
        if (extrasError) {
          for (const f of uploaded) await removeDriveFile(f.drive_file_id);
          throw new Error(`The summary is saved, but the attachments for QA were not: ${extrasError.message}`);
        }
        // the attachments taken off the list are not needed any more
        const keptIds = new Set(kept.map((f) => f.drive_file_id));
        for (const f of savedExtras) if (!keptIds.has(f.drive_file_id)) await removeDriveFile(f.drive_file_id);
      }

      // A new or changed summary waits for QA (the database marks it pending): send it to Final approval now
      // (again, if only its attachments changed). Students are told about it when QA approves it.
      if (saved?.review_status === "pending" && (!saved.review_sent_at || (showExtras && extrasChanged))) {
        setPhase("finalizing");
        const sent = await sendAquaToQa({ data: { resourceId: saved.id } }).catch((e: unknown) => ({
          ok: false as const,
          error: e instanceof Error ? e.message : "Could not reach QA.",
        }));
        if (sent.ok) toast.success(editing ? "Saved and sent to QA again" : "Sent to QA for approval");
        else toast.warning(`Saved, but not sent to QA yet: ${sent.error}. Use “Send to QA” on the summary.`);
      } else {
        toast.success(editing ? "Updated" : "Summary added");
      }
      onSaved();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not save.";
      setErr(msg);
      toast.error(msg);
      setPct(null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <CommitteeDialog tone="aqua" title={editing ? `Edit ${editing.title}` : "Add AQUA summary"} onClose={onClose}>
      <Field label="Type">
        <div className="grid grid-cols-3 gap-2">
          {kinds.map(({ k, label, icon }) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`flex flex-col items-center gap-1 rounded-xl border-2 p-3 text-xs font-black uppercase tracking-wider transition-all ${
                kind === k ? "border-primary bg-primary/10 text-primary" : "border-border bg-card text-muted-foreground hover:border-primary/30"
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>
      </Field>

      <Field label="Title">
        <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Hip bone: full summary" />
      </Field>
      <Field label="Short description (optional)">
        <textarea className={`${inputCls} min-h-[70px]`} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>

      {kind !== "pdf" && (
        <Field label={kind === "video" ? "Video link (or upload a file below)" : "Link"}>
          <input className={inputCls} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
        </Field>
      )}

      {kind !== "link" && (
        <Field label={editing ? "Replace the file (optional)" : kind === "pdf" ? "PDF file" : "Video file (optional)"}>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border bg-background px-3 py-3 text-sm text-muted-foreground hover:border-primary/50">
            <Upload size={16} className="text-primary" />
            <span className="truncate">{file ? file.name : "Choose a file…"}</span>
            <input
              type="file"
              className="hidden"
              accept={kind === "video" ? "video/*" : "application/pdf,.pdf"}
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setFile(f);
                if (f && !title.trim()) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim());
              }}
            />
          </label>
        </Field>
      )}

      {saving && pct !== null && (
        <div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {phase === "uploading" ? "Uploading" : phase === "recovering" ? "Reconnecting" : phase === "finalizing" ? "Finishing" : "Saving"} · {pct}%
          </p>
        </div>
      )}
      {showExtras && (
        <div className="space-y-2 rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 p-3">
          <div>
            <p className="text-sm font-bold">For QA only (optional)</p>
            <p className="text-[11px] text-muted-foreground">
              A note and extra PDFs to help QA check it. Students never see them, and they are deleted once QA approves.
            </p>
          </div>
          <textarea
            className={`${inputCls} min-h-[60px]`}
            value={note}
            maxLength={4000}
            onChange={(e) => setQaNote(e.target.value)}
            placeholder="e.g. Pages 3–5 follow the lecture slides; the source book is attached"
          />
          {(kept.length > 0 || newExtras.length > 0) && (
            <ul className="space-y-1 text-xs">
              {kept.map((f) => (
                <li key={f.drive_file_id} className="flex items-center gap-2 rounded-md bg-background px-2 py-1.5">
                  <FileText size={13} className="shrink-0 text-primary" />
                  <span className="min-w-0 flex-1 truncate">{f.name}</span>
                  <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setKeptExtras(kept.filter((x) => x !== f))} className="text-muted-foreground hover:text-destructive">
                    <Trash2 size={13} />
                  </button>
                </li>
              ))}
              {newExtras.map((f, i) => (
                <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-md bg-background px-2 py-1.5">
                  <Upload size={13} className="shrink-0 text-primary" />
                  <span className="min-w-0 flex-1 truncate">{f.name}</span>
                  <span className="text-muted-foreground">{fmtSize(f.size)}</span>
                  <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setNewExtras(newExtras.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-destructive">
                    <Trash2 size={13} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {kept.length + newExtras.length < MAX_QA_EXTRAS && (
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border bg-background px-3 py-2 text-xs text-muted-foreground hover:border-primary/50">
              <Plus size={14} className="text-primary" />
              Add a PDF for QA ({kept.length + newExtras.length}/{MAX_QA_EXTRAS})
              <input
                type="file"
                multiple
                className="hidden"
                accept="application/pdf,.pdf"
                onChange={(e) => {
                  const picked = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  const tooBig = picked.find((f) => f.size > 80 * 1024 * 1024);
                  if (tooBig) toast.error(`${tooBig.name} is over 80 MB`);
                  const ok = picked.filter((f) => f.size <= 80 * 1024 * 1024);
                  setNewExtras([...newExtras, ...ok].slice(0, MAX_QA_EXTRAS - kept.length));
                }}
              />
            </label>
          )}
        </div>
      )}

      {err && <p className="text-sm text-destructive">{err}</p>}
      <p className="text-xs text-muted-foreground">
        {editing
          ? "Changing it sends it to QA again: students cannot see it until QA approves."
          : "It goes to QA for approval. Students see it once QA approves it."}
      </p>

      <button
        type="button"
        onClick={save}
        disabled={saving}
        className={primaryBtn}
        style={{ background: "linear-gradient(135deg, var(--primary), var(--primary-deep))", color: "var(--primary-foreground)" }}
      >
        {saving && <Loader2 size={15} className="animate-spin" />}
        {editing ? "Save changes" : "Add summary"}
      </button>
    </CommitteeDialog>
  );
}