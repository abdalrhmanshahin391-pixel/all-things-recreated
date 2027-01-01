import { useState } from "react";
import { Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { persistCourseSemester } from "@/lib/course-semester-store";

type SourceCourse = {
  id: string;
  title: string;
  year: number;
  semester?: number | null;
  price: number;
  category: string;
  exam_type: string;
  image_url: string | null;
  university_id: string | null;
};

/**
 * Makes a new Questions course with the same picture and settings but no topics and no questions.
 * It starts hidden, so students never open an empty course. The Paddle price belongs to the original
 * and is not copied. Both courses may point at the same picture: a new picture is always a new file.
 */
export function EmptyCourseCopy({ course, onCreated }: { course: SourceCourse; onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function create() {
    const title = name.trim();
    if (!title || busy) return;
    setBusy(true);
    try {
      const { data: auth } = await supabase.auth.getSession();
      const { data, error } = await (supabase.from("courses") as any)
        .insert({
          title,
          year: course.year,
          semester: course.semester ?? null,
          price: Number(course.price) || 0,
          category: course.category,
          exam_type: course.exam_type,
          kind: "questions",
          image_url: course.image_url,
          university_id: course.university_id,
          created_by: auth.session?.user.id ?? null,
          published: false,
        })
        .select("id")
        .single();
      if (error) throw error;
      if (course.semester) await persistCourseSemester(data.id, course.semester);
      toast.success(`"${title}" created. It is empty and hidden until you publish it.`);
      onCreated();
    } catch (e: any) {
      toast.error(e?.message || "Could not create the copy.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted"
      >
        <Copy size={14} /> Empty copy
      </button>
    );
  }

  return (
    <div className="w-full rounded-xl border border-border bg-card p-3">
      <label htmlFor="empty-copy-name" className="text-sm font-semibold text-foreground">
        Name of the new course
      </label>
      <p className="mt-0.5 text-xs text-muted-foreground">
        Same picture, year and settings as “{course.title}”, with no topics or questions. It stays hidden until you publish it.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <input
          id="empty-copy-name"
          autoFocus
          value={name}
          maxLength={200}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void create();
            }
          }}
          className="min-w-0 flex-1 basis-48 rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
        />
        <button
          type="button"
          disabled={!name.trim() || busy}
          onClick={() => void create()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Copy size={14} />} Create
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => setOpen(false)}
          className="rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-muted"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
