import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Pencil, Plus, Trash2 } from "lucide-react";
import { useCourseOptions, yearLabel } from "@/lib/course-options";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { YEAR_PHOTOS } from "@/components/home/front/photos";
import { count, IconButton } from "@/components/committee/parts";
import {
  CommitteeDialog,
  Field,
  inputCls,
  primaryBtn,
  primaryBtnStyle,
} from "@/components/committee/Dialog";

export type SubjectCourse = {
  id: string;
  subject_id: string;
  course_id: string;
  offer_label: string | null;
  original_price: number | null;
  promo_price: number | null;
  note: string | null;
  sort_order: number;
  course?: {
    id: string;
    title: string;
    price: number;
    image_url: string | null;
    published: boolean;
    kind?: string | null;
    year?: number | null;
  } | null;
};

function money(v: number | null | undefined) {
  if (v === null || v === undefined) return null;
  return Number(v) <= 0 ? "Free" : `$${Number(v).toFixed(2).replace(/\.00$/, "")}`;
}

/** The question courses of a subject: the way from its books to its questions. */
export function LinkedCourses({
  subjectId,
  canManage,
  year,
}: {
  subjectId: string;
  canManage: boolean;
  /** its photograph stands in for a course that has no picture */
  year: number;
}) {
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
    <section className="cm-sec" aria-labelledby="cm-courses-title">
      <div className="cm-sec-top">
        <h2 id="cm-courses-title">{items.length > 1 ? "Related courses" : "Related course"}</h2>
        {canManage && (
          <button type="button" onClick={() => setForm({ editing: null })} className="cm-btn">
            <Plus size={17} aria-hidden="true" /> Link a course
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <p className="cm-small">No course linked to this subject yet.</p>
      ) : (
        <ul className="cm-courses">
          {items.map((l) => {
            const before = money(l.original_price ?? l.course?.price ?? null);
            const after = money(l.promo_price);
            const isLectures = l.course?.kind === "lectures";
            const qCount = counts?.[l.course_id];
            const img = l.course?.image_url || YEAR_PHOTOS[year === 0 ? "zero" : year]?.src;
            return (
              <li key={l.id}>
                <Link
                  to={isLectures ? "/lectures/$courseId" : "/courses/$courseId"}
                  params={{ courseId: l.course_id }}
                  className="cm-course"
                >
                  <span className="cm-course-photo">
                    {img && <img src={img} alt="" loading="lazy" />}
                  </span>
                  <span className="cm-course-words">
                    <small>{listedYear(yearLabel(l.course?.year, options), isLectures)}</small>
                    <b>
                      <bdi>{l.course?.title ?? "Course"}</bdi>
                    </b>
                    {!isLectures && !!qCount && <span>{count(qCount, "question")}</span>}
                    {l.note && <span>{l.note}</span>}
                    {(l.offer_label || after) && (
                      <span className="cm-offer">
                        {l.offer_label && <span className="cm-tag">{l.offer_label}</span>}
                        {after && before && before !== after && <s>{before}</s>}
                        {after && <strong>{after}</strong>}
                      </span>
                    )}
                  </span>
                  <span className="cm-go">
                    Open
                    <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
                  </span>
                </Link>
                {canManage && (
                  <div className="cm-over-tools">
                    <IconButton
                      icon={Pencil}
                      label="Edit"
                      onClick={() => setForm({ editing: l })}
                    />
                    <IconButton icon={Trash2} label="Remove" danger onClick={() => remove(l)} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {form && (
        <LinkCourseForm
          subjectId={subjectId}
          editing={form.editing}
          nextSort={items.length + 1}
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null);
            invalidate();
          }}
        />
      )}
    </section>
  );
}

const listedYear = (year: string, lectures: boolean) =>
  `${year}, ${lectures ? "lectures" : "questions"}`;

function LinkCourseForm({
  subjectId,
  editing,
  nextSort,
  onClose,
  onSaved,
}: {
  subjectId: string;
  editing: SubjectCourse | null;
  nextSort: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [courseId, setCourseId] = useState(editing?.course_id ?? "");
  const [label, setLabel] = useState(editing?.offer_label ?? "");
  const [before, setBefore] = useState(
    editing?.original_price != null ? String(editing.original_price) : "",
  );
  const [after, setAfter] = useState(
    editing?.promo_price != null ? String(editing.promo_price) : "",
  );
  const [note, setNote] = useState(editing?.note ?? "");
  const [saving, setSaving] = useState(false);

  const options = useCourseOptions();
  const { data: courses } = useQuery({
    queryKey: ["all-courses-for-link-by-year"],
    queryFn: async () => {
      const { data } = await supabase
        .from("courses")
        .select("id,title,price,kind,year")
        .order("title");
      return (data ?? []) as Array<{
        id: string;
        title: string;
        price: number;
        kind: string | null;
        year: number | null;
      }>;
    },
    staleTime: 5 * 60_000,
  });

  // the courses grouped by their year, in the order the years are set up in Admin → Courses
  const byYear = (() => {
    const order = new Map(options.year.map((o, i) => [Number(o.value), i]));
    const groups = new Map<
      string,
      { label: string; rank: number; list: NonNullable<typeof courses> }
    >();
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
    <CommitteeDialog title={editing ? "Edit course link" : "Link a course"} onClose={onClose}>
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
          <p className="cm-small">
            <b>{yearLabel(picked.year, options)}</b>,{" "}
            {picked.kind === "lectures" ? "lecture course" : "questions course"}
          </p>
        )}
      </Field>
      <Field label="Offer label (optional)">
        <input
          className={inputCls}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="e.g. Limited offer"
        />
      </Field>
      <div className="cm-halves">
        <Field label="Old price (USD)">
          <input
            className={inputCls}
            inputMode="decimal"
            value={before}
            onChange={(e) => setBefore(e.target.value)}
            placeholder="100"
          />
        </Field>
        <Field label="New price (USD)">
          <input
            className={inputCls}
            inputMode="decimal"
            value={after}
            onChange={(e) => setAfter(e.target.value)}
            placeholder="0 = Free"
          />
        </Field>
      </div>
      <Field label="Short note (optional)">
        <input
          className={inputCls}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Covers this subject's exam questions"
        />
      </Field>
      <p className="cm-small">
        Prices here are shown as a promo label only. The real checkout price stays what you set in
        Admin → Courses.
      </p>
      <button onClick={save} disabled={saving} className={primaryBtn} style={primaryBtnStyle}>
        {saving ? "Saving..." : "Save"}
      </button>
    </CommitteeDialog>
  );
}
