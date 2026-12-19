import { useState } from "react";
import { CheckCircle2, Loader2, PenLine } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";

type Kind = "question" | "points";

/**
 * Students send what they remember from an exam (a full question or just the
 * points it asked about). Saved in support_requests with category
 * "exam_recall"; the team reviews them in Admin → Support.
 */
export function ExamRecallModal({ courseId, courseTitle }: { courseId: string; courseTitle: string }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("question");
  const [exam, setExam] = useState("");
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  function reset() {
    setKind("question");
    setExam("");
    setText("");
    setAnswer("");
    setDone(false);
  }

  async function submit() {
    if (text.trim().length < 10) {
      toast.error("Please write a bit more (at least 10 characters).");
      return;
    }
    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const user = data?.session?.user;
      const email = user?.email || "";
      const meta = JSON.stringify({ courseId, courseTitle, kind, exam: exam.trim() || null });
      const message = [
        `[Exam Recall: ${kind === "question" ? "question" : "exam points"}]`,
        `Course: ${courseTitle}`,
        exam.trim() ? `Exam: ${exam.trim()}` : null,
        `${kind === "question" ? "Question" : "Points"}:\n${text.trim()}`,
        answer.trim() ? `Answer / notes: ${answer.trim()}` : null,
        `__RECALL__:${meta}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const { error } = await (supabase.from as any)("support_requests").insert({
        name: email ? email.split("@")[0].slice(0, 100) : "Student",
        email: (email || "student@aquaqbank.com").slice(0, 200),
        category: "exam_recall",
        subject: `[Exam recall] ${courseTitle}${exam.trim() ? ` · ${exam.trim()}` : ""}`.slice(0, 200),
        message: message.slice(0, 4000),
        status: "new",
        admin_notes: "",
        user_id: user?.id || null,
      });
      if (error) throw error;
      setDone(true);
    } catch (e: any) {
      toast.error(e?.message || "Could not send. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const field =
    "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/40";

  return (
    <>
      <button
        type="button"
        onClick={() => {
          reset();
          setOpen(true);
        }}
        className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted transition"
      >
        <PenLine className="w-4 h-4 text-primary" />
        Add a question from your exam
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          {done ? (
            <div className="py-6 text-center">
              <CheckCircle2 className="mx-auto w-12 h-12 text-primary" />
              <h3 className="mt-3 text-lg font-bold">Thank you!</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Our team will review it and add it to the bank as a question.
              </p>
              <div className="mt-5 flex justify-center gap-2">
                <button className="rounded-full border border-border px-4 py-2 text-sm" onClick={reset}>
                  Add another
                </button>
                <button
                  className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                  onClick={() => setOpen(false)}
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Exam recall · {courseTitle}</DialogTitle>
                <DialogDescription>
                  Remember a question or a point your exam asked about? Send it and we'll review it and add it as a
                  question.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["question", "A full question"],
                      ["points", "Points the exam asked"],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setKind(k)}
                      className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                        kind === k ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <input
                  className={field}
                  placeholder="Which exam? (e.g. Midterm 2026) — optional"
                  value={exam}
                  maxLength={120}
                  onChange={(e) => setExam(e.target.value)}
                />
                <textarea
                  className={`${field} min-h-[130px]`}
                  placeholder={
                    kind === "question"
                      ? "Write the question and the options you remember…"
                      : "Write the topics / points the exam focused on…"
                  }
                  value={text}
                  maxLength={3000}
                  onChange={(e) => setText(e.target.value)}
                />
                {kind === "question" && (
                  <input
                    className={field}
                    placeholder="The answer you think is correct — optional"
                    value={answer}
                    maxLength={500}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                )}
              </div>

              <DialogFooter>
                <button
                  type="button"
                  disabled={busy}
                  onClick={submit}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  Send
                </button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
