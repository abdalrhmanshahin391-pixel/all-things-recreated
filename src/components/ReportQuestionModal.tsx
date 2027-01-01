import { useEffect, useState } from "react";
import { AlertCircle, Check } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import type { QuestionReportType } from "@/lib/question-reports.functions";
import "@/components/study/room/room.css";
import "@/components/report-question.css";

const REASONS: { type: QuestionReportType; label: string; desc: string }[] = [
  {
    type: "wrong_answer",
    label: "Wrong answer",
    desc: "The answer marked as correct is wrong or incomplete.",
  },
  {
    type: "wrong_question",
    label: "Problem in the question or options",
    desc: "Something is missing, or an option is repeated.",
  },
  {
    type: "unclear",
    label: "Not clear",
    desc: "The wording is confusing or can be read in more than one way.",
  },
  {
    type: "typo",
    label: "Spelling or translation mistake",
    desc: "A mistake in spelling, grammar or translation.",
  },
  { type: "other", label: "Something else", desc: "Any other problem with this question." },
];

/** The questions this student reported, kept on the device so the button stays closed after a reload. */
const sentKey = (userId: string | undefined) => `aqua-reported:${userId ?? "guest"}`;
const sentNow = new Set<string>();
function readSent(userId: string | undefined): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(sentKey(userId)) ?? "[]");
    return Array.isArray(list) ? list.map(String) : [];
  } catch {
    return [];
  }
}
const wasSent = (userId: string | undefined, id: string) =>
  sentNow.has(`${userId}:${id}`) || readSent(userId).includes(id);
function keepSent(userId: string | undefined, id: string) {
  sentNow.add(`${userId}:${id}`);
  try {
    localStorage.setItem(sentKey(userId), JSON.stringify([...readSent(userId), id].slice(-1000)));
  } catch {
    // Without storage it is remembered until the page is closed.
  }
}

/** "Report error" on a question, and its window. A question is reported once. */
export function ReportQuestionModal({
  questionId,
  questionStem,
  source = "course",
  sourceContext,
}: {
  questionId: string;
  questionStem?: string;
  source?: string;
  sourceContext?: string;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<QuestionReportType>("wrong_answer");
  const [comment, setComment] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "failed">("idle");
  const [reported, setReported] = useState(false);

  // The same button serves the next question too, so each question starts fresh.
  useEffect(() => {
    setReported(wasSent(user?.id, questionId));
    setOpen(false);
    setState("idle");
    setSelectedType("wrong_answer");
    setComment("");
  }, [questionId, user?.id]);

  async function handleSubmit() {
    if (state === "busy") return;
    setState("busy");
    try {
      if (!questionId?.trim()) throw new Error("question ID is missing");
      // 1. Get current logged-in user if available
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData?.session?.user;
      const userEmail = user?.email || "";
      const userId = user?.id || null;

      // 2. Prepare structured message and metadata
      const payloadMeta = JSON.stringify({
        questionId: questionId.trim(),
        questionStem: questionStem?.slice(0, 500) || null,
        reportType: selectedType,
        source: source || "course",
        sourceContext: sourceContext || null,
      });

      const messageBody = [
        `[Question Report: ${selectedType}]`,
        questionStem ? `Question: "${questionStem}"` : null,
        comment.trim() ? `Student Comment: ${comment.trim()}` : null,
        sourceContext ? `Course Context: ${sourceContext}` : null,
        `__META__:${payloadMeta}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      // 3. Direct client insert into support_requests (satisfies PostgreSQL RLS policy)
      const { error: insertErr } = await (supabase.from as any)("support_requests").insert({
        name: userEmail ? userEmail.split("@")[0].slice(0, 100) : "Student",
        email: (userEmail || "student@aquaqbank.com").slice(0, 200),
        category: "question_report",
        subject: `[Report: ${selectedType}] Q# ${questionId.slice(0, 20)}`.slice(0, 200),
        message: messageBody.slice(0, 4000),
        status: "new",
        admin_notes: "",
        user_id: userId,
      });

      if (insertErr) {
        console.warn(
          "Direct insert into support_requests failed, trying question_reports:",
          insertErr,
        );
        // Fallback: try dedicated question_reports table if it exists
        const { error: dedicatedErr } = await (supabase.from as any)("question_reports").insert({
          question_id: questionId,
          question_stem: questionStem?.slice(0, 1000) || null,
          question_source: source || "course",
          source_context: sourceContext || null,
          user_id: userId,
          user_email: userEmail || null,
          report_type: selectedType,
          comment: comment.trim() || null,
          status: "pending",
        });
        if (dedicatedErr) throw new Error(insertErr.message || dedicatedErr.message);
      } else {
        // Also fire-and-forget to question_reports table if it exists
        (supabase.from as any)("question_reports")
          .insert({
            question_id: questionId,
            question_stem: questionStem?.slice(0, 1000) || null,
            question_source: source || "course",
            source_context: sourceContext || null,
            user_id: userId,
            user_email: userEmail || null,
            report_type: selectedType,
            comment: comment.trim() || null,
            status: "pending",
          })
          .then(() => {})
          .catch(() => {});
      }

      keepSent(user?.id, questionId);
      setReported(true);
      setState("sent");
    } catch (err) {
      console.error("Report submit error:", err);
      setState("failed");
    }
  }

  return (
    <>
      <button type="button" className="rq-open" disabled={reported} onClick={() => setOpen(true)}>
        <AlertCircle size={14} aria-hidden="true" />
        Report error
      </button>
      <Dialog open={open} onOpenChange={(next) => state !== "busy" && setOpen(next)}>
        <DialogContent className="sr sr-dialog" dir="ltr">
          {state === "sent" ? (
            <div className="rq-thanks" role="status">
              <span>
                <Check size={28} strokeWidth={2.6} aria-hidden="true" />
              </span>
              <DialogTitle>Thank you for the report</DialogTitle>
              <DialogDescription>We will check this question.</DialogDescription>
              <button type="button" className="sr-btn" autoFocus onClick={() => setOpen(false)}>
                Done
              </button>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSubmit();
              }}
            >
              <DialogTitle>Report an error</DialogTitle>
              <DialogDescription>
                Tell us what is wrong with this question and we will check it.
              </DialogDescription>
              {questionStem?.trim() && (
                <p className="rq-stem" dir="auto">
                  {questionStem}
                </p>
              )}
              <div className="sr-fields">
                <fieldset className="sr-field">
                  <legend>What is the problem?</legend>
                  <div className="rq-reasons">
                    {REASONS.map((r) => (
                      <label key={r.type}>
                        <input
                          type="radio"
                          name="reportReason"
                          value={r.type}
                          checked={selectedType === r.type}
                          onChange={() => setSelectedType(r.type)}
                        />
                        <span>
                          <b>{r.label}</b>
                          <small>{r.desc}</small>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="sr-field">
                  <span>
                    More details <em>(optional)</em>
                  </span>
                  <textarea
                    dir="auto"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="For example, what the correct answer should be and why"
                    rows={3}
                    maxLength={1000}
                  />
                </label>
              </div>
              {state === "failed" && (
                <p role="alert" className="sr-say" data-bad="" style={{ marginTop: 16 }}>
                  The report was not sent. Check your connection and try again.
                </p>
              )}
              <div className="sr-dialog-go">
                <button
                  type="button"
                  className="sr-btn sr-btn-quiet"
                  disabled={state === "busy"}
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="sr-btn" disabled={state === "busy"}>
                  {state === "busy" ? "Sending…" : "Send report"}
                </button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
