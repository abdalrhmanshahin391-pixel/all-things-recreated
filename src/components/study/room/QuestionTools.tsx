import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderInput, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { QuestionImagePicker } from "@/components/admin/QuestionImagePicker";
import type { RoomQuestion } from "@/components/study/room/questions";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { coursePageKey } from "@/lib/course-page";
import { formatQuestionStem } from "@/lib/question-format";
import { deleteQuestionImage } from "@/lib/question-image";

/* An admin's tools on the question that is on screen: edit it, move it to another topic, delete it.
   The database itself lets only people who may edit the course do any of this. */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = (name: string) => (supabase.from as any)(name);
const LETTERS = "ABCDEFGHIJ";
const REFUSED =
  "Nothing was changed: you may not have permission. Sign in again and try once more.";

type Choice = { id: string; text: string; right: boolean };
type Draft = {
  stem: string;
  explanation: string;
  image: string | null;
  several: boolean;
  choices: Choice[];
};
type Act = { kind: "edit" | "move" | "delete"; q: RoomQuestion };

function why(e: unknown, otherwise: string) {
  const x = e as { code?: string; message?: string } | null;
  if (x?.code === "23505") return "That topic already has this same question.";
  return x?.message || otherwise;
}

/** What is wrong with a question as it is written now; null when it can be saved. */
export function problemWith(d: Draft): string | null {
  const choices = d.choices.filter((o) => o.text.trim());
  const right = choices.filter((o) => o.right).length;
  if (!d.stem.trim() && !d.image) return "Write the question or add a picture.";
  if (choices.length < 2) return "Write at least two choices.";
  if (!right) return "Mark the correct choice.";
  if (d.several && right < 2) return "Mark at least two correct choices.";
  return null;
}

async function readQuestion(id: string): Promise<Draft> {
  const { data, error } = await table("questions")
    .select(
      "stem,explanation,image_url,answer_mode,question_options(id,text,is_correct,sort_order)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("This question is no longer there.");
  const options = [...(data.question_options ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  return {
    stem: data.stem ?? "",
    explanation: data.explanation ?? "",
    image: data.image_url ?? null,
    several: data.answer_mode === "multiple",
    choices: options.map((o) => ({ id: o.id, text: o.text ?? "", right: !!o.is_correct })),
  };
}

/**
 * The choices keep their ids, so that a student who is in the middle of this question keeps the
 * answer they chose; and at no moment is the question without choices.
 */
async function saveQuestion(id: string, d: Draft) {
  const changed = await table("questions")
    .update({
      stem: formatQuestionStem(d.stem.trim()),
      explanation: d.explanation.trim() || null,
      image_url: d.image,
      answer_mode: d.several ? "multiple" : "single",
    })
    .eq("id", id)
    .select("id");
  if (changed.error) throw changed.error;
  if (!changed.data?.length) throw new Error(REFUSED);
  const rows = d.choices
    .filter((o) => o.text.trim())
    .map((o, i) => ({
      id: o.id,
      question_id: id,
      label: LETTERS[i] ?? String(i + 1),
      text: o.text.trim(),
      is_correct: o.right,
      sort_order: i,
    }));
  const kept = await table("question_options").upsert(rows, { onConflict: "id" });
  if (kept.error) throw kept.error;
  const gone = await table("question_options")
    .delete()
    .eq("question_id", id)
    .not("id", "in", `(${rows.map((r) => r.id).join(",")})`);
  if (gone.error) throw gone.error;
}

async function changeOne(
  run: PromiseLike<{ data: { id: string }[] | null; error: unknown }>,
): Promise<void> {
  const { data, error } = await run;
  if (error) throw error;
  // A refused change raises no error, it only changes nothing.
  if (!data?.length) throw new Error(REFUSED);
}

type Section = { id: string; name: string; topics: { id: string; name: string }[] };
async function readSections(courseId: string): Promise<Section[]> {
  const { data, error } = await table("subject_groups")
    .select("id,name,sort_order,subjects(id,name,sort_order)")
    .eq("course_id", courseId)
    .order("sort_order");
  if (error) throw error;
  type Row = { id: string; name: string; sort_order: number };
  return ((data ?? []) as (Row & { subjects: Row[] | null })[]).map((g) => ({
    id: g.id,
    name: g.name,
    topics: [...(g.subjects ?? [])].sort((a, b) => a.sort_order - b.sort_order),
  }));
}

export function useQuestionTools({
  courseId,
  enabled,
  onChanged,
  onDeleted,
}: {
  courseId: string;
  enabled: boolean;
  /** Edited or moved: read it again. */
  onChanged: (questionId: string) => Promise<void>;
  onDeleted: (questionId: string) => void;
}): { open: boolean; buttons: (q: RoomQuestion) => ReactNode; windows: ReactNode } {
  const [act, setAct] = useState<Act | null>(null);
  const client = useQueryClient();
  const close = () => setAct(null);
  const others = () => {
    void client.invalidateQueries({ queryKey: coursePageKey(courseId) });
    void client.invalidateQueries({ queryKey: ["study-mode", courseId] });
  };
  const changed = async (id: string, said: string) => {
    close();
    others();
    try {
      await onChanged(id);
      toast.success(said);
    } catch {
      toast.warning(`${said} Reload the page to see the change.`);
    }
  };
  if (!enabled) return { open: false, buttons: () => null, windows: null };
  return {
    open: !!act,
    buttons: (q) => (
      <>
        <button type="button" className="sr-tool" onClick={() => setAct({ kind: "edit", q })}>
          <Pencil size={16} aria-hidden="true" />
          Edit
        </button>
        <button type="button" className="sr-tool" onClick={() => setAct({ kind: "move", q })}>
          <FolderInput size={16} aria-hidden="true" />
          Move
        </button>
        <button
          type="button"
          className="sr-tool"
          data-bad=""
          onClick={() => setAct({ kind: "delete", q })}
        >
          <Trash2 size={16} aria-hidden="true" />
          Delete
        </button>
      </>
    ),
    windows: (
      <>
        {act?.kind === "edit" && (
          <EditWindow
            id={act.q.id}
            onClose={close}
            onDone={() => changed(act.q.id, "The question was saved.")}
          />
        )}
        {act?.kind === "move" && (
          <MoveWindow
            courseId={courseId}
            q={act.q}
            onClose={close}
            onDone={(topic) => changed(act.q.id, `The question was moved to "${topic}".`)}
          />
        )}
        {act?.kind === "delete" && (
          <DeleteWindow
            id={act.q.id}
            onClose={close}
            onDone={() => {
              close();
              others();
              onDeleted(act.q.id);
              toast.success("The question was deleted.");
            }}
          />
        )}
      </>
    ),
  };
}

function Failed({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="sr-say" data-bad="" style={{ marginTop: 16 }}>
      {children}
    </p>
  ) : null;
}

function EditWindow({
  id,
  onClose,
  onDone,
}: {
  id: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const stored = useQuery({
    queryKey: ["question-to-edit", id],
    queryFn: () => readQuestion(id),
    // Always as it is now, and never read again under the admin's hands.
    gcTime: 0,
    staleTime: Infinity,
  });
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent
        className="sr sr-dialog sr-dialog-wide"
        // A press beside the window does not throw away what was written.
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogTitle>Edit this question</DialogTitle>
        <DialogDescription>Every student sees the change.</DialogDescription>
        {stored.isError && <Failed>{why(stored.error, "It could not be opened.")}</Failed>}
        {stored.isPending && (
          <p className="sr-muted" role="status" style={{ marginTop: 24 }}>
            Opening…
          </p>
        )}
        {stored.data && (
          <EditForm
            id={id}
            stored={stored.data}
            busy={busy}
            setBusy={setBusy}
            onClose={onClose}
            onDone={onDone}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

const emptyChoice = (): Choice => ({ id: crypto.randomUUID(), text: "", right: false });

export function EditForm({
  id,
  stored,
  busy,
  setBusy,
  onClose,
  onDone,
}: {
  id: string;
  stored: Draft;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  onClose: () => void;
  onDone: () => void;
}) {
  const [d, setDraft] = useState<Draft>(() => ({
    ...stored,
    choices: stored.choices.length ? stored.choices : [emptyChoice(), emptyChoice()],
  }));
  const [failed, setFailed] = useState<string | null>(null);
  const set = (part: Partial<Draft>) => setDraft((x) => ({ ...x, ...part }));
  const mark = (choice: string) =>
    set({
      choices: d.choices.map((o) =>
        o.id === choice
          ? { ...o, right: d.several ? !o.right : true }
          : d.several
            ? o
            : { ...o, right: false },
      ),
    });
  const save = async () => {
    const problem = problemWith(d);
    setFailed(problem);
    if (problem) return;
    setBusy(true);
    try {
      await saveQuestion(id, d);
      // Only now is it safe to remove the picture that was there.
      if (stored.image && stored.image !== d.image)
        void deleteQuestionImage(stored.image).catch(() => {});
      onDone();
    } catch (e) {
      setFailed(why(e, "It could not be saved. Try again."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="sr-fields">
        <label className="sr-field">
          <span>Question</span>
          <textarea
            dir="auto"
            value={d.stem}
            disabled={busy}
            onChange={(e) => set({ stem: e.target.value })}
          />
        </label>
        <QuestionImagePicker path={d.image} onChange={(image) => set({ image })} />
        <fieldset className="sr-field" disabled={busy}>
          <legend>
            Choices{" "}
            <em>press the letter of {d.several ? "every correct one" : "the correct one"}</em>
          </legend>
          <ul className="sr-choices">
            {d.choices.map((o, i) => (
              <li key={o.id}>
                <button
                  type="button"
                  className="sr-choice-mark"
                  aria-pressed={o.right}
                  aria-label={`Choice ${LETTERS[i]} is correct`}
                  onClick={() => mark(o.id)}
                >
                  {LETTERS[i]}
                </button>
                <input
                  className="sr-input"
                  dir="auto"
                  value={o.text}
                  aria-label={`Choice ${LETTERS[i]}`}
                  onChange={(e) =>
                    set({
                      choices: d.choices.map((x) =>
                        x.id === o.id ? { ...x, text: e.target.value } : x,
                      ),
                    })
                  }
                />
                <button
                  type="button"
                  className="sr-round"
                  disabled={d.choices.length <= 2}
                  aria-label={`Remove choice ${LETTERS[i]}`}
                  title="Remove this choice"
                  onClick={() => set({ choices: d.choices.filter((x) => x.id !== o.id) })}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <div className="sr-choices-more">
            {d.choices.length < LETTERS.length && (
              <button
                type="button"
                className="sr-tool"
                onClick={() => set({ choices: [...d.choices, emptyChoice()] })}
              >
                <Plus size={16} aria-hidden="true" />
                Add a choice
              </button>
            )}
            <label>
              <input
                type="checkbox"
                checked={d.several}
                onChange={(e) => {
                  const several = e.target.checked;
                  const first = d.choices.find((o) => o.right)?.id;
                  set({
                    several,
                    choices: several
                      ? d.choices
                      : d.choices.map((o) => ({ ...o, right: o.id === first })),
                  });
                }}
              />
              More than one is correct
            </label>
          </div>
        </fieldset>
        <label className="sr-field">
          <span>Explanation</span>
          <textarea
            dir="auto"
            value={d.explanation}
            disabled={busy}
            onChange={(e) => set({ explanation: e.target.value })}
          />
        </label>
      </div>
      <Failed>{failed}</Failed>
      <div className="sr-dialog-go">
        <button type="button" className="sr-btn sr-btn-quiet" disabled={busy} onClick={onClose}>
          Cancel
        </button>
        <button type="submit" className="sr-btn" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}

function MoveWindow({
  courseId,
  q,
  onClose,
  onDone,
}: {
  courseId: string;
  q: RoomQuestion;
  onClose: () => void;
  onDone: (topic: string) => void;
}) {
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const sections = useQuery({
    queryKey: ["sections-to-move-to", courseId],
    queryFn: () => readSections(courseId),
    staleTime: 0,
  });
  const topics = (sections.data ?? []).flatMap((g) => g.topics);
  const here = topics.find((t) => t.id === q.subjectId);
  const target = topics.find((t) => t.id === to);
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sr sr-dialog">
        <DialogTitle>Move this question</DialogTitle>
        <DialogDescription>
          {here && (
            <>
              It is in <b>{here.name}</b>.{" "}
            </>
          )}
          Students' answers and flags go with it.
        </DialogDescription>
        <div className="sr-fields">
          <label className="sr-field">
            <span>Move to</span>
            <select
              value={to}
              disabled={busy || !sections.data}
              onChange={(e) => setTo(e.target.value)}
            >
              <option value="">{sections.isPending ? "Opening…" : "Choose a topic"}</option>
              {(sections.data ?? [])
                .filter((g) => g.topics.some((t) => t.id !== q.subjectId))
                .map((g) => (
                  <optgroup key={g.id} label={g.name}>
                    {g.topics
                      .filter((t) => t.id !== q.subjectId)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                  </optgroup>
                ))}
            </select>
          </label>
        </div>
        <Failed>
          {failed ??
            (sections.isError
              ? "The sections could not be opened. Close this and try again."
              : null)}
        </Failed>
        <div className="sr-dialog-go">
          <button type="button" className="sr-btn sr-btn-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="sr-btn"
            disabled={busy || !target}
            onClick={async () => {
              if (!target) return;
              setBusy(true);
              setFailed(null);
              try {
                await changeOne(
                  table("questions").update({ subject_id: target.id }).eq("id", q.id).select("id"),
                );
                onDone(target.name);
              } catch (e) {
                setFailed(why(e, "It could not be moved. Try again."));
                setBusy(false);
              }
            }}
          >
            {busy ? "Moving…" : "Move"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function DeleteWindow({
  id,
  onClose,
  onDone,
}: {
  id: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sr sr-dialog">
        <DialogTitle>Delete this question?</DialogTitle>
        <DialogDescription>
          It will be deleted for everyone, with the students' answers to it. This can't be undone.
        </DialogDescription>
        <Failed>{failed}</Failed>
        <div className="sr-dialog-go">
          <button type="button" className="sr-btn sr-btn-quiet" disabled={busy} onClick={onClose}>
            Keep it
          </button>
          <button
            type="button"
            className="sr-btn sr-btn-bad"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setFailed(null);
              try {
                await changeOne(table("questions").delete().eq("id", id).select("id"));
                onDone();
              } catch (e) {
                setFailed(why(e, "It could not be deleted. Try again."));
                setBusy(false);
              }
            }}
          >
            {busy ? "Deleting…" : "Delete"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
