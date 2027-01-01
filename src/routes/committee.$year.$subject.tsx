import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { keepPreviousData, queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronRight,
  Copy,
  Download,
  Ellipsis,
  ExternalLink,
  Eye,
  EyeOff,
  Files,
  FileText,
  FolderPlus,
  GripVertical,
  Link2,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  arrayMove,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { supabase } from "@/integrations/supabase/client";
import { autoNotify } from "@/lib/push.functions";
import { useCommitteeRole } from "@/hooks/useCommitteeRole";
import { PdfPreviewModal } from "@/components/committee/PdfPreviewModal";
import { CommitteeAccessNote } from "@/components/committee/CommitteeAccessNote";
import { SubjectTag } from "@/components/committee/SubjectTag";
import {
  CommitteeDialog,
  Field,
  inputCls,
  primaryBtn,
  primaryBtnStyle,
} from "@/components/committee/Dialog";
import {
  ExistingFilePicker,
  CopyToDialog,
  refCounts,
} from "@/components/committee/ExistingFilePicker";
import { CopySectionDialog } from "@/components/committee/CopySectionDialog";
import { FileLine, KindPicker, KINDS } from "@/components/committee/files";
import { BestSources } from "@/components/committee/BestSources";
import {
  CommitteeShell,
  count,
  IconButton,
  listed,
  Note,
  Tools,
  Waiting,
  Way,
  yearLine,
} from "@/components/committee/parts";
import { SubjectTop } from "@/components/committee/SubjectTop";
import {
  nameDriveFile,
  removeDriveFile,
  uploadFileToDrive,
  type DriveUploadPhase,
} from "@/lib/committee-drive";
import { driveNameFor } from "@/lib/drive-names";
import { touchCommitteeSnapshot } from "@/lib/committee-snapshot-touch";
import { VideoModal } from "@/components/committee/VideoModal";
import { useCommitteeVersion } from "@/lib/committee-version";
import { VersionSwitch } from "@/components/committee/aqua/VersionSwitch";
import { AquaSubjectPage } from "@/components/committee/aqua/AquaSubject";

export const Route = createFileRoute("/committee/$year/$subject")({
  // Start reading the subject while the link is hovered / touched (the router preloads on intent), without holding the page back.
  loader: ({ context, params }) => {
    if (typeof window !== "undefined")
      void context.queryClient.prefetchQuery(subjectQueryOptions(params.subject));
  },
  component: SubjectEntry,
});

/** The subject, its categories and all their resources: one round of requests. */
function subjectQueryOptions(subject: string) {
  return queryOptions({
    queryKey: ["committee-subject", subject],
    queryFn: async () => {
      const [{ data: subj }, { data: cats }] = await Promise.all([
        supabase.from("committee_subjects").select("*").eq("id", subject).maybeSingle(),
        // each category comes with its resources, so they no longer wait for the category list
        (supabase.from("committee_categories") as any)
          .select("*, committee_resources(*)")
          .eq("subject_id", subject)
          .neq("section", "aqua")
          .order("sort_order"),
      ]);
      const rows = (cats ?? []) as (Category & { committee_resources?: Resource[] })[];
      return {
        subject: subj,
        categories: rows.map(({ committee_resources: _r, ...c }) => c as Category),
        resources: rows.flatMap((c) => c.committee_resources ?? []).sort(bySort) as Resource[],
      };
    },
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });
}

/** The subject page: university resources, or the AQUA summaries, depending on the switch. */
function SubjectEntry() {
  const { isAqua } = useCommitteeVersion();
  const { year, subject } = useParams({ from: "/committee/$year/$subject" });
  return isAqua ? <AquaSubjectPage year={year} subject={subject} /> : <SubjectPage />;
}

type Category = {
  id: string;
  subject_id: string;
  name: string;
  sort_order: number;
  section: "resources" | "books";
};
type Resource = {
  id: string;
  category_id: string;
  parent_resource_id: string | null;
  title: string;
  kind: "pdf" | "link" | "folder" | "video";
  file_path: string | null;
  url: string | null;
  description: string | null;
  sort_order: number;
  storage_provider?: string | null;
  drive_file_id?: string | null;
  drive_web_link?: string | null;
  drive_download_link?: string | null;
  file_size?: number | null;
  allow_preview?: boolean | null;
};

/** Shared ordering: saved position first, title as a stable tie-break. */
const bySort = (a: Resource, b: Resource) =>
  (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.title.localeCompare(b.title);

function SubjectPage() {
  const { year, subject } = useParams({ from: "/committee/$year/$subject" });
  const { canManage, isAdmin } = useCommitteeRole();
  const qc = useQueryClient();
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [resForm, setResForm] = useState<{
    parent: Resource | null;
    categoryId: string;
    editing: Resource | null;
    defaultKind?: "folder" | "pdf" | "link" | "video";
    presetFile?: File | null;
  } | null>(null);
  const [catForm, setCatForm] = useState<{ editing: Category | null } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [search, setSearch] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const [existingFor, setExistingFor] = useState<{
    categoryId: string;
    parentId: string | null;
  } | null>(null);
  const [copyCat, setCopyCat] = useState<Category | null>(null);
  const [copyRes, setCopyRes] = useState<Resource | null>(null);

  const { data, isLoading } = useQuery({
    ...subjectQueryOptions(subject),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });

  const categories = data?.categories ?? [];
  const fileCount = (data?.resources ?? []).filter((r) => r.kind !== "folder").length;

  /** file_path -> how many library rows use it (across the whole committee). */
  const { data: fileRefs } = useQuery({
    // the whole library's file list is only needed by the people who manage it (delete warnings, "used in N places")
    enabled: canManage,
    queryKey: ["committee-file-refs"],
    queryFn: async () => {
      const { data: rows } = await supabase
        .from("committee_resources")
        .select("file_path, drive_file_id");
      return (rows ?? []) as { file_path: string | null; drive_file_id: string | null }[];
    },
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  });
  const linkCounts = useMemo(() => refCounts((fileRefs ?? []) as never[]), [fileRefs]);

  useEffect(() => {
    if (categories.length === 0) {
      if (activeCategoryId !== null) setActiveCategoryId(null);
      return;
    }
    if (!activeCategoryId || !categories.some((c) => c.id === activeCategoryId)) {
      setActiveCategoryId(categories[0].id);
    }
  }, [categories, activeCategoryId]);

  const subj = data?.subject;

  const activeResources = useMemo(
    () =>
      (data?.resources ?? [])
        .filter((r) => r.category_id === activeCategoryId)
        .slice()
        .sort(bySort),
    [data, activeCategoryId],
  );

  const searchQ = search.trim().toLowerCase();
  const searchResults = useMemo(() => {
    if (!searchQ) return null;
    return (data?.resources ?? [])
      .filter(
        (r) =>
          r.title.toLowerCase().includes(searchQ) ||
          (r.description ?? "").toLowerCase().includes(searchQ),
      )
      .slice()
      .sort(bySort);
  }, [data, searchQ]);

  function invalidate() {
    qc.invalidateQueries({ queryKey: ["committee-subject", subject] });
    touchCommitteeSnapshot();
  }

  async function persistOrder(items: Resource[]) {
    const updates = items.map((item, i) => ({ id: item.id, sort_order: i }));
    qc.setQueryData(["committee-subject", subject], (prev: any) => {
      if (!prev) return prev;
      const map = new Map(updates.map((u) => [u.id, u.sort_order]));
      return {
        ...prev,
        resources: prev.resources.map((x: Resource) =>
          map.has(x.id) ? { ...x, sort_order: map.get(x.id)! } : x,
        ),
      };
    });
    const results = await Promise.all(
      updates.map((u) =>
        supabase.from("committee_resources").update({ sort_order: u.sort_order }).eq("id", u.id),
      ),
    );
    const failed = results.find((r2) => r2.error);
    if (failed?.error) {
      toast.error(failed.error.message);
    }
    invalidate();
  }

  async function moveResource(r: Resource, dir: -1 | 1) {
    const all = data?.resources ?? [];
    const siblings = all
      .filter(
        (x) => x.category_id === r.category_id && x.parent_resource_id === r.parent_resource_id,
      )
      .slice()
      .sort(bySort);
    const idx = siblings.findIndex((x) => x.id === r.id);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) return;
    const next = arrayMove(siblings, idx, swapIdx);
    await persistOrder(next);
  }

  async function handleDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const all = data?.resources ?? [];
    const activeRes = all.find((x) => x.id === active.id);
    const overRes = all.find((x) => x.id === over.id);
    if (!activeRes || !overRes) return;
    if (
      activeRes.category_id !== overRes.category_id ||
      activeRes.parent_resource_id !== overRes.parent_resource_id
    ) {
      return; // only reorder within same sibling group
    }
    const siblings = all
      .filter(
        (x) =>
          x.category_id === activeRes.category_id &&
          x.parent_resource_id === activeRes.parent_resource_id,
      )
      .slice()
      .sort(bySort);
    const oldIdx = siblings.findIndex((x) => x.id === active.id);
    const newIdx = siblings.findIndex((x) => x.id === over.id);
    if (oldIdx < 0 || newIdx < 0) return;
    await persistOrder(arrayMove(siblings, oldIdx, newIdx));
  }

  function askDeleteResource(r: Resource) {
    const driveUses = r.drive_file_id
      ? (fileRefs ?? []).filter((x) => x.drive_file_id === r.drive_file_id).length
      : 0;
    const shared = r.drive_file_id
      ? driveUses > 1
      : r.file_path
        ? (linkCounts.get(r.file_path) ?? 1) > 1
        : false;
    setConfirmState({
      title: `Delete ${r.title}?`,
      message:
        r.kind === "folder"
          ? "This folder and everything inside will be removed."
          : shared
            ? `This file is used in ${r.drive_file_id ? driveUses : linkCounts.get(r.file_path!)} places. Only this copy is removed — the file and the other places stay untouched.`
            : "This item will be permanently removed, including the stored file.",
      onConfirm: async () => {
        if (r.drive_file_id && !shared) {
          await removeDriveFile(r.drive_file_id);
        } else if (r.file_path && !shared) {
          await supabase.storage.from("committee-files").remove([r.file_path]);
        }
        const { error } = await supabase.from("committee_resources").delete().eq("id", r.id);
        if (error) {
          toast.error(error.message);
          return;
        }
        toast.success("Deleted");
        invalidate();
      },
    });
  }

  function askDeleteCategory(c: Category) {
    setConfirmState({
      title: `Delete section "${c.name}"?`,
      message: "Every resource inside this section will be deleted too.",
      onConfirm: async () => {
        const { error } = await supabase.from("committee_categories").delete().eq("id", c.id);
        if (error) {
          toast.error(error.message);
          return;
        }
        toast.success("Section deleted");
        if (activeCategoryId === c.id) setActiveCategoryId(null);
        invalidate();
      },
    });
  }

  const activeCategory = categories.find((c) => c.id === activeCategoryId) ?? null;
  const roots = activeResources.filter((r) => !r.parent_resource_id);
  const closed = !canManage && !!subj?.is_closed;

  return (
    <CommitteeShell side="university">
      <Way end={<VersionSwitch />}>
        <Link
          to="/committee/$year"
          params={{ year }}
          search={{ sem: subj?.semester_id ?? undefined, mod: subj?.module_id ?? undefined }}
          viewTransition
          className="cm-back"
        >
          <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
          {yearLine(Number(year))}
        </Link>
      </Way>

      {closed ? (
        <Note
          closed
          title={(subj?.closed_note ?? "").trim() || "Coming soon"}
          text="This subject is currently closed."
        />
      ) : (
        <>
          <SubjectTop
            id={subject}
            name={subj?.name ?? "Subject"}
            year={Number(year)}
            image={subj?.image_url}
            icon={subj?.icon_key ?? "book"}
            text={listed(yearLine(Number(year)), fileCount > 0 && count(fileCount, "file"))}
            tag={<SubjectTag label={subj?.tag_label} color={subj?.tag_color} />}
          />

          <BestSources
            subjectId={subject}
            canManage={canManage}
            enabled={!!subj?.best_sources_enabled}
          />

          <section className="cm-sec" aria-labelledby="cm-files-title">
            <div className="cm-sec-top">
              <h2 id="cm-files-title">Books and files</h2>
              <div className="cm-search">
                <Search size={19} strokeWidth={2} aria-hidden="true" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search files, folders, links…"
                  aria-label="Search files, folders, links"
                />
                {search && (
                  <button type="button" onClick={() => setSearch("")} aria-label="Clear the search">
                    <X size={18} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {canManage && !searchResults && (
              <Tools>
                {activeCategory && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setResForm({
                          parent: null,
                          categoryId: activeCategory.id,
                          editing: null,
                          defaultKind: "pdf",
                        })
                      }
                      className="cm-btn"
                    >
                      <Plus size={17} aria-hidden="true" /> Add item
                    </button>
                    <button type="button" onClick={() => setBulkOpen(true)} className="cm-btn">
                      <Files size={17} aria-hidden="true" /> Bulk upload
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setResForm({
                          parent: null,
                          categoryId: activeCategory.id,
                          editing: null,
                          defaultKind: "folder",
                        })
                      }
                      className="cm-btn"
                    >
                      <FolderPlus size={17} aria-hidden="true" /> New folder
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExistingFor({ categoryId: activeCategory.id, parentId: null })
                      }
                      className="cm-btn"
                    >
                      <Link2 size={17} aria-hidden="true" /> Add existing file
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setCatForm({ editing: null })}
                  className="cm-btn"
                >
                  <Plus size={17} aria-hidden="true" /> Add section
                </button>
              </Tools>
            )}

            {isLoading ? (
              <Waiting as="cm-files" n={5} />
            ) : searchResults ? (
              <SearchResultsList results={searchResults} categories={categories} />
            ) : categories.length === 0 ? (
              <Note
                title={canManage ? "No sections yet." : "Nothing here yet."}
                text={canManage ? "Press Add section to start." : "Content will appear here soon."}
              />
            ) : (
              <div className="cm-inside">
                <nav className="cm-tabs" aria-label="Sections">
                  {categories.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={activeCategoryId === c.id}
                      onClick={() => setActiveCategoryId(c.id)}
                    >
                      <bdi>{c.name}</bdi>
                    </button>
                  ))}
                </nav>
                <div className="cm-files">
                  {canManage && activeCategory && (
                    <div className="cm-files-top">
                      <b>
                        <bdi>{activeCategory.name}</bdi>
                      </b>
                      {isAdmin && (
                        <IconButton
                          icon={Download}
                          label="Download section (admin only: its folders and files, as one .zip)"
                          onClick={() => downloadSectionZip(activeCategory.id, activeCategory.name)}
                        />
                      )}
                      <IconButton
                        icon={Pencil}
                        label="Rename section"
                        onClick={() => setCatForm({ editing: activeCategory })}
                      />
                      <IconButton
                        icon={Copy}
                        label="Copy section to another subject"
                        onClick={() => setCopyCat(activeCategory)}
                      />
                      <IconButton
                        icon={Trash2}
                        label="Delete section"
                        danger
                        onClick={() => askDeleteCategory(activeCategory)}
                      />
                    </div>
                  )}
                  {activeCategoryId && roots.length > 0 ? (
                    <DraggableResourceList
                      items={roots}
                      all={activeResources}
                      canManage={canManage}
                      onAddChild={(parent) =>
                        setResForm({
                          parent,
                          categoryId: activeCategoryId,
                          editing: null,
                          defaultKind: "pdf",
                        })
                      }
                      onEdit={(res) =>
                        setResForm({
                          parent: null,
                          categoryId: activeCategoryId,
                          editing: res,
                          defaultKind: res.kind,
                        })
                      }
                      onDelete={askDeleteResource}
                      onMove={moveResource}
                      onDragEnd={handleDragEnd}
                      onCopy={setCopyRes}
                      onAddExisting={(parent) =>
                        setExistingFor({
                          categoryId: activeCategoryId,
                          parentId: parent?.id ?? null,
                        })
                      }
                      linkCounts={linkCounts}
                    />
                  ) : (
                    <Note
                      title="Empty section"
                      text={
                        canManage
                          ? "Press Add item to upload a PDF, add a link or create a folder."
                          : "Content will appear here soon."
                      }
                    />
                  )}
                </div>
              </div>
            )}
          </section>
          <CommitteeAccessNote />
        </>
      )}

      {resForm && (
        <ResourceForm
          form={resForm}
          onClose={() => setResForm(null)}
          onSaved={() => {
            setResForm(null);
            invalidate();
          }}
        />
      )}
      {catForm && (
        <CategoryForm
          subjectId={subject}
          section="resources"
          category={catForm.editing}
          nextSort={(categories[categories.length - 1]?.sort_order ?? 0) + 1}
          onClose={() => setCatForm(null)}
          onSaved={() => {
            setCatForm(null);
            invalidate();
          }}
        />
      )}
      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          message={confirmState.message}
          onCancel={() => setConfirmState(null)}
          onConfirm={async () => {
            const fn = confirmState.onConfirm;
            setConfirmState(null);
            await fn();
          }}
        />
      )}
      {bulkOpen && activeCategoryId && (
        <BulkUpload
          categoryId={activeCategoryId}
          nextSort={
            activeResources.length
              ? Math.max(...activeResources.map((r) => r.sort_order ?? 0)) + 1
              : 0
          }
          folders={activeResources.filter((r) => r.kind === "folder")}
          allResources={activeResources}
          onClose={() => setBulkOpen(false)}
          onSaved={() => {
            setBulkOpen(false);
            invalidate();
          }}
        />
      )}
      {existingFor && (
        <ExistingFilePicker
          categoryId={existingFor.categoryId}
          parentResourceId={existingFor.parentId}
          nextSort={
            activeResources.length
              ? Math.max(...activeResources.map((r) => r.sort_order ?? 0)) + 1
              : 0
          }
          onClose={() => setExistingFor(null)}
          onSaved={() => {
            setExistingFor(null);
            invalidate();
          }}
        />
      )}
      {copyRes && (
        <CopyToDialog
          resource={copyRes as any}
          onClose={() => setCopyRes(null)}
          onSaved={() => {
            setCopyRes(null);
            invalidate();
          }}
        />
      )}
      {copyCat && (
        <CopySectionDialog
          category={copyCat as any}
          onClose={() => setCopyCat(null)}
          onSaved={() => {
            setCopyCat(null);
            invalidate();
          }}
        />
      )}
    </CommitteeShell>
  );
}

function ConfirmDialog({
  title,
  message,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <CommitteeDialog title={title} onClose={onCancel}>
      <p>{message}</p>
      <div className="cm-row">
        <button type="button" onClick={onCancel} className="cm-btn">
          Cancel
        </button>
        <button
          type="button"
          onClick={async () => {
            setBusy(true);
            try {
              await onConfirm();
            } finally {
              setBusy(false);
            }
          }}
          disabled={busy}
          className="cm-btn cm-danger"
        >
          {busy ? "Deleting..." : "Delete"}
        </button>
      </div>
    </CommitteeDialog>
  );
}

// ============== DRAGGABLE LIST (top-level siblings) ==============
function DraggableResourceList({
  items,
  all,
  canManage,
  onAddChild,
  onEdit,
  onDelete,
  onMove,
  onDragEnd,
  onCopy,
  onAddExisting,
  linkCounts,
}: {
  items: Resource[];
  all: Resource[];
  canManage: boolean;
  onAddChild: (parent: Resource) => void;
  onEdit: (r: Resource) => void;
  onDelete: (r: Resource) => void;
  onMove: (r: Resource, dir: -1 | 1) => void | Promise<void>;
  onDragEnd: (e: DragEndEvent) => void;
  onCopy: (r: Resource) => void;
  onAddExisting: (parent: Resource | null) => void;
  linkCounts: Map<string, number>;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (!canManage) {
    return (
      <>
        {items.map((r) => (
          <ResourceNode
            key={r.id}
            resource={r}
            all={all}
            canManage={canManage}
            onAddChild={onAddChild}
            onEdit={onEdit}
            onDelete={onDelete}
            onMove={onMove}
            onCopy={onCopy}
            onAddExisting={onAddExisting}
            linkCounts={linkCounts}
            depth={0}
          />
        ))}
      </>
    );
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div>
          {items.map((r) => (
            <SortableResourceNode
              key={r.id}
              resource={r}
              all={all}
              canManage={canManage}
              onAddChild={onAddChild}
              onEdit={onEdit}
              onDelete={onDelete}
              onMove={onMove}
              onCopy={onCopy}
              onAddExisting={onAddExisting}
              linkCounts={linkCounts}
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function SortableResourceNode(props: {
  resource: Resource;
  all: Resource[];
  canManage: boolean;
  onAddChild: (parent: Resource) => void;
  onEdit: (r: Resource) => void;
  onDelete: (r: Resource) => void;
  onMove: (r: Resource, dir: -1 | 1) => void | Promise<void>;
  onCopy: (r: Resource) => void;
  onAddExisting: (parent: Resource | null) => void;
  linkCounts: Map<string, number>;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: props.resource.id,
  });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 20 : undefined,
  };
  return (
    <div ref={setNodeRef} style={style}>
      <ResourceNode
        {...props}
        depth={0}
        dragHandle={
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="cm-icon cm-grab"
            aria-label="Drag to reorder"
          >
            <GripVertical size={17} aria-hidden="true" />
          </button>
        }
      />
    </div>
  );
}

function ResourceNode({
  resource,
  all,
  canManage,
  onAddChild,
  onEdit,
  onDelete,
  onMove,
  onCopy,
  onAddExisting,
  linkCounts,
  depth,
  dragHandle,
}: {
  resource: Resource;
  all: Resource[];
  canManage: boolean;
  onAddChild: (parent: Resource) => void;
  onEdit: (r: Resource) => void;
  onDelete: (r: Resource) => void;
  onMove: (r: Resource, dir: -1 | 1) => void | Promise<void>;
  onCopy: (r: Resource) => void;
  onAddExisting: (parent: Resource | null) => void;
  linkCounts: Map<string, number>;
  depth: number;
  dragHandle?: React.ReactNode;
}) {
  const [open, setOpen] = useState(depth === 0 ? false : true);
  const [tools, setTools] = useState(false);
  const isFolder = resource.kind === "folder";
  const qc = useQueryClient();
  const children = all
    .filter((r) => r.parent_resource_id === resource.id)
    .slice()
    .sort(bySort);
  const hidden = resource.allow_preview === false;

  async function togglePreview() {
    const { error } = await (supabase.from as any)("committee_resources")
      .update({ allow_preview: hidden })
      .eq("id", resource.id);
    if (error) toast.error(error.message);
    else {
      toast.success(hidden ? "View button shown" : "View button hidden");
      qc.invalidateQueries({ queryKey: ["committee-subject"] });
    }
  }

  return (
    <div className="cm-item">
      <FileLine
        kind={resource.kind}
        open={open}
        title={resource.title}
        text={
          <Facts
            resource={resource}
            items={children.length}
            uses={resource.file_path ? (linkCounts.get(resource.file_path) ?? 1) : 1}
          />
        }
        onPress={isFolder ? () => setOpen((v) => !v) : undefined}
      >
        <ResourceAction resource={resource} />
        {canManage && (
          <>
            {dragHandle}
            <IconButton icon={Pencil} label="Edit" onClick={() => onEdit(resource)} />
            <IconButton
              icon={tools ? X : Ellipsis}
              label={tools ? "Close the tools" : "More tools"}
              aria-expanded={tools}
              onClick={() => setTools((v) => !v)}
            />
          </>
        )}
        {isFolder && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="cm-icon cm-turn"
            aria-label={open ? "Close the folder" : "Open the folder"}
            data-open={open || undefined}
          >
            <ChevronRight size={20} strokeWidth={2.2} aria-hidden="true" />
          </button>
        )}
      </FileLine>
      {canManage && tools && (
        <div className="cm-file-tools">
          <button type="button" className="cm-btn" onClick={() => onMove(resource, -1)}>
            <ArrowUp size={16} aria-hidden="true" /> Move up
          </button>
          <button type="button" className="cm-btn" onClick={() => onMove(resource, 1)}>
            <ArrowDown size={16} aria-hidden="true" /> Move down
          </button>
          {isFolder ? (
            <>
              <button type="button" className="cm-btn" onClick={() => onAddChild(resource)}>
                <Plus size={16} aria-hidden="true" /> Add inside
              </button>
              <button type="button" className="cm-btn" onClick={() => onAddExisting(resource)}>
                <Link2 size={16} aria-hidden="true" /> Add existing file inside
              </button>
            </>
          ) : (
            <>
              {resource.kind === "pdf" && (
                <button type="button" className="cm-btn" onClick={togglePreview}>
                  {hidden ? (
                    <Eye size={16} aria-hidden="true" />
                  ) : (
                    <EyeOff size={16} aria-hidden="true" />
                  )}
                  {hidden ? "Show View button" : "Hide View button"}
                </button>
              )}
              <button type="button" className="cm-btn" onClick={() => onCopy(resource)}>
                <Copy size={16} aria-hidden="true" /> Copy to another section
              </button>
            </>
          )}
          <button type="button" className="cm-btn cm-danger" onClick={() => onDelete(resource)}>
            <Trash2 size={16} aria-hidden="true" /> Delete
          </button>
        </div>
      )}
      {isFolder && open && (
        <div className="cm-folder">
          {children.length === 0 ? (
            <p className="cm-small">
              Empty folder.{canManage ? " Use Add inside, in its tools, to put items in it." : ""}
            </p>
          ) : (
            children.map((c) => (
              <ResourceNode
                key={c.id}
                resource={c}
                all={all}
                canManage={canManage}
                onAddChild={onAddChild}
                onEdit={onEdit}
                onDelete={onDelete}
                onMove={onMove}
                onCopy={onCopy}
                onAddExisting={onAddExisting}
                linkCounts={linkCounts}
                depth={depth + 1}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

/** The small line under a name: its kind, then its description, or where a link leads. */
function Facts({ resource: r, items, uses }: { resource: Resource; items: number; uses: number }) {
  const more =
    r.description || ((r.kind === "link" || r.kind === "video") && r.url ? safeHost(r.url) : "");
  return (
    <>
      <span>{r.kind === "folder" ? count(items, "item") : KINDS[r.kind].label}</span>
      {more && (
        <span>
          <bdi>{more}</bdi>
        </span>
      )}
      {uses > 1 && (
        <span title="This file is stored once and linked in several sections">
          used in {uses} places
        </span>
      )}
    </>
  );
}

function safeHost(u: string) {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
}

/**
 * Drive links saved before the speed fix lack `confirm=t`, so Google served an
 * interstitial page first. Normalise at read time — no data migration needed.
 */
function fastDriveLink(link: string) {
  if (!/drive\.usercontent\.google\.com/.test(link)) return link;
  return /[?&]confirm=/.test(link) ? link : `${link}${link.includes("?") ? "&" : "?"}confirm=t`;
}

/** Starts the download in place instead of opening a Drive tab. */
function triggerDownload(url: string, filename: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.replace(/[/\\?%*:|"<>]/g, "-");
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/** Downloads a signed URL while reporting progress (0-100, or null when size is unknown). */
async function downloadWithProgress(
  url: string,
  filename: string,
  onProgress: (pct: number | null) => void,
) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const totalHeader = res.headers.get("content-length");
  const total = totalHeader ? parseInt(totalHeader, 10) : 0;
  let blob: Blob;
  if (res.body && total > 0) {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    onProgress(0);
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        received += value.length;
        onProgress(Math.min(99, Math.round((received / total) * 100)));
      }
    }
    blob = new Blob(chunks as BlobPart[], {
      type: res.headers.get("content-type") ?? "application/pdf",
    });
  } else {
    onProgress(null);
    blob = await res.blob();
  }
  onProgress(100);
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objUrl;
  a.download = filename.replace(/[/\\?%*:|"<>]/g, "-");
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
}

// ============== ACTION BUTTONS (per kind) ==============
function ResourceAction({ resource }: { resource: Resource }) {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  if (resource.kind === "video") {
    const src = resource.drive_web_link
      ? resource.drive_web_link.replace(/\/view$/, "/preview")
      : (resource.url ?? null);
    return (
      <>
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (src) setVideoSrc(src);
          }}
          disabled={!src}
          className="cm-btn"
        >
          <Play size={16} aria-hidden="true" /> Play
        </button>
        {videoSrc && (
          <VideoModal
            src={videoSrc}
            title={resource.title}
            openUrl={resource.url ?? resource.drive_web_link ?? null}
            onClose={() => setVideoSrc(null)}
          />
        )}
      </>
    );
  }

  if (resource.kind === "link" && resource.url) {
    return (
      <a href={resource.url} target="_blank" rel="noopener noreferrer" className="cm-btn">
        Open <ExternalLink size={16} aria-hidden="true" />
      </a>
    );
  }

  const canPreview =
    resource.kind === "pdf" &&
    resource.allow_preview !== false &&
    Boolean(resource.drive_web_link || resource.file_path || resource.url);

  const viewButton = canPreview ? (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setPreviewOpen(true);
      }}
      className="cm-btn"
      aria-label="View PDF"
    >
      <Eye size={16} aria-hidden="true" /> <span className="cm-wide">View</span>
    </button>
  ) : null;

  const previewModal =
    canPreview && previewOpen ? (
      <PdfPreviewModal
        title={resource.title}
        filePath={resource.file_path}
        driveWebLink={resource.drive_web_link ?? null}
        url={resource.url}
        onClose={() => setPreviewOpen(false)}
      />
    ) : null;

  if (resource.kind === "pdf" && resource.drive_download_link) {
    const driveHref = fastDriveLink(resource.drive_download_link);
    return (
      <>
        {viewButton}
        <a
          href={driveHref}
          rel="noopener noreferrer"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            triggerDownload(driveHref, `${resource.title}.pdf`);
          }}
          className="cm-btn"
          aria-label="Save PDF"
        >
          <Download size={16} aria-hidden="true" /> <span className="cm-wide">Save</span>
        </a>
        {previewModal}
      </>
    );
  }

  if (resource.kind === "pdf" && resource.file_path) {
    async function download(e: React.MouseEvent) {
      e.preventDefault();
      e.stopPropagation();
      if (downloading) return;
      setDownloading(true);
      setProgress(0);
      setDone(false);
      try {
        const { data, error } = await supabase.storage
          .from("committee-files")
          .createSignedUrl(resource.file_path!, 3600);
        if (error || !data?.signedUrl) throw new Error(error?.message ?? "Failed to sign URL");
        await downloadWithProgress(data.signedUrl, `${resource.title}.pdf`, setProgress);
        setDone(true);
        setTimeout(() => setDone(false), 1600);
      } catch (err: any) {
        toast.error(err?.message ?? "Download failed");
      } finally {
        setDownloading(false);
        setProgress(null);
      }
    }
    return (
      <>
        {viewButton}
        <button
          onClick={download}
          disabled={downloading}
          className="cm-btn cm-saving"
          aria-label="Save PDF"
        >
          {downloading && progress !== null && (
            <span className="cm-saved" style={{ width: `${progress}%` }} aria-hidden />
          )}
          <span>
            {downloading ? (
              progress !== null ? (
                `${progress}%`
              ) : (
                "Downloading…"
              )
            ) : done ? (
              "Done"
            ) : (
              <>
                <Download size={16} aria-hidden="true" /> <span className="cm-wide">Save</span>
              </>
            )}
          </span>
        </button>
        {previewModal}
      </>
    );
  }
  return null;
}

// ============== SEARCH RESULTS ==============
function SearchResultsList({
  results,
  categories,
}: {
  results: Resource[];
  categories: Category[];
}) {
  if (results.length === 0) return <Note title="No matches." />;
  return (
    <div className="cm-files">
      <p className="cm-small" role="status">
        {count(results.length, "result")}
      </p>
      {results.map((r) => (
        <div key={r.id} className="cm-item">
          <FileLine
            kind={r.kind}
            title={r.title}
            text={
              <>
                <span>{KINDS[r.kind].label}</span>
                <span>
                  <bdi>{categories.find((c) => c.id === r.category_id)?.name ?? ""}</bdi>
                </span>
              </>
            }
          >
            <ResourceAction resource={r} />
          </FileLine>
        </div>
      ))}
    </div>
  );
}

// ============== CATEGORY FORM ==============
function CategoryForm({
  subjectId,
  section,
  category,
  nextSort,
  onClose,
  onSaved,
}: {
  subjectId: string;
  section: "resources" | "books";
  category: Category | null;
  nextSort: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(category?.name ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim()) return toast.error("Name required");
    setSaving(true);
    const op = category
      ? supabase.from("committee_categories").update({ name: name.trim() }).eq("id", category.id)
      : supabase
          .from("committee_categories")
          .insert({ subject_id: subjectId, name: name.trim(), section, sort_order: nextSort });
    const { error } = await op;
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(category ? "Updated" : "Added");
    onSaved();
  }

  return (
    <CommitteeDialog
      title={
        category
          ? `Rename ${category.name}`
          : `Add ${section === "books" ? "book set" : "category"}`
      }
      onClose={onClose}
    >
      <Field label="Name">
        <input
          className={inputCls}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. CVS, GI, Macleod"
          autoFocus
        />
      </Field>
      <button onClick={save} disabled={saving} className={primaryBtn} style={primaryBtnStyle}>
        {saving ? "Saving..." : "Save"}
      </button>
    </CommitteeDialog>
  );
}

// ============== RESOURCE FORM ==============
/** Admin only: the whole section as one .zip (folders, files, links). The server checks the admin role again. */
async function downloadSectionZip(categoryId: string, name: string) {
  const id = toast.loading(`Preparing "${name}"… big sections can take a few minutes.`);
  try {
    const { data } = await supabase.auth.getSession();
    const res = await fetch(
      `/api/committee-section-zip?category=${encodeURIComponent(categoryId)}`,
      {
        headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` },
      },
    );
    if (!res.ok)
      throw new Error(
        (await res.json().catch(() => null))?.error ?? `Download failed (${res.status})`,
      );
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${name.replace(/[\\/:*?"<>|]+/g, "_")}.zip`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    toast.success(`"${name}" downloaded`, { id });
  } catch (e) {
    toast.error((e as Error).message, { id });
  }
}

function cleanTitleFromFilename(name: string) {
  return name
    .replace(/\.pdf$/i, "")
    .replace(/^[\s\d._-]+/, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

function ResourceForm({
  form,
  onClose,
  onSaved,
}: {
  form: {
    parent: Resource | null;
    categoryId: string;
    editing: Resource | null;
    defaultKind?: "folder" | "pdf" | "link" | "video";
    presetFile?: File | null;
  };
  onClose: () => void;
  onSaved: () => void;
}) {
  const ed = form.editing;
  const [kind, setKind] = useState<"folder" | "pdf" | "link" | "video">(
    ed?.kind ?? form.defaultKind ?? "pdf",
  );
  const [title, setTitle] = useState(
    ed?.title ?? (form.presetFile ? cleanTitleFromFilename(form.presetFile.name) : ""),
  );
  const [description, setDescription] = useState(ed?.description ?? "");
  const [url, setUrl] = useState(ed?.url ?? "");
  const [file, setFile] = useState<File | null>(form.presetFile ?? null);
  const [saving, setSaving] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [uploadPhase, setUploadPhase] = useState<DriveUploadPhase>("uploading");
  const [saveErr, setSaveErr] = useState<string | null>(null);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const f = e.dataTransfer.files?.[0];
      if (!f) return;
      if (kind === "video") {
        if (!f.type.startsWith("video/") && !/\.(mp4|mov|webm|mkv|avi)$/i.test(f.name)) {
          toast.error("Only video files");
          return;
        }
        setFile(f);
        if (!title.trim()) setTitle(cleanTitleFromFilename(f.name));
        return;
      }
      if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) {
        toast.error("Only PDF files");
        return;
      }
      setKind("pdf");
      setFile(f);
      if (!title.trim()) setTitle(cleanTitleFromFilename(f.name));
    },
    [title, kind],
  );

  async function save() {
    if (!title.trim()) return toast.error("Title required");
    if (kind === "link" && !url.trim()) return toast.error("URL required");
    if (kind === "video" && !url.trim() && !ed && !file)
      return toast.error("Provide a video URL or upload a file");
    if ((kind === "pdf" || kind === "video") && !ed && !file && !url.trim())
      return toast.error("Pick a file or provide a URL");
    if (file && file.size > 1024 * 1024 * 1024) {
      return toast.error("File is over 1 GB");
    }

    setSaving(true);
    setSaveErr(null);
    setUploadPct(file ? 0 : null);
    setUploadPhase("uploading");
    let drive: Awaited<ReturnType<typeof uploadFileToDrive>> | null = null;
    if ((kind === "pdf" || kind === "video") && file) {
      try {
        drive = await uploadFileToDrive(file, {
          categoryId: form.categoryId,
          fileName: driveNameFor(title, file.name),
          onProgress: setUploadPct,
          onPhase: setUploadPhase,
        });
      } catch (e: any) {
        setSaving(false);
        setUploadPct(null);
        const msg = e?.message ?? "Upload to Google Drive failed";
        setSaveErr(msg);
        return toast.error(msg);
      }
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
      : null;
    const basePayload = {
      title: title.trim(),
      kind,
      description: description.trim() || null,
      url: kind === "link" || kind === "video" ? url.trim() || null : null,
    };

    let error;
    if (ed) {
      const updatePayload: Record<string, unknown> = { ...basePayload };
      if (driveFields) Object.assign(updatePayload, driveFields);
      ({ error } = await (supabase.from("committee_resources") as any)
        .update(updatePayload)
        .eq("id", ed.id));
    } else {
      // Place new items at the end of their sibling group.
      let q = supabase
        .from("committee_resources")
        .select("sort_order")
        .eq("category_id", form.categoryId)
        .order("sort_order", { ascending: false })
        .limit(1);
      q = form.parent?.id
        ? q.eq("parent_resource_id", form.parent.id)
        : q.is("parent_resource_id", null);
      const { data: lastRow } = await q.maybeSingle();
      const nextOrder = (lastRow?.sort_order ?? -1) + 1;
      ({ error } = await (supabase.from("committee_resources") as any).insert({
        ...basePayload,
        ...(driveFields ?? {}),
        category_id: form.categoryId,
        parent_resource_id: form.parent?.id ?? null,
        sort_order: nextOrder,
      }));
    }

    setSaving(false);
    if (error) {
      setUploadPct(null);
      if (drive?.fileId) await removeDriveFile(drive.fileId);
      const message = `The PDF uploaded, but the committee item could not be saved: ${error.message}`;
      setSaveErr(message);
      return toast.error(message);
    }
    if (ed?.drive_file_id && !drive && title.trim() !== ed.title) void nameDriveFile(ed.id);
    setUploadPct(100);
    toast.success(ed ? "Updated" : "Added");
    if (!ed) {
      const label = String(basePayload["title"] ?? "");
      autoNotify({
        data: {
          kind: "on_committee_resource",
          title_en: "New committee resource",
          body_en: label,
          title_ar: "مادة جديدة في اللجنة",
          body_ar: label,
          url: window.location.pathname,
        },
      }).catch(() => undefined);
    }
    onSaved();
  }

  const title2 = ed
    ? `Edit ${ed.title}`
    : form.parent
      ? `Add inside "${form.parent.title}"`
      : "Add item";

  return (
    <CommitteeDialog title={title2} onClose={onClose}>
      <Field group label="Type">
        <KindPicker
          kinds={[
            { k: "pdf", hint: "Upload a file" },
            { k: "video", hint: "Upload or URL" },
            { k: "folder", hint: "Group items" },
            { k: "link", hint: "External URL" },
          ]}
          value={kind}
          onChange={setKind}
        />
      </Field>
      <Field label="Title">
        <input
          className={inputCls}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus
        />
      </Field>
      <Field label="Description (optional)">
        <input
          className={inputCls}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      {(kind === "link" || kind === "video") && (
        <Field label={kind === "video" ? "Video URL (optional if uploading)" : "URL"}>
          <input
            className={inputCls}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={kind === "video" ? "YouTube, Drive, or any video link" : "https://..."}
          />
        </Field>
      )}
      {(kind === "pdf" || kind === "video") && (
        <Field
          label={
            kind === "video"
              ? ed?.file_path
                ? "Replace video (optional)"
                : "Video file"
              : ed?.file_path
                ? "Replace PDF (optional)"
                : "PDF file"
          }
        >
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className="cm-drop"
            data-over={dragging || undefined}
          >
            <Upload size={22} aria-hidden="true" />
            <b>
              {file
                ? file.name
                : ed?.file_path
                  ? "Keep current · click to replace"
                  : kind === "video"
                    ? "Click or drop a video"
                    : "Click or drop a PDF"}
            </b>
            <small>Max 1 GB</small>
            <input
              type="file"
              accept={kind === "video" ? "video/*" : "application/pdf,.pdf"}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setFile(f);
                if (f && !title.trim()) setTitle(cleanTitleFromFilename(f.name));
              }}
            />
          </label>
        </Field>
      )}
      {saveErr && <div className="cm-error">{saveErr}</div>}
      <button onClick={save} disabled={saving} className={primaryBtn} style={primaryBtnStyle}>
        {saving
          ? uploadPhase === "recovering"
            ? "Recovering connection…"
            : uploadPhase === "saving"
              ? "Saving…"
              : uploadPhase === "finalizing"
                ? `Finalizing ${uploadPct ?? 98}%…`
                : uploadPct !== null
                  ? `Uploading ${uploadPct}%`
                  : "Saving…"
          : "Save"}
      </button>
    </CommitteeDialog>
  );
}

// ============== BULK PDF UPLOAD ==============
function BulkUpload({
  categoryId,
  nextSort,
  folders,
  allResources,
  onClose,
  onSaved,
}: {
  categoryId: string;
  nextSort: number;
  folders: Resource[];
  allResources: Resource[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<{
    done: number;
    total: number;
    current: string;
    percent: number | null;
  }>({ done: 0, total: 0, current: "", percent: null });
  const [targetParentId, setTargetParentId] = useState<string>(""); // "" = root of section
  const [newFolderName, setNewFolderName] = useState("");
  const [creatingFolder, setCreatingFolder] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Build indented folder tree for the dropdown.
  const folderOptions = useMemo(() => {
    const roots = folders.filter((f) => !f.parent_resource_id);
    const opts: { id: string; label: string }[] = [];
    const walk = (list: Resource[], depth: number) => {
      for (const f of list) {
        opts.push({ id: f.id, label: `${"— ".repeat(depth)}${f.title}` });
        const kids = folders.filter((c) => c.parent_resource_id === f.id);
        if (kids.length) walk(kids, depth + 1);
      }
    };
    walk(roots, 0);
    return opts;
  }, [folders]);

  function addFiles(list: FileList | File[] | null) {
    if (!list) return;
    const arr = Array.from(list).filter(
      (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"),
    );
    if (arr.length === 0) return toast.error("No PDFs selected");
    setFiles((prev) => [...prev, ...arr]);
  }

  async function createInlineFolder() {
    const name = newFolderName.trim();
    if (!name) return toast.error("Folder name required");
    setCreatingFolder(true);
    const parentSort = allResources.length
      ? Math.max(...allResources.map((r) => r.sort_order ?? 0)) + 1
      : 1;
    const { data, error } = await supabase
      .from("committee_resources")
      .insert({
        category_id: categoryId,
        parent_resource_id: targetParentId || null,
        title: name,
        kind: "folder",
        file_path: null,
        url: null,
        description: null,
        sort_order: parentSort,
      })
      .select("id")
      .single();
    setCreatingFolder(false);
    if (error || !data) {
      toast.error(error?.message ?? "Failed");
      return;
    }
    setTargetParentId(data.id);
    setNewFolderName("");
    toast.success(`Folder "${name}" created`);
  }

  async function run() {
    if (files.length === 0) return;
    setUploading(true);
    setProgress({ done: 0, total: files.length, current: files[0].name, percent: 0 });
    let ok = 0,
      fail = 0;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      setProgress({ done: i, total: files.length, current: f.name, percent: 0 });
      try {
        if (f.size > 1024 * 1024 * 1024) throw new Error("over 1 GB");
        const drive = await uploadFileToDrive(f, {
          categoryId,
          fileName: driveNameFor(cleanTitleFromFilename(f.name), f.name),
          onProgress: (percent) =>
            setProgress({ done: i, total: files.length, current: f.name, percent }),
        });
        const ins = await (supabase.from("committee_resources") as any).insert({
          category_id: categoryId,
          parent_resource_id: targetParentId || null,
          title: cleanTitleFromFilename(f.name),
          kind: "pdf",
          file_path: null,
          storage_provider: "drive",
          drive_file_id: drive.fileId,
          drive_web_link: drive.webViewLink,
          drive_download_link: drive.downloadLink,
          file_size: drive.size,
          url: null,
          description: null,
          sort_order: nextSort + i,
        });
        if (ins.error) throw new Error(ins.error.message);
        ok++;
        setProgress({ done: i + 1, total: files.length, current: f.name, percent: 100 });
      } catch (e: any) {
        fail++;
        console.error("bulk upload failed", f.name, e);
        toast.error(`${f.name}: ${e?.message ?? "upload failed"}`);
      }
    }
    setUploading(false);
    setProgress({ done: files.length, total: files.length, current: "", percent: 100 });
    if (ok > 0)
      toast.success(`Uploaded ${ok} PDF${ok === 1 ? "" : "s"}${fail ? `, ${fail} failed` : ""}`);
    else if (fail > 0) toast.error(`All ${fail} uploads failed`);
    onSaved();
  }

  return (
    <CommitteeDialog title="Bulk upload PDFs" onClose={uploading ? () => {} : onClose}>
      <Field label="Upload into">
        <select
          value={targetParentId}
          onChange={(e) => setTargetParentId(e.target.value)}
          disabled={uploading}
          className={inputCls}
        >
          <option value="">Section root (no folder)</option>
          {folderOptions.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <div className="cm-row cm-row-fit">
          <input
            className={inputCls}
            placeholder="…or create a new folder"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            disabled={uploading || creatingFolder}
          />
          <button
            type="button"
            onClick={createInlineFolder}
            disabled={uploading || creatingFolder || !newFolderName.trim()}
            className="cm-btn"
          >
            {creatingFolder ? "…" : "+ Create"}
          </button>
        </div>
        <p className="cm-small">
          New folders are created{" "}
          {targetParentId ? "inside the selected folder" : "at the section root"}.
        </p>
      </Field>

      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          addFiles(e.dataTransfer.files);
        }}
        className="cm-drop"
      >
        <Files size={22} aria-hidden="true" />
        <b>Click or drop multiple PDFs</b>
        <small>Max 1 GB each, titles filled in from the file names</small>
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />
      </label>

      {files.length > 0 && (
        <div className="cm-box cm-picked">
          {files.map((f, i) => (
            <div key={i}>
              <FileText size={17} aria-hidden="true" />
              <span>{cleanTitleFromFilename(f.name)}</span>
              <small>{(f.size / 1024 / 1024).toFixed(1)} MB</small>
              {!uploading && (
                <IconButton
                  icon={X}
                  label="Take it off the list"
                  onClick={() => setFiles((arr) => arr.filter((_, j) => j !== i))}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {uploading && (
        <div className="cm-progress">
          <div>
            <div
              style={{
                width: `${((progress.done + (progress.percent ?? 0) / 100) / Math.max(progress.total, 1)) * 100}%`,
              }}
            />
          </div>
          <p className="cm-small">
            {progress.done}/{progress.total} · {progress.current}
            {progress.percent !== null && progress.current
              ? progress.percent === 99
                ? " · Finalizing…"
                : ` · ${progress.percent}%`
              : ""}
          </p>
        </div>
      )}

      <button
        onClick={run}
        disabled={uploading || files.length === 0}
        className={primaryBtn}
        style={primaryBtnStyle}
      >
        {uploading
          ? "Uploading…"
          : `Upload ${files.length || ""} PDF${files.length === 1 ? "" : "s"}`}
      </button>
    </CommitteeDialog>
  );
}
