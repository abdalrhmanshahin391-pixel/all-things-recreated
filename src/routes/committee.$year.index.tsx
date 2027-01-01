import { createFileRoute, Link, useParams, useNavigate } from "@tanstack/react-router";
import { keepPreviousData, queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { committeeSubjectQuery } from "@/lib/committee-queries";
import { useState } from "react";
import { ArrowLeft, Layers, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCommitteeRole } from "@/hooks/useCommitteeRole";
import { BackToYears } from "@/components/committee/BackToYears";
import {
  CommitteeDialog,
  Field,
  inputCls,
  primaryBtn,
  primaryBtnStyle,
} from "@/components/committee/Dialog";
import { SubjectPicture } from "@/components/committee/SubjectPicture";
import { SubjectTag, TagColors } from "@/components/committee/SubjectTag";
import {
  ClosedWrap,
  ClosedBanner,
  ClosedFields,
  closedDefaults,
  closedPayload,
  CLOSED_SELECT,
  type ClosedInfo,
} from "@/components/committee/ClosedState";
import { CommitteeAccessNote } from "@/components/committee/CommitteeAccessNote";
import { IconPicker } from "@/components/committee/IconPicker";
import {
  BookFace,
  CommitteeShell,
  count,
  IconButton,
  listed,
  Note,
  ShelfFace,
  Tools,
  Waiting,
  Way,
  yearLine,
  YearTop,
} from "@/components/committee/parts";
import { useCommitteeVersion } from "@/lib/committee-version";
import { VersionSwitch } from "@/components/committee/aqua/VersionSwitch";
import { AquaYearPage } from "@/components/committee/aqua/AquaYear";

export const Route = createFileRoute("/committee/$year/")({
  validateSearch: (search: Record<string, unknown>) => ({
    sem: typeof search["sem"] === "string" ? (search["sem"] as string) : undefined,
    mod: typeof search["mod"] === "string" ? (search["mod"] as string) : undefined,
  }),
  // Start reading the year while the link is hovered / touched (the router preloads on intent), without holding the page back.
  loader: ({ context, params }) => {
    if (typeof window !== "undefined")
      void context.queryClient.prefetchQuery(yearQueryOptions(params.year));
  },
  component: YearEntry,
});

/** The year with its semesters, modules and subjects. */
function yearQueryOptions(year: string) {
  return queryOptions({
    queryKey: ["committee-year", year],
    queryFn: async () => {
      const { data: y } = await supabase
        .from("committee_years")
        .select(`id, display_name, year_number, icon_key, ${CLOSED_SELECT}`)
        .eq("year_number", Number(year))
        .maybeSingle();
      if (!y)
        return {
          year: null,
          subjects: [] as Subject[],
          semesters: [] as Semester[],
          modules: [] as Module[],
        };
      const [{ data: s }, { data: sem }, { data: allMods }] = await Promise.all([
        supabase
          .from("committee_subjects")
          .select(
            `id, year_id, semester_id, module_id, name, icon_key, image_url, sort_order, tag_label, tag_color, ${CLOSED_SELECT}`,
          )
          .eq("year_id", y.id)
          .order("sort_order"),
        supabase
          .from("committee_semesters")
          .select(`id, year_id, name, number, sort_order, ${CLOSED_SELECT}`)
          .eq("year_id", y.id)
          .order("sort_order"),
        supabase
          .from("committee_modules")
          .select(`id, semester_id, name, icon_key, sort_order, ${CLOSED_SELECT}`)
          .order("sort_order"),
      ]);
      const semIds = (sem ?? []).map((x: { id: string }) => x.id);
      const mods = ((allMods ?? []) as Module[]).filter((m) => semIds.includes(m.semester_id));
      return {
        year: y,
        subjects: (s ?? []) as Subject[],
        semesters: (sem ?? []) as Semester[],
        modules: (mods ?? []) as Module[],
      };
    },
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });
}

/** The year page: university resources, or the AQUA version, depending on the switch. */
function YearEntry() {
  const { isAqua } = useCommitteeVersion();
  const { year } = useParams({ from: "/committee/$year/" });
  const { sem, mod } = Route.useSearch();
  const navigate = useNavigate();
  if (isAqua) {
    return (
      <AquaYearPage
        year={year}
        sem={sem}
        mod={mod}
        onSemester={(id) =>
          navigate({
            to: "/committee/$year",
            params: { year },
            search: { sem: id, mod: undefined },
          })
        }
        onModule={(id) =>
          navigate({ to: "/committee/$year", params: { year }, search: { sem, mod: id } })
        }
      />
    );
  }
  return <YearPage />;
}

type Subject = {
  id: string;
  year_id: string;
  semester_id: string | null;
  module_id: string | null;
  name: string;
  icon_key: string;
  image_url: string | null;
  sort_order: number;
  tag_label?: string | null;
  tag_color?: string | null;
} & ClosedInfo;

type Semester = {
  id: string;
  year_id: string;
  name: string;
  number: number;
  sort_order: number;
} & ClosedInfo;

type Module = {
  id: string;
  semester_id: string;
  name: string;
  icon_key: string;
  sort_order: number;
} & ClosedInfo;

function YearPage() {
  const { year } = useParams({ from: "/committee/$year/" });
  const { sem, mod } = Route.useSearch();
  const navigate = useNavigate();
  const { canManage } = useCommitteeRole();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [addingSem, setAddingSem] = useState(false);
  const [editingSem, setEditingSem] = useState<Semester | null>(null);
  const [addingMod, setAddingMod] = useState(false);
  const [editingMod, setEditingMod] = useState<Module | null>(null);

  const { data, isLoading } = useQuery({
    ...yearQueryOptions(year),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  });

  const yearNumber = data?.year?.year_number ?? Number(year);
  const usesSemesters = yearNumber >= 1 && yearNumber <= 6;
  const semesters = data?.semesters ?? [];
  const activeSemester = usesSemesters ? (semesters.find((s) => s.id === sem) ?? null) : null;
  const showSemesterGrid = usesSemesters && !activeSemester;
  const semesterModules = (data?.modules ?? []).filter((m) => m.semester_id === activeSemester?.id);
  const activeModule = activeSemester ? (semesterModules.find((m) => m.id === mod) ?? null) : null;
  const semesterSubjects = (data?.subjects ?? []).filter((s) =>
    usesSemesters ? s.semester_id === activeSemester?.id : true,
  );
  const visibleSubjects = activeModule
    ? semesterSubjects.filter((s) => s.module_id === activeModule.id)
    : usesSemesters && activeSemester
      ? semesterSubjects.filter((s) => !s.module_id)
      : semesterSubjects;

  // Students can't open a closed year / semester / module, even by URL.
  const blockedBy = !canManage
    ? (data?.year as ClosedInfo | undefined)?.is_closed
      ? (data?.year as ClosedInfo)
      : activeSemester?.is_closed
        ? activeSemester
        : activeModule?.is_closed
          ? activeModule
          : null
    : null;

  function openSemester(id: string | undefined) {
    navigate({ to: "/committee/$year", params: { year }, search: { sem: id, mod: undefined } });
  }

  function openModule(id: string | undefined) {
    navigate({ to: "/committee/$year", params: { year }, search: { sem, mod: id } });
  }

  async function del(s: Subject) {
    if (!confirm(`Delete ${s.name} and its resources?`)) return;
    const { error } = await supabase.from("committee_subjects").delete().eq("id", s.id);
    if (error) return toast.error(error.message);
    toast.success("Subject deleted");
    qc.invalidateQueries({ queryKey: ["committee-year", year] });
  }

  async function delSemester(s: Semester) {
    if (!confirm(`Delete ${s.name}? All its subjects and resources will be removed.`)) return;
    const { error } = await supabase.from("committee_semesters").delete().eq("id", s.id);
    if (error) return toast.error(error.message);
    toast.success("Semester deleted");
    qc.invalidateQueries({ queryKey: ["committee-year", year] });
  }

  async function delModule(m: Module) {
    if (!confirm(`Delete module ${m.name}? All its subjects and resources will be removed.`))
      return;
    const { error } = await supabase.from("committee_modules").delete().eq("id", m.id);
    if (error) return toast.error(error.message);
    toast.success("Module deleted");
    qc.invalidateQueries({ queryKey: ["committee-year", year] });
  }

  const yearName = data?.year?.display_name ?? "";
  const top = activeModule
    ? {
        title: activeModule.name,
        text: listed(yearName, activeSemester?.name, count(visibleSubjects.length, "subject")),
      }
    : activeSemester
      ? {
          title: activeSemester.name,
          text: listed(yearName, count(semesterSubjects.length, "subject")),
        }
      : {
          title: yearName,
          text: listed(
            yearLine(yearNumber),
            showSemesterGrid
              ? count(semesters.length, "semester")
              : count(visibleSubjects.length, "subject"),
          ),
        };

  return (
    <CommitteeShell side="university">
      <Way end={<VersionSwitch />}>
        {activeModule ? (
          <button type="button" onClick={() => openModule(undefined)} className="cm-back">
            <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
            {activeSemester?.name ?? "Semester"}
          </button>
        ) : activeSemester ? (
          <button type="button" onClick={() => openSemester(undefined)} className="cm-back">
            <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
            All semesters
          </button>
        ) : (
          <BackToYears />
        )}
      </Way>

      {data?.year && <YearTop number={yearNumber} title={top.title} text={top.text} />}

      {canManage && data?.year && (
        <Tools>
          {showSemesterGrid ? (
            <button type="button" onClick={() => setAddingSem(true)} className="cm-btn">
              <Plus size={17} aria-hidden="true" /> Add semester
            </button>
          ) : (
            <>
              <button type="button" onClick={() => setAdding(true)} className="cm-btn">
                <Plus size={17} aria-hidden="true" /> Add subject
              </button>
              {activeSemester && !activeModule && (
                <button type="button" onClick={() => setAddingMod(true)} className="cm-btn">
                  <Layers size={17} aria-hidden="true" /> Add module
                </button>
              )}
            </>
          )}
        </Tools>
      )}
      {canManage && (
        <ClosedBanner info={(activeModule ?? activeSemester ?? data?.year ?? {}) as ClosedInfo} />
      )}

      {blockedBy ? (
        <Note
          closed
          title={(blockedBy.closed_note ?? "").trim() || "Coming soon"}
          text="This section is currently closed."
        />
      ) : isLoading ? (
        <Waiting as="cm-shelf" n={5} />
      ) : showSemesterGrid ? (
        semesters.length === 0 ? (
          <Note
            title="No semesters yet."
            text={canManage ? "Press Add semester to create one." : undefined}
          />
        ) : (
          <ul className="cm-parts">
            {semesters.map((s) => {
              const own = (data?.subjects ?? []).filter((x) => x.semester_id === s.id);
              return (
                <li key={s.id}>
                  <ClosedWrap info={s} canManage={canManage}>
                    <button type="button" onClick={() => openSemester(s.id)} className="cm-part">
                      <ShelfFace
                        title={s.name}
                        text={count(own.length, "subject")}
                        lights={own.map(() => null)}
                      />
                    </button>
                  </ClosedWrap>
                  {canManage && (
                    <div className="cm-over-tools">
                      <IconButton
                        icon={Pencil}
                        label="Edit semester"
                        onClick={() => setEditingSem(s)}
                      />
                      <IconButton
                        icon={Trash2}
                        label="Delete semester"
                        danger
                        onClick={() => delSemester(s)}
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <>
          {activeSemester && !activeModule && semesterModules.length > 0 && (
            <section className="cm-sec" aria-labelledby="cm-modules">
              <h2 id="cm-modules">Modules</h2>
              <ul className="cm-parts">
                {semesterModules.map((m) => {
                  const own = semesterSubjects.filter((x) => x.module_id === m.id);
                  return (
                    <li key={m.id}>
                      <ClosedWrap info={m} canManage={canManage}>
                        <button type="button" onClick={() => openModule(m.id)} className="cm-part">
                          <ShelfFace
                            title={m.name}
                            text={count(own.length, "subject")}
                            lights={own.map(() => null)}
                          />
                        </button>
                      </ClosedWrap>
                      {canManage && (
                        <div className="cm-over-tools">
                          <IconButton
                            icon={Pencil}
                            label="Edit module"
                            onClick={() => setEditingMod(m)}
                          />
                          <IconButton
                            icon={Trash2}
                            label="Delete module"
                            danger
                            onClick={() => delModule(m)}
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {visibleSubjects.length === 0 ? (
            // a semester whose subjects are all in its modules has nothing missing
            !(activeSemester && !activeModule && semesterSubjects.length > 0) && (
              <Note
                title="No subjects here yet."
                text={canManage ? "Press Add subject to add the first one." : undefined}
              />
            )
          ) : (
            <section className="cm-sec" aria-label="Subjects">
              {activeSemester && !activeModule && semesterModules.length > 0 && <h2>Subjects</h2>}
              <ul className="cm-shelf">
                {visibleSubjects.map((s) => (
                  <li key={s.id}>
                    <ClosedWrap info={s} canManage={canManage}>
                      <Link
                        to="/committee/$year/$subject"
                        params={{ year, subject: s.id }}
                        onMouseEnter={() => qc.prefetchQuery(committeeSubjectQuery(s.id))}
                        onTouchStart={() => qc.prefetchQuery(committeeSubjectQuery(s.id))}
                        preload="intent"
                        viewTransition
                        className="cm-book-link"
                      >
                        <BookFace
                          id={s.id}
                          name={s.name}
                          year={yearNumber}
                          image={s.image_url}
                          icon={s.icon_key}
                        >
                          <SubjectTag label={s.tag_label} color={s.tag_color} />
                        </BookFace>
                      </Link>
                    </ClosedWrap>
                    {canManage && (
                      <div className="cm-over-tools">
                        <SubjectPicture id={s.id} name={s.name} image={s.image_url} />
                        <IconButton icon={Pencil} label="Edit" onClick={() => setEditing(s)} />
                        <IconButton icon={Trash2} label="Delete" danger onClick={() => del(s)} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <CommitteeAccessNote />

      {(adding || editing) && data?.year && (
        <SubjectForm
          yearId={data.year.id}
          semesterId={activeSemester?.id ?? null}
          moduleId={activeModule?.id ?? null}
          modules={semesterModules}
          subject={editing}
          nextSort={visibleSubjects.length + 1}
          onClose={() => {
            setAdding(false);
            setEditing(null);
          }}
          onSaved={() => {
            setAdding(false);
            setEditing(null);
            qc.invalidateQueries({ queryKey: ["committee-year", year] });
          }}
        />
      )}
      {(addingSem || editingSem) && data?.year && (
        <SemesterForm
          yearId={data.year.id}
          semester={editingSem}
          nextNumber={semesters.length + 1}
          onClose={() => {
            setAddingSem(false);
            setEditingSem(null);
          }}
          onSaved={() => {
            setAddingSem(false);
            setEditingSem(null);
            qc.invalidateQueries({ queryKey: ["committee-year", year] });
          }}
        />
      )}
      {(addingMod || editingMod) && activeSemester && (
        <ModuleForm
          semesterId={activeSemester.id}
          module={editingMod}
          nextSort={semesterModules.length + 1}
          onClose={() => {
            setAddingMod(false);
            setEditingMod(null);
          }}
          onSaved={() => {
            setAddingMod(false);
            setEditingMod(null);
            qc.invalidateQueries({ queryKey: ["committee-year", year] });
          }}
        />
      )}
    </CommitteeShell>
  );
}

function SemesterForm({
  yearId,
  semester,
  nextNumber,
  onClose,
  onSaved,
}: {
  yearId: string;
  semester: Semester | null;
  nextNumber: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(semester?.name ?? `Semester ${nextNumber}`);
  const [order, setOrder] = useState(String(semester?.sort_order ?? nextNumber));
  const [saving, setSaving] = useState(false);
  const [closed, setClosed] = useState(closedDefaults(semester));

  async function save() {
    if (!name.trim()) return toast.error("Name required");
    const n = Number(order) || nextNumber;
    setSaving(true);
    const op = semester
      ? supabase
          .from("committee_semesters")
          .update({ name: name.trim(), sort_order: n, number: n, ...closedPayload(closed) })
          .eq("id", semester.id)
      : supabase.from("committee_semesters").insert({
          year_id: yearId,
          name: name.trim(),
          number: n,
          sort_order: n,
          ...closedPayload(closed),
        });
    const { error } = await op;
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(semester ? "Semester updated" : "Semester added");
    onSaved();
  }

  return (
    <CommitteeDialog title={semester ? `Edit ${semester.name}` : "Add semester"} onClose={onClose}>
      <Field label="Name">
        <input
          className={inputCls}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Semester 1"
        />
      </Field>
      <Field label="Order">
        <input
          className={inputCls}
          type="number"
          min={1}
          value={order}
          onChange={(e) => setOrder(e.target.value)}
        />
      </Field>
      <ClosedFields value={closed} onChange={setClosed} />
      <button onClick={save} disabled={saving} className={primaryBtn} style={primaryBtnStyle}>
        {saving ? "Saving..." : "Save"}
      </button>
    </CommitteeDialog>
  );
}

function ModuleForm({
  semesterId,
  module: mod,
  nextSort,
  onClose,
  onSaved,
}: {
  semesterId: string;
  module: Module | null;
  nextSort: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(mod?.name ?? "");
  const [icon, setIcon] = useState(mod?.icon_key ?? "layers");
  const [order, setOrder] = useState(String(mod?.sort_order ?? nextSort));
  const [saving, setSaving] = useState(false);
  const [closed, setClosed] = useState(closedDefaults(mod));

  async function save() {
    if (!name.trim()) return toast.error("Name required");
    const n = Number(order) || nextSort;
    setSaving(true);
    const op = mod
      ? supabase
          .from("committee_modules")
          .update({ name: name.trim(), icon_key: icon, sort_order: n, ...closedPayload(closed) })
          .eq("id", mod.id)
      : supabase.from("committee_modules").insert({
          semester_id: semesterId,
          name: name.trim(),
          icon_key: icon,
          sort_order: n,
          ...closedPayload(closed),
        });
    const { error } = await op;
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(mod ? "Module updated" : "Module added");
    onSaved();
  }

  return (
    <CommitteeDialog title={mod ? `Edit ${mod.name}` : "Add module"} onClose={onClose}>
      <Field label="Name">
        <input
          className={inputCls}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Module 1 — Cardiovascular"
        />
      </Field>
      <Field label="Order">
        <input
          className={inputCls}
          type="number"
          min={1}
          value={order}
          onChange={(e) => setOrder(e.target.value)}
        />
      </Field>
      <Field group label="Icon">
        <IconPicker value={icon} onChange={setIcon} />
      </Field>
      <ClosedFields value={closed} onChange={setClosed} />
      <button onClick={save} disabled={saving} className={primaryBtn} style={primaryBtnStyle}>
        {saving ? "Saving..." : "Save"}
      </button>
    </CommitteeDialog>
  );
}

function SubjectForm({
  yearId,
  semesterId,
  moduleId,
  modules,
  subject,
  nextSort,
  onClose,
  onSaved,
}: {
  yearId: string;
  semesterId: string | null;
  moduleId: string | null;
  modules: Module[];
  subject: Subject | null;
  nextSort: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(subject?.name ?? "");
  const [icon, setIcon] = useState(subject?.icon_key ?? "book-open");
  const [tagLabel, setTagLabel] = useState(subject?.tag_label ?? "");
  const [tagColor, setTagColor] = useState(subject?.tag_color ?? "amber");
  const [modId, setModId] = useState<string>(
    subject ? (subject.module_id ?? "") : (moduleId ?? ""),
  );
  const [saving, setSaving] = useState(false);
  const [closed, setClosed] = useState(closedDefaults(subject));

  async function save() {
    if (!name.trim()) return toast.error("Name required");
    setSaving(true);
    const targetModule = modId || null;
    const tag = tagLabel.trim() || null;
    const op = subject
      ? supabase
          .from("committee_subjects")
          .update({
            name: name.trim(),
            icon_key: icon,
            module_id: targetModule,
            tag_label: tag,
            tag_color: tagColor,
            ...closedPayload(closed),
          })
          .eq("id", subject.id)
      : supabase.from("committee_subjects").insert({
          year_id: yearId,
          semester_id: semesterId,
          module_id: targetModule,
          name: name.trim(),
          icon_key: icon,
          color_key: "indigo",
          sort_order: nextSort,
          tag_label: tag,
          tag_color: tagColor,
          ...closedPayload(closed),
        });
    const { error } = await op;
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(subject ? "Subject updated" : "Subject added");
    onSaved();
  }

  return (
    <CommitteeDialog title={subject ? `Edit ${subject.name}` : "Add subject"} onClose={onClose}>
      <Field label="Name">
        <input
          className={inputCls}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Physiology"
        />
      </Field>
      <Field label="Tag (optional)">
        <input
          className={inputCls}
          value={tagLabel}
          onChange={(e) => setTagLabel(e.target.value)}
          maxLength={24}
          placeholder="e.g. Oral"
        />
        <TagColors text={tagLabel.trim() || "Tag"} value={tagColor} onChange={setTagColor} />
      </Field>
      {(modules.length > 0 || modId) && (
        <Field label="Module (optional)">
          <select className={inputCls} value={modId} onChange={(e) => setModId(e.target.value)}>
            <option value="">No module — show directly in the semester</option>
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field group label="Icon">
        <IconPicker value={icon} onChange={setIcon} />
      </Field>
      <ClosedFields value={closed} onChange={setClosed} />
      <button onClick={save} disabled={saving} className={primaryBtn} style={primaryBtnStyle}>
        {saving ? "Saving..." : "Save"}
      </button>
    </CommitteeDialog>
  );
}
