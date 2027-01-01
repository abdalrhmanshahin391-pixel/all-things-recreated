import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useCatalogue, type CatalogueYear } from "@/components/study/room/catalogue";
import { RECALL as c } from "@/components/study/room/menu-copy";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import "@/components/study/room/room.css";
import "@/components/study/room/courses.css";

type Kind = "question" | "points";
type RecallYearGroup = {
  year: number;
  label: string;
  courses: { id: string; title: string }[];
};

const OTHER = "__other__";

const toGroups = (years: CatalogueYear[] = []): RecallYearGroup[] =>
  years.map((y) => ({
    year: y.year,
    label: y.name,
    courses: y.courses.map((x) => ({ id: x.id, title: x.title })),
  }));

/** The invitation at the end of the courses page. */
export function ExamRecall({ years }: { years: CatalogueYear[] }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="cs-recall" aria-labelledby="cs-recall-title">
      <div>
        <h2 id="cs-recall-title">{c.title}</h2>
        <p>{c.text}</p>
      </div>
      <button type="button" className="sr-btn" onClick={() => setOpen(true)}>
        {c.button}
      </button>
      <RecallDialog open={open} onOpenChange={setOpen}>
        <RecallForm groups={toGroups(years)} onClose={() => setOpen(false)} />
      </RecallDialog>
    </section>
  );
}

/** The same form opened from the side menu, on any page: it reads the courses itself. */
export function MenuRecall({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <RecallDialog open={open} onOpenChange={onOpenChange}>
      <MenuRecallForm onClose={() => onOpenChange(false)} />
    </RecallDialog>
  );
}

function MenuRecallForm({ onClose }: { onClose: () => void }) {
  const { isAdmin } = useAuth();
  const { years } = useCatalogue(isAdmin);
  return <RecallForm groups={toGroups(years)} onClose={onClose} />;
}

/** What is inside is there only while it is open, so the form always starts empty. */
function RecallDialog({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sr sr-dialog">{children}</DialogContent>
    </Dialog>
  );
}

/**
 * "Exam recall": anyone (signed in or not) sends a question or the points an
 * exam asked about. Saved in support_requests with category "exam_recall";
 * the team reads them in Admin → Exam Recalls (lib/exam-recalls.ts takes the message apart again).
 */
function RecallForm({ groups, onClose }: { groups: RecallYearGroup[]; onClose: () => void }) {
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
    supabase.auth.getSession().then(({ data }) => {
      setUserEmail(data?.session?.user?.email ?? null);
      setUserId(data?.session?.user?.id ?? null);
    });
  }, []);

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
    const yearLabel = year === OTHER ? yearOther.trim() : (group?.label ?? "");
    const courseTitle =
      course === OTHER || year === OTHER
        ? courseOther.trim()
        : (group?.courses.find((c) => c.id === course)?.title ?? "");
    if (!yearLabel) return toast.error("Please choose the year.");
    if (!courseTitle) return toast.error("Please choose the material.");
    if (text.trim().length < 10)
      return toast.error("Please write a bit more (at least 10 characters).");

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
        subject:
          `[Exam recall] ${yearLabel} · ${courseTitle}${exam.trim() ? ` · ${exam.trim()}` : ""}`.slice(
            0,
            200,
          ),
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

  return (
    <>
      {done ? (
        <>
          <DialogTitle>{c.thanks}</DialogTitle>
          <DialogDescription>{c.thanksText}</DialogDescription>
          <div className="sr-dialog-go">
            <button type="button" className="sr-btn sr-btn-quiet" onClick={reset}>
              Add another
            </button>
            <button type="button" className="sr-btn" onClick={onClose}>
              Close
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <DialogTitle>{c.dialog}</DialogTitle>
          <DialogDescription>{c.intro}</DialogDescription>
          <div className="sr-fields">
            <label className="sr-field sr-field-half">
              <span>Year</span>
              <select
                value={year}
                onChange={(e) => {
                  setYear(e.target.value);
                  setCourse("");
                }}
              >
                <option value="">Choose the year</option>
                {groups.map((g) => (
                  <option key={g.year} value={String(g.year)}>
                    {g.label}
                  </option>
                ))}
                <option value={OTHER}>Other</option>
              </select>
            </label>
            <label className="sr-field sr-field-half">
              <span>Course</span>
              {year === OTHER ? (
                <input
                  placeholder="Write its name"
                  value={courseOther}
                  maxLength={120}
                  onChange={(e) => setCourseOther(e.target.value)}
                />
              ) : (
                <select value={course} disabled={!year} onChange={(e) => setCourse(e.target.value)}>
                  <option value="">{year ? "Choose the course" : "Choose the year first"}</option>
                  {group?.courses.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.title}
                    </option>
                  ))}
                  <option value={OTHER}>Other</option>
                </select>
              )}
            </label>
            {year === OTHER && (
              <label className="sr-field">
                <span>Which year?</span>
                <input
                  placeholder="For example, 2nd year"
                  value={yearOther}
                  maxLength={60}
                  onChange={(e) => setYearOther(e.target.value)}
                />
              </label>
            )}
            {year !== OTHER && course === OTHER && (
              <label className="sr-field">
                <span>Name of the course</span>
                <input
                  value={courseOther}
                  maxLength={120}
                  onChange={(e) => setCourseOther(e.target.value)}
                />
              </label>
            )}
            <fieldset className="sr-field">
              <legend>What do you remember?</legend>
              <div className="sr-pair">
                {(
                  [
                    ["question", "A full question"],
                    ["points", "Exam points"],
                  ] as const
                ).map(([k, l]) => (
                  <label key={k} className="sr-pick">
                    <input
                      type="radio"
                      name="recall-kind"
                      checked={kind === k}
                      onChange={() => setKind(k)}
                    />
                    <b>{l}</b>
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="sr-field">
              <span>{kind === "question" ? "The question" : "The points"}</span>
              <textarea
                placeholder={
                  kind === "question"
                    ? "The question and the options you remember"
                    : "The topics the exam focused on"
                }
                value={text}
                maxLength={3000}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            {kind === "question" && (
              <label className="sr-field">
                <span>
                  Correct answer <em>optional</em>
                </span>
                <input value={answer} maxLength={500} onChange={(e) => setAnswer(e.target.value)} />
              </label>
            )}
            <label className="sr-field">
              <span>
                Which exam? <em>optional</em>
              </span>
              <input
                placeholder="For example, midterm 2026"
                value={exam}
                maxLength={120}
                onChange={(e) => setExam(e.target.value)}
              />
            </label>
            {!userEmail && (
              <label className="sr-field">
                <span>
                  Email for a reply <em>optional</em>
                </span>
                <input
                  type="email"
                  value={contact}
                  maxLength={200}
                  onChange={(e) => setContact(e.target.value)}
                />
              </label>
            )}
          </div>
          <button type="submit" className="sr-btn sr-dialog-send" disabled={busy}>
            {busy ? "Sending" : "Send recall"}
          </button>
        </form>
      )}
    </>
  );
}
