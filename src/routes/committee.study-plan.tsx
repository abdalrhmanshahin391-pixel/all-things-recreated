import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Pencil,
  PencilRuler,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCommitteeRole } from "@/hooks/useCommitteeRole";
import {
  CommitteeDialog,
  Field,
  inputCls,
  primaryBtn,
  primaryBtnStyle,
} from "@/components/committee/Dialog";
import {
  CommitteeShell,
  count,
  IconButton,
  Note,
  Tools,
  Waiting,
  Way,
} from "@/components/committee/parts";

export const Route = createFileRoute("/committee/study-plan")({
  head: () => ({
    meta: [
      { title: "Medicine Study Plan — Zero to Sixth Course | AquaQBank" },
      {
        name: "description",
        content:
          "The full medicine study plan: every subject from the preparatory Zero course to the Sixth course, with exam type and notes.",
      },
      { property: "og:title", content: "Medicine Study Plan — Zero to Sixth Course" },
      {
        property: "og:description",
        content: "Every subject, semester by semester, with exam type and notes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(studyPlanQuery),
  component: StudyPlanPage,
});

export type Stage = {
  id: string;
  slug: string;
  title_en: string;
  title_ar: string | null;
  subtitle_en: string | null;
  has_semesters: boolean;
  has_finals: boolean;
  sort_order: number;
};

export type PlanSubject = {
  id: string;
  stage_id: string;
  semester: number | null;
  is_final: boolean;
  name: string;
  assessment: string;
  note: string | null;
  sort_order: number;
};

const ASSESSMENTS = [
  { key: "exam", label: "Exam" },
  { key: "oral", label: "Oral exam" },
  { key: "test", label: "Test" },
  { key: "practical", label: "Practical" },
  { key: "pass", label: "Pass" },
  { key: "custom", label: "Other" },
] as const;

function badgeLabel(a: string) {
  return ASSESSMENTS.find((x) => x.key === a)?.label ?? a;
}

const studyPlanQuery = queryOptions({
  queryKey: ["study-plan"],
  queryFn: async (): Promise<{ stages: Stage[]; subjects: PlanSubject[] }> => {
    const [{ data: stages, error: e1 }, { data: subjects, error: e2 }] = await Promise.all([
      supabase
        .from("study_plan_stages")
        .select("id, slug, title_en, title_ar, subtitle_en, has_semesters, has_finals, sort_order")
        .order("sort_order"),
      supabase
        .from("study_plan_subjects")
        .select("id, stage_id, semester, is_final, name, assessment, note, sort_order")
        .order("sort_order"),
    ]);
    if (e1) throw e1;
    if (e2) throw e2;
    return { stages: (stages ?? []) as Stage[], subjects: (subjects ?? []) as PlanSubject[] };
  },
  staleTime: 5 * 60_000,
});

function StudyPlanPage() {
  const { canManage } = useCommitteeRole();
  const [editMode, setEditMode] = useState(false);
  const { data, isLoading } = useQuery(studyPlanQuery);

  const stages = data?.stages ?? [];
  const subjects = data?.subjects ?? [];

  return (
    <CommitteeShell>
      <Way>
        <Link to="/committee" search={{ keep: true }} className="cm-back">
          <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
          All years
        </Link>
      </Way>
      <header className="cm-head cm-head-plain">
        <div>
          <h1>Medicine study plan</h1>
          <p>
            From the Zero course to the Sixth course: every subject, its semester and how it is
            assessed.{" "}
            {subjects.length > 0 &&
              `${count(stages.length, "stage")}, ${count(subjects.length, "subject")}.`}
          </p>
        </div>
      </header>

      {canManage && (
        <Tools>
          <button type="button" onClick={() => setEditMode((v) => !v)} className="cm-btn">
            {editMode ? (
              <Check size={17} aria-hidden="true" />
            ) : (
              <PencilRuler size={17} aria-hidden="true" />
            )}
            {editMode ? "Done editing" : "Edit plan"}
          </button>
        </Tools>
      )}

      {isLoading ? (
        <Waiting as="cm-files" n={6} />
      ) : (
        <>
          {stages.length > 1 && (
            <nav className="cm-jump" aria-label="Stages">
              <span aria-hidden="true">Year</span>
              {stages.map((stage, i) => (
                <a key={stage.id} href={`#stage-${stage.id}`} title={stage.title_en}>
                  {i}
                </a>
              ))}
            </nav>
          )}
          {stages.length === 0 && <Note title="The plan is not here yet." />}
          {stages.map((stage, i) => (
            <StageCard
              key={stage.id}
              stage={stage}
              index={i}
              subjects={subjects.filter((s) => s.stage_id === stage.id)}
              editMode={editMode && canManage}
            />
          ))}
        </>
      )}

      {editMode && canManage && <AddStageRow count={stages.length} />}
    </CommitteeShell>
  );
}

/* --------------------------- Stage --------------------------- */

function StageCard({
  stage,
  index,
  subjects,
  editMode,
}: {
  stage: Stage;
  index: number;
  subjects: PlanSubject[];
  editMode: boolean;
}) {
  const qc = useQueryClient();
  const [editingStage, setEditingStage] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["study-plan"] });

  const loose = useMemo(
    () => subjects.filter((s) => !s.is_final && s.semester == null).sort(byOrder),
    [subjects],
  );
  const sem1 = useMemo(
    () => subjects.filter((s) => !s.is_final && s.semester === 1).sort(byOrder),
    [subjects],
  );
  const sem2 = useMemo(
    () => subjects.filter((s) => !s.is_final && s.semester === 2).sort(byOrder),
    [subjects],
  );
  const finals = useMemo(() => subjects.filter((s) => s.is_final).sort(byOrder), [subjects]);

  async function delStage() {
    if (!confirm(`Delete "${stage.title_en}" and all its subjects?`)) return;
    const { error } = await supabase.from("study_plan_stages").delete().eq("id", stage.id);
    if (error) return toast.error(error.message);
    toast.success("Stage deleted");
    refresh();
  }

  return (
    <section
      className="cm-stage"
      id={`stage-${stage.id}`}
      aria-labelledby={`stage-${stage.id}-name`}
    >
      <div className="cm-stage-name">
        <span aria-hidden="true">{index}</span>
        <div>
          <h2 id={`stage-${stage.id}-name`}>
            <bdi>{stage.title_en}</bdi>
          </h2>
          <p>
            {[stage.subtitle_en, count(subjects.length, "subject")].filter(Boolean).join(", ")}
            {stage.title_ar && (
              <bdi lang="ar" className="cm-ar">
                {stage.title_ar}
              </bdi>
            )}
          </p>
          {editMode && (
            <div className="cm-row">
              <IconButton icon={Pencil} label="Edit stage" onClick={() => setEditingStage(true)} />
              <IconButton icon={Trash2} label="Delete stage" danger onClick={delStage} />
            </div>
          )}
        </div>
      </div>

      <div className="cm-stage-in">
        {stage.has_semesters ? (
          <div className="cm-halves">
            <SubjectColumn
              title="First semester"
              stage={stage}
              semester={1}
              items={sem1}
              editMode={editMode}
            />
            <SubjectColumn
              title="Second semester"
              stage={stage}
              semester={2}
              items={sem2}
              editMode={editMode}
            />
          </div>
        ) : (
          <SubjectColumn
            title="Subjects"
            stage={stage}
            semester={null}
            items={loose}
            editMode={editMode}
          />
        )}

        {(stage.has_finals || finals.length > 0) && (
          <div className="cm-finals">
            <SubjectColumn
              title="Final major exams"
              stage={stage}
              semester={null}
              isFinal
              items={finals}
              editMode={editMode}
            />
          </div>
        )}
      </div>

      {editingStage && (
        <StageDialog
          stage={stage}
          onClose={() => setEditingStage(false)}
          onSaved={() => {
            setEditingStage(false);
            refresh();
          }}
        />
      )}
    </section>
  );
}

const byOrder = (a: PlanSubject, b: PlanSubject) => a.sort_order - b.sort_order;

/* --------------------------- Subjects --------------------------- */

function SubjectColumn({
  title,
  stage,
  semester,
  items,
  editMode,
  isFinal = false,
}: {
  title: string;
  stage: Stage;
  semester: number | null;
  items: PlanSubject[];
  editMode: boolean;
  isFinal?: boolean;
}) {
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<PlanSubject | "new" | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["study-plan"] });

  async function move(item: PlanSubject, dir: -1 | 1) {
    const idx = items.findIndex((i) => i.id === item.id);
    const other = items[idx + dir];
    if (!other) return;
    await Promise.all([
      supabase
        .from("study_plan_subjects")
        .update({ sort_order: other.sort_order })
        .eq("id", item.id),
      supabase
        .from("study_plan_subjects")
        .update({ sort_order: item.sort_order })
        .eq("id", other.id),
    ]);
    refresh();
  }

  async function del(item: PlanSubject) {
    if (!confirm(`Remove "${item.name}"?`)) return;
    const { error } = await supabase.from("study_plan_subjects").delete().eq("id", item.id);
    if (error) return toast.error(error.message);
    refresh();
  }

  return (
    <div>
      <h3>{title}</h3>
      {items.length === 0 && !editMode && <p className="cm-small">Coming soon</p>}

      <ul className="cm-plan">
        {items.map((s, i) => (
          <li key={s.id}>
            <div>
              <b>
                <bdi>{s.name}</bdi>
              </b>
              {s.note && <small>{s.note}</small>}
            </div>
            <span className="cm-tag" data-exam={s.assessment}>
              {badgeLabel(s.assessment)}
            </span>
            {editMode && (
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
                <IconButton icon={Pencil} label="Edit subject" onClick={() => setDialog(s)} />
                <IconButton icon={Trash2} label="Delete subject" danger onClick={() => del(s)} />
              </div>
            )}
          </li>
        ))}
      </ul>

      {editMode && (
        <button type="button" onClick={() => setDialog("new")} className="cm-btn">
          <Plus size={16} aria-hidden="true" /> Add subject
        </button>
      )}

      {dialog && (
        <SubjectDialog
          existing={dialog === "new" ? null : dialog}
          stageId={stage.id}
          semester={isFinal ? null : semester}
          isFinal={isFinal}
          nextOrder={items.length ? Math.max(...items.map((i) => i.sort_order)) + 1 : 0}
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

function SubjectDialog({
  existing,
  stageId,
  semester,
  isFinal,
  nextOrder,
  onClose,
  onSaved,
}: {
  existing: PlanSubject | null;
  stageId: string;
  semester: number | null;
  isFinal: boolean;
  nextOrder: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(existing?.name ?? "");
  const [assessment, setAssessment] = useState(existing?.assessment ?? "exam");
  const [note, setNote] = useState(existing?.note ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim()) return toast.error("Name is required");
    setSaving(true);
    const payload = {
      name: name.trim(),
      assessment,
      note: note.trim() || null,
    };
    const { error } = existing
      ? await supabase.from("study_plan_subjects").update(payload).eq("id", existing.id)
      : await supabase.from("study_plan_subjects").insert({
          ...payload,
          stage_id: stageId,
          semester,
          is_final: isFinal,
          sort_order: nextOrder,
        });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(existing ? "Subject updated" : "Subject added");
    onSaved();
  }

  return (
    <CommitteeDialog title={existing ? "Edit subject" : "Add subject"} onClose={onClose}>
      <Field label="Subject name">
        <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Assessment">
        <select
          className={inputCls}
          value={assessment}
          onChange={(e) => setAssessment(e.target.value)}
        >
          {ASSESSMENTS.map((a) => (
            <option key={a.key} value={a.key}>
              {a.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Note (optional)">
        <input
          className={inputCls}
          value={note}
          placeholder="e.g. depends on the group"
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <button onClick={save} disabled={saving} className={primaryBtn} style={primaryBtnStyle}>
        {saving ? "Saving..." : "Save"}
      </button>
    </CommitteeDialog>
  );
}

/* --------------------------- Stage editing --------------------------- */

function StageDialog({
  stage,
  onClose,
  onSaved,
}: {
  stage: Stage | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [titleEn, setTitleEn] = useState(stage?.title_en ?? "");
  const [titleAr, setTitleAr] = useState(stage?.title_ar ?? "");
  const [subtitle, setSubtitle] = useState(stage?.subtitle_en ?? "");
  const [hasSemesters, setHasSemesters] = useState(stage?.has_semesters ?? true);
  const [hasFinals, setHasFinals] = useState(stage?.has_finals ?? false);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!titleEn.trim()) return toast.error("Title is required");
    setSaving(true);
    const payload = {
      title_en: titleEn.trim(),
      title_ar: titleAr.trim() || null,
      subtitle_en: subtitle.trim() || null,
      has_semesters: hasSemesters,
      has_finals: hasFinals,
    };
    const { error } = stage
      ? await supabase.from("study_plan_stages").update(payload).eq("id", stage.id)
      : await supabase.from("study_plan_stages").insert({
          ...payload,
          slug: `stage-${Date.now()}`,
          sort_order: 99,
        });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Saved");
    onSaved();
  }

  return (
    <CommitteeDialog title={stage ? "Edit stage" : "Add stage"} onClose={onClose}>
      <Field label="Title (English)">
        <input className={inputCls} value={titleEn} onChange={(e) => setTitleEn(e.target.value)} />
      </Field>
      <Field label="Title (Arabic)">
        <input
          className={inputCls}
          value={titleAr}
          onChange={(e) => setTitleAr(e.target.value)}
          dir="rtl"
        />
      </Field>
      <Field label="Subtitle (optional)">
        <input
          className={inputCls}
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
        />
      </Field>
      <label className="cm-check">
        <input
          type="checkbox"
          checked={hasSemesters}
          onChange={(e) => setHasSemesters(e.target.checked)}
        />
        Has two semesters
      </label>
      <label className="cm-check">
        <input
          type="checkbox"
          checked={hasFinals}
          onChange={(e) => setHasFinals(e.target.checked)}
        />
        Has final major exams
      </label>
      <button onClick={save} disabled={saving} className={primaryBtn} style={primaryBtnStyle}>
        {saving ? "Saving..." : "Save"}
      </button>
    </CommitteeDialog>
  );
}

function AddStageRow({ count }: { count: number }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="cm-btn">
        <Plus size={17} aria-hidden="true" /> Add stage ({count} so far)
      </button>
      {open && (
        <StageDialog
          stage={null}
          onClose={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            qc.invalidateQueries({ queryKey: ["study-plan"] });
          }}
        />
      )}
    </>
  );
}
