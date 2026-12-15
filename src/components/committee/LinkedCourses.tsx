import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, GraduationCap, ListChecks, Pencil, PlayCircle, Plus, Trash2 } from "lucide-react";
import { useCourseOptions, yearLabel } from "@/lib/course-options";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { CommitteeDialog, Field, inputCls, primaryBtn, primaryBtnStyle } from "@/components/committee/Dialog";

export type SubjectCourse = {
  id: string;
  subject_id: string;
  course_id: string;
  offer_label: string | null;
  original_price: number | null;
  promo_price: number | null;
  note: string | null;
  sort_order: number;
  course?: { id: string; title: string; price: number; image_url: string | null; published: boolean; kind?: string | null; year?: number | null } | null;
};

const BRAND = "linear-gradient(135deg,#635BFF 0%,#FF5C8A 60%,#FF8A3D 100%)";

function money(v: number | null | undefined) {
  if (v === null || v === undefined) return null;
  return Number(v) <= 0 ? "Free" : `$${Number(v).toFixed(2).replace(/\.00$/, "")}`;
}

export function LinkedCourses({ subjectId, canManage, tone }: { subjectId: string; canManage: boolean; tone?: "aqua" }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<{ editing: SubjectCourse | null } | null>(null);

  const options = useCourseOptions();
  // One list of links per subject: the University page and the AQUA page show the same subject, so a course linked
  // on either one appears on both.
  const { data: links } = useQuery({
    queryKey: ["committee-subject-courses", subjectId],
    queryFn: async (): Promise<SubjectCourse[]> => {
      const { data, error } = await supabase
        .from("committee_subject_courses")
        .select("*, course:courses(id,title,price,image_url,published,kind,year)")
        .eq("subject_id", subjectId)
        .order("sort_order");
      if (error) throw error;
      return (data ?? []) as unknown as SubjectCourse[];
    },
    staleTime: 60_000,
  });

  const courseIds = (links ?? []).map((l) => l.course_id).sort();
  const { data: counts } = useQuery({
    queryKey: ["committee-linked-course-counts", courseIds.join(",")],
    enabled: courseIds.length > 0,
    queryFn: async (): Promise<Record<string, number>> => {
      const { data } = await supabase.rpc("get_course_real_counts", { _course_ids: courseIds });
      const out: Record<string, number> = {};
      for (const r of (data ?? []) as Array<{ course_id: string; questions_count: number }>) {
        out[r.course_id] = Number(r.questions_count) || 0;
      }
      return out;
    },
    staleTime: 5 * 60_000,
  });

  function invalidate() {
    qc.invalidateQueries({ queryKey: ["committee-subject-courses", subjectId] });
  }

  async function remove(l: SubjectCourse) {
    if (!confirm("Remove this course from the subject?")) return;
    const { error } = await supabase.from("committee_subject_courses").delete().eq("id", l.id);
    if (error) return toast.error(error.message);
    toast.success("Course unlinked");
    invalidate();
  }

  const items = links ?? [];
  if (items.length === 0 && !canManage) return null;

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Related course{items.length === 1 ? "" : "s"}
        </div>
        {canManage && (
          <button
            type="button"
            onClick={() => setForm({ editing: null })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold border border-border bg-background hover:bg-muted"
          >
            <Plus size={13} /> Link a course
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          No course linked to this subject yet.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((l) => {
            const before = money(l.original_price ?? l.course?.price ?? null);
            const after = money(l.promo_price);
            const isLectures = l.course?.kind === "lectures";
            const qCount = counts?.[l.course_id];
            const img = l.course?.image_url;
            return (
              <div key={l.id} className="relative group">
                <Link
                  to={isLectures ? "/lectures/$courseId" : "/courses/$courseId"}
                  params={{ courseId: l.course_id }}
                  className="relative flex h-full min-h-[150px] flex-col overflow-hidden rounded-2xl border border-border p-4 text-white shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-lg"
                  style={{
                    background: tone === "aqua" ? "linear-gradient(135deg, #0f1b3d, #1d3263)" : BRAND,
                  }}
                >
                  {/* the course picture, blurred, behind a dark wash so the text always reads */}
                  {img && (
                    <img
                      src={img}
                      alt=""
                      loading="lazy"
                      className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover blur-[6px] transition-transform duration-500 group-hover:scale-[1.16]"
                    />
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/55 to-black/30" />

                  <div className="relative flex flex-wrap items-center gap-1.5 pr-16">
                    <span className="rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-slate-900">
                      {yearLabel(l.course?.year, options)}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/35 bg-black/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/90 backdrop-blur-sm">
                      {isLectures ? <PlayCircle size={11} /> : <GraduationCap size={11} />}
                      {isLectures ? "Lectures" : "Questions"}
                    </span>
                  </div>

                  <div className="relative mt-auto pt-6">
                    <div className="text-base font-extrabold leading-snug drop-shadow-sm line-clamp-2">
                      {l.course?.title ?? "Course"}
                    </div>
                    {!isLectures && (
                      <div className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-white/90">
                        <ListChecks size={15} className="text-[color:var(--gold,#f5c518)]" />
                        {qCount === undefined ? "…" : `${qCount.toLocaleString()} question${qCount === 1 ? "" : "s"}`}
                      </div>
                    )}
                    {l.note && <p className="mt-1 text-xs text-white/75 line-clamp-1">{l.note}</p>}

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {l.offer_label && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[color:var(--gold,#f5c518)] text-slate-900">
                          {l.offer_label}
                        </span>
                      )}
                      {after && (
                        <span className="text-sm font-bold text-white">
                          {before && before !== after && (
                            <span className="mr-2 text-xs font-medium text-white/60 line-through">{before}</span>
                          )}
                          {after}
                        </span>
                      )}
                      <span className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-white/90">
                        Open <ArrowRight size={14} />
                      </span>
                    </div>
                  </div>
                </Link>
                {canManage && (
                  <div className="absolute top-2 right-2 flex gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setForm({ editing: l }); }}
                      className="grid place-items-center h-7 w-7 rounded-md border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted"
                      aria-label="Edit link"
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); remove(l); }}
                      className="grid place-items-center h-7 w-7 rounded-md border border-border bg-background text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      aria-label="Remove link"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {form && (
        <LinkCourseForm
          subjectId={subjectId}
          editing={form.editing}
          nextSort={items.length + 1}
          tone={tone}
          onClose={() => setForm(null)}
          onSaved={() => { setForm(null); invalidate(); }}
        />
      )}
    </div>
  );
}

function LinkCourseForm({
  subjectId,
  editing,
  nextSort,
  tone,
  onClose,
  onSaved,
}: {
  subjectId: string;
  editing: SubjectCourse | null;
  nextSort: number;
  tone?: "aqua";
  onClose: () => void;
  onSaved: () => void;
}) {
  const [courseId, setCourseId] = useState(editing?.course_id ?? "");
  const [label, setLabel] = useState(editing?.offer_label ?? "");
  const [before, setBefore] = useState(editing?.original_price != null ? String(editing.original_price) : "");
  const [after, setAfter] = useState(editing?.promo_price != null ? String(editing.promo_price) : "");
  const [note, setNote] = useState(editing?.note ?? "");
  const [saving, setSaving] = useState(false);

  const options = useCourseOptions();
  const { data: courses } = useQuery({
    queryKey: ["all-courses-for-link-by-year"],
    queryFn: async () => {
      const { data } = await supabase.from("courses").select("id,title,price,kind,year").order("title");
      return (data ?? []) as Array<{ id: string; title: string; price: number; kind: string | null; year: number | null }>;
    },
    staleTime: 5 * 60_000,
  });

  // the courses grouped by their year, in the order the years are set up in Admin → Courses
  const byYear = (() => {
    const order = new Map(options.year.map((o, i) => [Number(o.value), i]));
    const groups = new Map<string, { label: string; rank: number; list: NonNullable<typeof courses> }>();
    for (const c of courses ?? []) {
      if (c.kind === "lectures") continue; // lectures were taken off the site
      const label = yearLabel(c.year, options);
      const g = groups.get(label) ?? { label, rank: order.get(Number(c.year)) ?? 99, list: [] };
      g.list.push(c);
      groups.set(label, g);
    }
    return [...groups.values()].sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label));
  })();
  const picked = (courses ?? []).find((c) => c.id === courseId);

  async function save() {
    if (!courseId) return toast.error("Pick a course");
    setSaving(true);
    const payload = {
      subject_id: subjectId,
      course_id: courseId,
      offer_label: label.trim() || null,
      original_price: before.trim() === "" ? null : Number(before),
      promo_price: after.trim() === "" ? null : Number(after),
      note: note.trim() || null,
    };
    const op = editing
      ? supabase.from("committee_subject_courses").update(payload).eq("id", editing.id)
      : supabase.from("committee_subject_courses").insert({ ...payload, sort_order: nextSort });
    const { error } = await op;
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(editing ? "Course link updated" : "Course linked");
    onSaved();
  }

  return (
    <CommitteeDialog tone={tone} title={editing ? "Edit course link" : "Link a course"} onClose={onClose}>
      <Field label="Course (questions or lectures)">
        <select className={inputCls} value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          <option value="">Select a course…</option>
          {byYear.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.list.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} · {g.label} · {c.kind === "lectures" ? "Lectures" : "Questions"}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {picked && (
          <p className="mt-1.5 text-xs text-muted-foreground">
            <b className="text-foreground">{yearLabel(picked.year, options)}</b> ·{" "}
            {picked.kind === "lectures" ? "Lecture course" : "Questions course"}
          </p>
        )}
      </Field>
      <Field label="Offer label (optional)">
        <input className={inputCls} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Limited offer" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Old price (USD)">
          <input className={inputCls} inputMode="decimal" value={before} onChange={(e) => setBefore(e.target.value)} placeholder="100" />
        </Field>
        <Field label="New price (USD)">
          <input className={inputCls} inputMode="decimal" value={after} onChange={(e) => setAfter(e.target.value)} placeholder="0 = Free" />
        </Field>
      </div>
      <Field label="Short note (optional)">
        <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Covers this subject's exam questions" />
      </Field>
      <p className="text-xs text-muted-foreground -mt-1 mb-3">
        Prices here are shown as a promo label only. The real checkout price stays what you set in Admin → Courses.
      </p>
      <button onClick={save} disabled={saving} className={primaryBtn} style={primaryBtnStyle}>
        {saving ? "Saving..." : "Save"}
      </button>
    </CommitteeDialog>
  );
}