import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Loader2, PenLine, Send } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";

type Kind = "question" | "points";
export type RecallYearGroup = { year: number; label: string; courses: { id: string; title: string }[] };

const OTHER = "__other__";

/**
 * "Exam recall": anyone (signed in or not) sends a question or the points an
 * exam asked about. Saved in support_requests with category "exam_recall";
 * the team reviews them in Admin → Support (filter "Exam recalls").
 */
export function ExamRecallModal({ groups }: { groups: RecallYearGroup[] }) {
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState("");
  const [yearOther, setYearOther] = useState("");
  const [course, setCourse] = useState("");
  const [courseOther, setCourseOther] = useState("");
  const [kind, setKind] = useState<Kind>("question");
  const [exam, setExam] = useState("");
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState("");
  const [contact, setContact] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) return;
    supabase.auth.getSession().then(({ data }) => {
      setUserEmail(data?.session?.user?.email ?? null);
      setUserId(data?.session?.user?.id ?? null);
    });
  }, [open]);

  const group = useMemo(() => groups.find((g) => String(g.year) === year), [groups, year]);

  function reset() {
    setYear("");
    setYearOther("");
    setCourse("");
    setCourseOther("");
    setKind("question");
    setExam("");
    setText("");
    setAnswer("");
    setDone(false);
  }

  async function submit() {
    const yearLabel = year === OTHER ? yearOther.trim() : group?.label ?? "";
    const courseTitle =
      course === OTHER || year === OTHER ? courseOther.trim() : group?.courses.find((c) => c.id === course)?.title ?? "";
    if (!yearLabel) return toast.error("Please choose the year.");
    if (!courseTitle) return toast.error("Please choose the material.");
    if (text.trim().length < 10) return toast.error("Please write a bit more (at least 10 characters).");

    setBusy(true);
    try {
      const email = (userEmail || contact.trim() || "").slice(0, 200);
      const meta = JSON.stringify({
        year: year === OTHER ? null : Number(year),
        yearLabel,
        courseId: course && course !== OTHER ? course : null,
        courseTitle,
        kind,
        exam: exam.trim() || null,
      });
      const message = [
        `[Exam Recall: ${kind === "question" ? "question" : "exam points"}]`,
        `Year: ${yearLabel}`,
        `Material: ${courseTitle}`,
        exam.trim() ? `Exam: ${exam.trim()}` : null,
        `${kind === "question" ? "Question" : "Points"}:\n${text.trim()}`,
        answer.trim() ? `Answer / notes: ${answer.trim()}` : null,
        `__RECALL__:${meta}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const { error } = await (supabase.from as any)("support_requests").insert({
        name: email ? email.split("@")[0].slice(0, 100) : "Student",
        email: email || "student@aquaqbank.com",
        category: "exam_recall",
        subject: `[Exam recall] ${yearLabel} · ${courseTitle}${exam.trim() ? ` · ${exam.trim()}` : ""}`.slice(0, 200),
        message: message.slice(0, 4000),
        status: "new",
        admin_notes: "",
        user_id: userId,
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
    "w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base sm:text-sm text-foreground outline-none transition focus:border-[color:var(--gold)] focus:ring-2 focus:ring-[color:var(--gold)]/25";
  const label = "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground";

  return (
    <>
      {/* Invitation card — sits under the page hero */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card/90 p-5 shadow-[var(--shadow-card)] backdrop-blur sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[color:var(--gold)]/40 bg-[color:var(--gold)]/10">
              <PenLine className="h-5 w-5 text-[color:var(--gold)]" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground sm:text-xl" style={{ fontFamily: "var(--font-heading)" }}>
                Just finished an exam?
              </h2>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
                Share a question you remember or the points it asked about. Our team reviews every recall and adds it to
                the bank.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              reset();
              setOpen(true);
            }}
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90 sm:w-auto"
          >
            <PenLine className="h-4 w-4" />
            Add exam recall
          </button>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-lg overflow-y-auto rounded-2xl p-5 sm:p-6">
          {done ? (
            <div className="py-6 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-[color:var(--gold)]" />
              <h3 className="mt-3 text-xl font-semibold" style={{ fontFamily: "var(--font-heading)" }}>
                Thank you!
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Our team will review it and add it to the bank as a question.
              </p>
              <div className="mt-6 flex flex-col-reverse justify-center gap-2 sm:flex-row">
                <button className="rounded-full border border-border px-5 py-2.5 text-sm font-medium" onClick={reset}>
                  Add another
                </button>
                <button
                  className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
                  onClick={() => setOpen(false)}
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <>
              <DialogHeader className="text-left">
                <DialogTitle className="text-xl" style={{ fontFamily: "var(--font-heading)" }}>
                  Exam recall
                </DialogTitle>
                <DialogDescription>Tell us what your exam asked. We'll review it and add it as a question.</DialogDescription>
              </DialogHeader>

              <div className="mt-2 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <span className={label}>Year</span>
                    <select
                      className={field}
                      value={year}
                      onChange={(e) => {
                        setYear(e.target.value);
                        setCourse("");
                      }}
                    >
                      <option value="">Choose year…</option>
                      {groups.map((g) => (
                        <option key={g.year} value={String(g.year)}>
                          {g.label}
                        </option>
                      ))}
                      <option value={OTHER}>Other</option>
                    </select>
                  </div>
                  <div>
                    <span className={label}>Material</span>
                    {year === OTHER ? (
                      <input
                        className={field}
                        placeholder="Write the material"
                        value={courseOther}
                        maxLength={120}
                        onChange={(e) => setCourseOther(e.target.value)}
                      />
                    ) : (
                      <select
                        className={field}
                        value={course}
                        disabled={!year}
                        onChange={(e) => setCourse(e.target.value)}
                      >
                        <option value="">{year ? "Choose material…" : "Choose year first"}</option>
                        {group?.courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                        <option value={OTHER}>Other</option>
                      </select>
                    )}
                  </div>
                </div>

                {year === OTHER && (
                  <input
                    className={field}
                    placeholder="Which year? (e.g. 2nd year)"
                    value={yearOther}
                    maxLength={60}
                    onChange={(e) => setYearOther(e.target.value)}
                  />
                )}
                {year !== OTHER && course === OTHER && (
                  <input
                    className={field}
                    placeholder="Write the material name"
                    value={courseOther}
                    maxLength={120}
                    onChange={(e) => setCourseOther(e.target.value)}
                  />
                )}

                <div>
                  <span className={label}>What do you remember?</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ["question", "A full question"],
                        ["points", "Exam points"],
                      ] as const
                    ).map(([k, l]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setKind(k)}
                        className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                          kind === k
                            ? "border-[color:var(--gold)] bg-[color:var(--gold)]/10 text-foreground"
                            : "border-border text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  className={field}
                  placeholder="Which exam? (optional)"
                  value={exam}
                  maxLength={120}
                  onChange={(e) => setExam(e.target.value)}
                />
                <textarea
                  className={`${field} min-h-[140px] resize-y`}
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
                    placeholder="Correct answer (optional)"
                    value={answer}
                    maxLength={500}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                )}
                {!userEmail && (
                  <input
                    className={field}
                    type="email"
                    placeholder="Email for a reply (optional)"
                    value={contact}
                    maxLength={200}
                    onChange={(e) => setContact(e.target.value)}
                  />
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={submit}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Send recall
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
