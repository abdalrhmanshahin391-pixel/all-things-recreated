import { useEffect, useMemo, useState } from "react";
import DOMPurify from "dompurify";
import { NOTES, SAVE_NOTE as c } from "@/components/study/room/menu-copy";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import "@/components/study/room/room.css";
import "@/components/study/room/notes.css";

export type SaveNotePayload = {
  courseId: string;
  subjectId: string | null;
  questionId: string | null;
  snippetHtml: string;
  snippetText: string;
};

/** The words just highlighted in an explanation, with room for the student's own, on their way to My notes. */
export function SaveNoteDialog({
  open,
  payload,
  userId,
  onClose,
  onSaved,
}: {
  open: boolean;
  payload: SaveNotePayload | null;
  userId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setNote("");
    setError(null);
  }, [open]);

  const html = useMemo(() => (payload ? DOMPurify.sanitize(payload.snippetHtml) : ""), [payload]);

  async function save() {
    if (!payload) return;
    setSaving(true);
    setError(null);
    const { error: err } = await supabase.from("notes").insert({
      user_id: userId,
      course_id: payload.courseId,
      subject_id: payload.subjectId,
      question_id: payload.questionId,
      snippet_html: html,
      snippet_text: payload.snippetText,
      user_note: note.trim(),
    });
    setSaving(false);
    if (err) {
      console.error("[notes] not saved", err);
      setError(c.failed);
      return;
    }
    onSaved();
    onClose();
  }

  return (
    <Dialog open={open && !!payload} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sr sr-dialog">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <DialogTitle>{c.title}</DialogTitle>
          <DialogDescription>{c.text}</DialogDescription>
          <div className="nt-saving" dir="auto">
            <div className="nt-text" dangerouslySetInnerHTML={{ __html: html }} />
          </div>
          <label className="sr-field nt-yours">
            <span>
              {NOTES.yours} <em>optional</em>
            </span>
            <textarea
              dir="auto"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={NOTES.placeholder}
            />
          </label>
          {error && (
            <p role="alert" className="sr-say" data-bad="" style={{ marginTop: 16 }}>
              {error}
            </p>
          )}
          <button type="submit" className="sr-btn sr-dialog-send" disabled={saving}>
            {saving ? NOTES.saving : c.save}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
