import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FolderInput,
  FolderPlus,
  FolderX,
  Loader2,
  Pencil,
  Play,
  Plus,
  Send,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { committeeYearQuery } from "@/lib/committee-queries";
import { useCommitteeRole } from "@/hooks/useCommitteeRole";
import {
  AQUA_MIGRATION,
  aquaCountsQuery,
  aquaSubjectInfoQuery,
  aquaSubjectQuery,
  ensureAquaCategory,
  explainAquaError,
  firstClosed,
  type AquaResource,
} from "@/lib/committee-aqua";
import {
  nameDriveFile,
  removeDriveFile,
  uploadFileToDrive,
  type DriveUploadPhase,
} from "@/lib/committee-drive";
import { driveNameFor } from "@/lib/drive-names";
import { touchCommitteeSnapshot } from "@/lib/committee-snapshot-touch";
import { sendAquaToQa } from "@/lib/aqua-review.functions";
import {
  CommitteeDialog,
  Field,
  inputCls,
  primaryBtn,
  primaryBtnStyle,
} from "@/components/committee/Dialog";
import { FileLine, KindPicker, KINDS } from "@/components/committee/files";
import { PdfPreviewModal } from "@/components/committee/PdfPreviewModal";
import { VideoModal } from "@/components/committee/VideoModal";
import { SubjectTag } from "@/components/committee/SubjectTag";
import {
  CommitteeShell,
  count,
  IconButton,
  listed,
  Note,
  Tools,
  Waiting,
  Way,
} from "@/components/committee/parts";
import { SubjectTop } from "@/components/committee/SubjectTop";
import { AquaSetupNotice, OpenToggle } from "@/components/committee/aqua/AquaParts";
import { VersionSwitch } from "@/components/committee/aqua/VersionSwitch";
import {
  deleteSections,
  groupSummaries,
  MoveDialog,
  SectionDialog,
} from "@/components/committee/aqua/AquaSections";
import { useAquaOpen } from "@/components/committee/aqua/useAquaOpen";

/** A PDF a member attaches for QA only (private Drive file). */
type QaExtraFile = { drive_file_id: string; name: string; size: number | null };
const MAX_QA_EXTRAS = 5;

const bySort = (a: AquaResource, b: AquaResource) =>
  (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.title.localeCompare(b.title);

function fmtSize(bytes?: number | null) {
  if (!bytes) return "";
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** One subject in the AQUA version: the AQUA summaries, and (for the committee) the tools to manage them. */
export function AquaSubjectPage({ year, subject }: { year: string; subject: string }) {
  const { canManage, isAdmin } = useCommitteeRole();
  const qc = useQueryClient();
  const aqua = useAquaOpen();
  const { data: info, isLoading: infoLoading } = useQuery(aquaSubjectInfoQuery(subject));
  const { data: yearData } = useQuery(committeeYearQuery(year));
  const { data, isLoading, isError, isFetching, refetch } = useQuery(aquaSubjectQuery(subject));
  const [dialog, setDialog] = useState<{ editing: AquaResource | null } | null>(null);

  const [sectionDialog, setSectionDialog] = useState<{ editing: AquaResource | null } | null>(null);
  const [turningOff, setTurningOff] = useState(false);
  const [moving, setMoving] = useState<AquaResource | null>(null);
  /** the section that is open: one of them, "other" for what is in none, or null for all of them */
  const [picked, setPicked] = useState<string | null>(null);

  const resources = useMemo(() => (data?.resources ?? []).slice().sort(bySort), [data]);
  const sections = useMemo(() => (data?.sections ?? []).slice().sort(bySort), [data]);
  const groups = useMemo(
    () =>
      // students are not shown a section that has nothing for them
      groupSummaries(sections, resources).filter((g) => canManage || g.items.length > 0),
    [sections, resources, canManage],
  );
  const sorted = sections.length > 0 && groups.some((g) => g.id);
  const open = groups.find((g) => (g.id ?? "other") === picked) ?? null;
  const shown = open ? [open] : groups;
  const semester = (yearData?.semesters ?? []).find(
    (s: { id: string }) => s.id === info?.semester_id,
  ) as { name: string } | undefined;
  const yearName =
    (yearData?.year as { display_name?: string } | null | undefined)?.display_name ?? "";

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
      next.map((r, i) =>
        supabase.from("committee_resources").update({ sort_order: i }).eq("id", r.id),
      ),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) toast.error(failed.error.message);
    refresh();
  }

  async function move(r: AquaResource, dir: -1 | 1) {
    // it changes places with its neighbour in the same section
    const near = groups.find((g) => g.items.some((x) => x.id === r.id))?.items ?? [];
    const other = near[near.findIndex((x) => x.id === r.id) + dir];
    if (!other) return;
    const i = resources.findIndex((x) => x.id === r.id);
    const j = resources.findIndex((x) => x.id === other.id);
    const next = resources.slice();
    [next[i], next[j]] = [next[j]!, next[i]!];
    await persistOrder(next);
  }

  async function moveSection(id: string, dir: -1 | 1) {
    const i = sections.findIndex((s) => s.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= sections.length) return;
    const next = sections.slice();
    [next[i], next[j]] = [next[j]!, next[i]!];
    qc.setQueryData(aquaSubjectQuery(subject).queryKey, (prev: typeof data) =>
      prev ? { ...prev, sections: next.map((s, k) => ({ ...s, sort_order: k })) } : prev,
    );
    const results = await Promise.all(
      next.map((s, k) =>
        supabase.from("committee_resources").update({ sort_order: k }).eq("id", s.id),
      ),
    );
    const failed = results.find((r) => r.error);
    if (failed?.error) toast.error(failed.error.message);
    refresh();
  }

  async function removeSection(s: AquaResource) {
    if (!confirm(`Delete the section "${s.title}"? Its summaries stay in this subject.`)) return;
    try {
      await deleteSections([s]);
      toast.success("Section deleted. Its summaries are still here.");
      setPicked(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not delete the section.");
    }
    refresh();
  }

  /** All the summaries go back to one list, and the sections are deleted. Only an admin is offered this. */
  async function turnOffSections() {
    if (
      !confirm(
        `Turn off sections in this subject? All ${count(resources.length, "summary", "summaries")} go back to one list, and ${count(sections.length, "section")} will be deleted. No summary is deleted.`,
      )
    )
      return;
    setTurningOff(true);
    try {
      await deleteSections(sections);
      toast.success("Sections are off. All the summaries are in one list.");
      setPicked(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not turn off the sections.");
    } finally {
      setTurningOff(false);
    }
    refresh();
  }

  async function remove(r: AquaResource) {
    if (!confirm(`Delete "${r.title}"? The file is removed too if no other place uses it.`)) return;
    try {
      let shared = false;
      if (r.drive_file_id) {
        const { count } = await supabase
          .from("committee_resources")
          .select("id", { count: "exact", head: true })
          .eq("drive_file_id", r.drive_file_id);
        shared = (count ?? 0) > 1;
        if (!shared) await removeDriveFile(r.drive_file_id);
      } else if (r.file_path) {
        const { count } = await supabase
          .from("committee_resources")
          .select("id", { count: "exact", head: true })
          .eq("file_path", r.file_path);
        shared = (count ?? 0) > 1;
        if (!shared) await supabase.storage.from("committee-files").remove([r.file_path]);
      }
      // the private attachments for QA go with it (the row itself is removed by the database)
      const { data: extras } = await (supabase.from as any)("committee_resource_qa_extras")
        .select("files")
        .eq("resource_id", r.id)
        .maybeSingle();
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

  const list = (items: AquaResource[]) => (
    <div className="cm-files">
      {items.map((r, i) => (
        <div key={r.id} className="cm-item">
          <FileLine
            kind={r.kind}
            title={r.title}
            text={
              <>
                <span>{KINDS[r.kind].label}</span>
                {!!r.file_size && <span>{fmtSize(r.file_size)}</span>}
                {r.description && (
                  <span>
                    <bdi>{r.description}</bdi>
                  </span>
                )}
              </>
            }
          >
            <SummaryActions r={r} />
            {canManage && (
              <>
                <IconButton
                  icon={ArrowUp}
                  label="Move up"
                  disabled={i === 0}
                  onClick={() => move(r, -1)}
                />
                <IconButton
                  icon={ArrowDown}
                  label="Move down"
                  disabled={i === items.length - 1}
                  onClick={() => move(r, 1)}
                />
                {sections.length > 0 && (
                  <IconButton
                    icon={FolderInput}
                    label="Move to another section"
                    onClick={() => setMoving(r)}
                  />
                )}
                <IconButton icon={Pencil} label="Edit" onClick={() => setDialog({ editing: r })} />
                <IconButton icon={Trash2} label="Delete" danger onClick={() => remove(r)} />
              </>
            )}
          </FileLine>
          {canManage && <ReviewState r={r} onChanged={refresh} />}
        </div>
      ))}
    </div>
  );

  return (
    <CommitteeShell side="aqua">
      <Way end={<VersionSwitch />}>
        <Link
          to="/committee/$year"
          params={{ year }}
          search={{ sem: info?.semester_id ?? undefined, mod: info?.module_id ?? undefined }}
          viewTransition
          // until the subject is loaded the semester and module are not known: wait, so the button lands on this subject's list and not on the semesters
          aria-disabled={infoLoading}
          onClick={(e) => {
            if (infoLoading) e.preventDefault();
          }}
          className="cm-back"
        >
          <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
          All subjects
        </Link>
      </Way>

      <SubjectTop
        id={subject}
        name={info?.name ?? (infoLoading ? "…" : "Subject")}
        year={Number(year)}
        image={info?.image_url}
        icon={info?.icon_key ?? "book"}
        light={!info || subjectOpen}
        text={listed(
          yearName,
          semester?.name,
          !blocked && resources.length > 0 && count(resources.length, "summary", "summaries"),
        )}
        tag={<SubjectTag label={info?.tag_label} color={info?.tag_color} />}
      />

      {canManage && info && (
        <Tools>
          <button type="button" onClick={() => setDialog({ editing: null })} className="cm-btn">
            <Plus size={17} aria-hidden="true" /> Add summary
          </button>
          <button
            type="button"
            onClick={() => setSectionDialog({ editing: null })}
            className="cm-btn"
          >
            <FolderPlus size={17} aria-hidden="true" /> Add section
          </button>
          {isAdmin && sections.length > 0 && (
            <button
              type="button"
              disabled={turningOff}
              onClick={turnOffSections}
              className="cm-btn"
            >
              {turningOff ? (
                <Loader2 size={17} className="animate-spin" aria-hidden="true" />
              ) : (
                <FolderX size={17} aria-hidden="true" />
              )}
              Turn off sections
            </button>
          )}
          <OpenToggle
            open={subjectOpen}
            busy={aqua.busy("subject", info.id)}
            onToggle={() => aqua.toggle({ type: "subject", id: info.id }, ancestors, !subjectOpen)}
          />
          {closed && (
            <p>
              Students cannot see this subject yet because{" "}
              {closed.type === "subject" ? "it" : `the ${closed.type} above it`} is still coming
              soon.
            </p>
          )}
        </Tools>
      )}
      {aqua.state?.missingTable && canManage && <AquaSetupNotice migration={AQUA_MIGRATION} />}

      {blocked ? (
        <Note
          closed
          title="Coming soon"
          text="The AQUA summaries for this subject are on the way."
        />
      ) : (
        <>
          <section className="cm-sec" aria-labelledby="cm-summaries-title">
            <h2 id="cm-summaries-title">Summaries</h2>
            {isLoading ? (
              <Waiting as="cm-files" n={4} />
            ) : isError && !data ? (
              <Note
                title="The summaries could not be loaded."
                text="Check your connection and that you are signed in, then try again."
              >
                <button
                  type="button"
                  disabled={isFetching}
                  onClick={() => void refetch()}
                  className="cm-btn"
                >
                  {isFetching && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                  Try again
                </button>
              </Note>
            ) : resources.length === 0 && !(canManage && sections.length > 0) ? (
              <Note
                title="No summaries here yet."
                text={
                  canManage
                    ? "Press Add summary to upload the first one."
                    : "The AQUA team is preparing them."
                }
              />
            ) : (
              <div className={sorted ? "cm-inside" : undefined}>
                {sorted && (
                  <nav className="cm-tabs" aria-label="Sections">
                    <button type="button" aria-pressed={!open} onClick={() => setPicked(null)}>
                      All summaries
                    </button>
                    {groups.map((g) => (
                      <button
                        key={g.id ?? "other"}
                        type="button"
                        aria-pressed={open === g}
                        onClick={() => setPicked(g.id ?? "other")}
                      >
                        <bdi>{g.title}</bdi>
                      </button>
                    ))}
                  </nav>
                )}
                <div>
                  {shown.map((g) => {
                    const at = sections.findIndex((s) => s.id === g.id);
                    const section = sections[at];
                    return (
                      <div key={g.id ?? "other"} className="cm-group">
                        {sorted && (
                          <div className="cm-files-top">
                            <b>
                              <bdi>{g.title}</bdi>
                            </b>
                            {canManage && section && (
                              <>
                                <IconButton
                                  icon={ArrowUp}
                                  label="Move section up"
                                  disabled={at === 0}
                                  onClick={() => moveSection(section.id, -1)}
                                />
                                <IconButton
                                  icon={ArrowDown}
                                  label="Move section down"
                                  disabled={at === sections.length - 1}
                                  onClick={() => moveSection(section.id, 1)}
                                />
                                <IconButton
                                  icon={Pencil}
                                  label="Edit section: its name and its summaries"
                                  onClick={() => setSectionDialog({ editing: section })}
                                />
                                <IconButton
                                  icon={Trash2}
                                  label="Delete section (its summaries stay)"
                                  danger
                                  onClick={() => removeSection(section)}
                                />
                              </>
                            )}
                          </div>
                        )}
                        {g.items.length > 0 ? (
                          list(g.items)
                        ) : (
                          <p className="cm-small">
                            Nothing in this section yet. Students don't see it until it has a
                            summary.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </>
      )}

      {dialog && (
        <SummaryDialog
          subjectId={subject}
          editing={dialog.editing}
          nextOrder={resources.length}
          sections={sections}
          section={
            dialog.editing ? (dialog.editing.parent_resource_id ?? null) : (open?.id ?? null)
          }
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null);
            refresh();
          }}
        />
      )}
      {moving && (
        <MoveDialog
          summary={moving}
          sections={sections}
          onClose={() => setMoving(null)}
          onSaved={() => {
            setMoving(null);
            refresh();
          }}
        />
      )}
      {sectionDialog && (
        <SectionDialog
          subjectId={subject}
          editing={sectionDialog.editing}
          sections={sections}
          resources={resources}
          onClose={() => setSectionDialog(null)}
          onSaved={() => {
            setSectionDialog(null);
            refresh();
          }}
        />
      )}
    </CommitteeShell>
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
      if (!response.ok)
        throw new Error(
          ((await response.json().catch(() => ({}))) as { error?: string }).error ||
            "Could not open the report.",
        );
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

  if (status === "returned") {
    return (
      <div className="cm-review">
        <p>
          <span className="cm-tag" data-color="rose">
            <Undo2 size={14} aria-hidden="true" /> Returned by QA
          </span>
          Hidden from students. Edit it to fix it: it goes back to QA.
        </p>
        {r.review_reason && <blockquote>{r.review_reason}</blockquote>}
        <p>
          {r.review_reviewer}
          {r.review_report_drive_id && (
            <button type="button" onClick={openReport} disabled={opening} className="cm-btn">
              {opening ? (
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <FileText size={16} aria-hidden="true" />
              )}
              Report PDF
            </button>
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="cm-review">
      <p>
        <span className="cm-tag" data-color="amber">
          <Clock size={14} aria-hidden="true" /> Pending approval
        </span>
        {r.review_sent_at ? (
          "Waiting for QA, hidden from students."
        ) : (
          <>
            Not sent to QA yet{r.review_send_error ? `: ${r.review_send_error}` : ""}
            <button type="button" onClick={resend} disabled={sending} className="cm-btn">
              {sending ? (
                <Loader2 size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <Send size={16} aria-hidden="true" />
              )}
              Send to QA
            </button>
          </>
        )}
      </p>
    </div>
  );
}

/** View / save / open / play, depending on what the summary is. */
function SummaryActions({ r }: { r: AquaResource }) {
  const [preview, setPreview] = useState(false);
  const [video, setVideo] = useState<string | null>(null);

  if (r.kind === "link") {
    return r.url ? (
      <a href={r.url} target="_blank" rel="noopener noreferrer" className="cm-btn">
        Open <ExternalLink size={16} aria-hidden="true" />
      </a>
    ) : null;
  }

  if (r.kind === "video") {
    const src = r.drive_web_link ? r.drive_web_link.replace(/\/view.*$/, "/preview") : r.url;
    return (
      <>
        <button
          type="button"
          disabled={!src}
          onClick={() => src && setVideo(src)}
          className="cm-btn"
        >
          <Play size={16} aria-hidden="true" /> Play
        </button>
        {video && (
          <VideoModal
            src={video}
            title={r.title}
            openUrl={r.url ?? r.drive_web_link ?? null}
            onClose={() => setVideo(null)}
          />
        )}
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
      const { data, error } = await supabase.storage
        .from("committee-files")
        .createSignedUrl(r.file_path, 3600, { download: `${r.title}.pdf` });
      if (error || !data?.signedUrl)
        return void toast.error(error?.message ?? "Could not open this file.");
      window.location.href = data.signedUrl;
    }
  }

  const canOpen = Boolean(r.drive_web_link || r.file_path || r.url);
  return (
    <>
      {canOpen && r.allow_preview !== false && (
        <button type="button" onClick={() => setPreview(true)} className="cm-btn" aria-label="View">
          <Eye size={16} aria-hidden="true" /> <span className="cm-wide">View</span>
        </button>
      )}
      {(r.drive_download_link || r.file_path) && (
        <button type="button" onClick={save} className="cm-btn" aria-label="Save">
          <Download size={16} aria-hidden="true" /> <span className="cm-wide">Save</span>
        </button>
      )}
      {preview && (
        <PdfPreviewModal
          title={r.title}
          filePath={r.file_path}
          driveWebLink={r.drive_web_link ?? null}
          url={r.url}
          onClose={() => setPreview(false)}
        />
      )}
    </>
  );
}

function SummaryDialog({
  subjectId,
  editing,
  nextOrder,
  sections,
  section: savedSection,
  onClose,
  onSaved,
}: {
  subjectId: string;
  editing: AquaResource | null;
  nextOrder: number;
  sections: AquaResource[];
  /** the section it is in, or is being added to */
  section: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [kind, setKind] = useState<"pdf" | "link" | "video">(
    editing && editing.kind !== "folder" ? editing.kind : "pdf",
  );
  const [title, setTitle] = useState(editing?.title ?? "");
  const [section, setSection] = useState(
    sections.some((s) => s.id === savedSection) ? (savedSection ?? "") : "",
  );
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
      return {
        note: String(data?.note ?? ""),
        files: (Array.isArray(data?.files) ? data.files : []) as QaExtraFile[],
      };
    },
  });
  const [qaNote, setQaNote] = useState<string | null>(null);
  const [keptExtras, setKeptExtras] = useState<QaExtraFile[] | null>(null);
  const [newExtras, setNewExtras] = useState<File[]>([]);
  const savedNote = extrasQuery.data?.note ?? "";
  const savedExtras = extrasQuery.data?.files ?? [];
  const note = qaNote ?? savedNote;
  const kept = keptExtras ?? savedExtras;
  const extrasChanged =
    note.trim() !== savedNote.trim() || kept.length !== savedExtras.length || newExtras.length > 0;
  const contentChanged =
    !editing ||
    title.trim() !== editing.title ||
    (description.trim() || null) !== (editing.description || null) ||
    (kind !== "pdf" && (url.trim() || null) !== (editing.url || null)) ||
    kind !== editing.kind ||
    Boolean(file);
  // attachments travel with a review: new summaries, ones waiting for QA or returned, and ones being changed now
  const showExtras =
    !editing || (editing.review_status ?? "published") !== "published" || contentChanged;

  async function save() {
    if (!title.trim()) return void toast.error("Title required");
    if (kind === "link" && !url.trim()) return void toast.error("URL required");
    if (kind === "pdf" && !editing && !file) return void toast.error("Pick a PDF file");
    if (kind === "video" && !editing && !file && !url.trim())
      return void toast.error("Provide a video URL or upload a file");
    if (file && file.size > 1024 * 1024 * 1024) return void toast.error("File is over 1 GB");

    setSaving(true);
    setErr(null);
    let drive: Awaited<ReturnType<typeof uploadFileToDrive>> | null = null;
    try {
      const categoryId = await ensureAquaCategory(subjectId);
      if ((kind === "pdf" || kind === "video") && file) {
        setPct(0);
        setPhase("uploading");
        drive = await uploadFileToDrive(file, {
          categoryId,
          fileName: driveNameFor(title, file.name),
          onProgress: setPct,
          onPhase: setPhase,
        });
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
        parent_resource_id: section || null,
      };
      const query = supabase.from("committee_resources") as any;
      const { data: saved, error } = editing
        ? await query
            .update({ ...base, ...driveFields })
            .eq("id", editing.id)
            .select("id, review_status, review_sent_at")
            .maybeSingle()
        : await query
            .insert({
              ...base,
              ...driveFields,
              category_id: categoryId,
              sort_order: nextOrder,
            })
            .select("id, review_status, review_sent_at")
            .single();
      if (error) {
        if (drive?.fileId) await removeDriveFile(drive.fileId);
        throw new Error(explainAquaError(error));
      }
      if (editing?.drive_file_id && !drive && title.trim() !== editing.title)
        void nameDriveFile(editing.id);
      // the file this one replaced is not needed any more (unless another place still uses it)
      if (drive && editing?.drive_file_id) {
        const { count } = await supabase
          .from("committee_resources")
          .select("id", { count: "exact", head: true })
          .eq("drive_file_id", editing.drive_file_id);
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
        const { error: extrasError } = await (supabase.from as any)(
          "committee_resource_qa_extras",
        ).upsert(
          {
            resource_id: saved.id,
            note: note.trim().slice(0, 4000),
            files: [...kept, ...uploaded],
            updated_at: new Date().toISOString(),
          },
          { onConflict: "resource_id" },
        );
        if (extrasError) {
          for (const f of uploaded) await removeDriveFile(f.drive_file_id);
          throw new Error(
            `The summary is saved, but the attachments for QA were not: ${extrasError.message}`,
          );
        }
        // the attachments taken off the list are not needed any more
        const keptIds = new Set(kept.map((f) => f.drive_file_id));
        for (const f of savedExtras)
          if (!keptIds.has(f.drive_file_id)) await removeDriveFile(f.drive_file_id);
      }

      // A new or changed summary waits for QA (the database marks it pending): send it to Final approval now
      // (again, if only its attachments changed). Students are told about it when QA approves it.
      if (
        saved?.review_status === "pending" &&
        (!saved.review_sent_at || (showExtras && extrasChanged))
      ) {
        setPhase("finalizing");
        const sent = await sendAquaToQa({ data: { resourceId: saved.id } }).catch((e: unknown) => ({
          ok: false as const,
          error: e instanceof Error ? e.message : "Could not reach QA.",
        }));
        if (sent.ok)
          toast.success(editing ? "Saved and sent to QA again" : "Sent to QA for approval");
        else
          toast.warning(
            `Saved, but not sent to QA yet: ${sent.error}. Use “Send to QA” on the summary.`,
          );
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
    <CommitteeDialog
      title={editing ? `Edit ${editing.title}` : "Add AQUA summary"}
      onClose={onClose}
    >
      <Field group label="Type">
        <KindPicker
          kinds={[{ k: "pdf" }, { k: "video" }, { k: "link" }]}
          value={kind}
          onChange={setKind}
        />
      </Field>

      <Field label="Title">
        <input
          className={inputCls}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Hip bone: full summary"
        />
      </Field>
      <Field label="Short description (optional)">
        <textarea
          className={inputCls}
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>

      {sections.length > 0 && (
        <Field label="Section">
          <select className={inputCls} value={section} onChange={(e) => setSection(e.target.value)}>
            <option value="">No section</option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </Field>
      )}

      {kind !== "pdf" && (
        <Field label={kind === "video" ? "Video link (or upload a file below)" : "Link"}>
          <input
            className={inputCls}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://"
          />
        </Field>
      )}

      {kind !== "link" && (
        <Field
          label={
            editing
              ? "Replace the file (optional)"
              : kind === "pdf"
                ? "PDF file"
                : "Video file (optional)"
          }
        >
          <label className="cm-drop cm-drop-line">
            <Upload size={18} aria-hidden="true" />
            <b>{file ? file.name : "Choose a file…"}</b>
            <input
              type="file"
              className="hidden"
              accept={kind === "video" ? "video/*" : "application/pdf,.pdf"}
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setFile(f);
                if (f && !title.trim())
                  setTitle(
                    f.name
                      .replace(/\.[^.]+$/, "")
                      .replace(/[_-]+/g, " ")
                      .trim(),
                  );
              }}
            />
          </label>
        </Field>
      )}

      {saving && pct !== null && (
        <div className="cm-progress">
          <div>
            <div style={{ width: `${pct}%` }} />
          </div>
          <p className="cm-small">
            {phase === "uploading"
              ? "Uploading"
              : phase === "recovering"
                ? "Reconnecting"
                : phase === "finalizing"
                  ? "Finishing"
                  : "Saving"}{" "}
            {pct}%
          </p>
        </div>
      )}
      {showExtras && (
        <div className="cm-box cm-stack">
          <div>
            <b>For QA only (optional)</b>
            <p className="cm-small">
              A note and extra PDFs to help QA check it. Students never see them, and they are
              deleted once QA approves.
            </p>
          </div>
          <textarea
            className={inputCls}
            rows={3}
            value={note}
            maxLength={4000}
            onChange={(e) => setQaNote(e.target.value)}
            placeholder="e.g. Pages 3–5 follow the lecture slides; the source book is attached"
          />
          {(kept.length > 0 || newExtras.length > 0) && (
            <ul className="cm-picked">
              {kept.map((f) => (
                <li key={f.drive_file_id}>
                  <FileText size={17} aria-hidden="true" />
                  <span>{f.name}</span>
                  <IconButton
                    icon={Trash2}
                    label={`Remove ${f.name}`}
                    danger
                    onClick={() => setKeptExtras(kept.filter((x) => x !== f))}
                  />
                </li>
              ))}
              {newExtras.map((f, i) => (
                <li key={`${f.name}-${i}`}>
                  <Upload size={17} aria-hidden="true" />
                  <span>{f.name}</span>
                  <small>{fmtSize(f.size)}</small>
                  <IconButton
                    icon={Trash2}
                    label={`Remove ${f.name}`}
                    danger
                    onClick={() => setNewExtras(newExtras.filter((_, j) => j !== i))}
                  />
                </li>
              ))}
            </ul>
          )}
          {kept.length + newExtras.length < MAX_QA_EXTRAS && (
            <label className="cm-drop cm-drop-line">
              <Plus size={18} aria-hidden="true" />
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

      {err && <p className="cm-error">{err}</p>}
      <p className="cm-small">
        {editing
          ? "Changing it sends it to QA again: students cannot see it until QA approves. Changing only its section does not."
          : "It goes to QA for approval. Students see it once QA approves it."}
      </p>

      <button
        type="button"
        onClick={save}
        disabled={saving}
        className={primaryBtn}
        style={primaryBtnStyle}
      >
        {saving && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
        {editing ? "Save changes" : "Add summary"}
      </button>
    </CommitteeDialog>
  );
}
