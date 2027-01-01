import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Check, Copy, Mail, RotateCcw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { readRecall, type Recall, type RecallRow } from "@/lib/exam-recalls";
import { guardRedirect } from "@/lib/guard-redirect";
import "@/components/admin/recalls.css";

export const Route = createFileRoute("/admin/recalls")({
  head: () => ({
    meta: [
      { title: "Exam recalls — Admin" },
      { name: "description", content: "What students remember from their exams." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminRecalls,
});

/** The most the database gives in one answer. */
const MOST = 1000;
type Show = "new" | "done" | "all";

function AdminRecalls() {
  const { isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const [recalls, setRecalls] = useState<Recall[] | null>(null);
  const [failed, setFailed] = useState("");
  const [show, setShow] = useState<Show>("all");
  const [year, setYear] = useState("");
  const [course, setCourse] = useState("");
  const [find, setFind] = useState("");

  useEffect(() => {
    if (!loading && !isAdmin) guardRedirect(navigate);
  }, [loading, isAdmin, navigate]);

  const load = useCallback(async () => {
    setFailed("");
    const { data, error } = await (supabase.from as any)("support_requests")
      .select("id, ticket_no, name, email, subject, message, status, created_at")
      .eq("category", "exam_recall")
      .order("created_at", { ascending: false })
      .limit(MOST);
    if (error) return setFailed(error.message);
    setRecalls(((data ?? []) as RecallRow[]).map(readRecall));
  }, []);
  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin, load]);

  async function mark(r: Recall, done: boolean) {
    const status = done ? "resolved" : "new";
    const { error } = await (supabase.from as any)("support_requests")
      .update({ status })
      .eq("id", r.id);
    if (error) return toast.error(error.message);
    setRecalls((all) => (all ?? []).map((x) => (x.id === r.id ? { ...x, done } : x)));
  }

  async function remove(r: Recall) {
    const { error } = await (supabase.from as any)("support_requests").delete().eq("id", r.id);
    if (error) return toast.error(error.message);
    setRecalls((all) => (all ?? []).filter((x) => x.id !== r.id));
    toast.success("Recall deleted");
  }

  const all = useMemo(() => recalls ?? [], [recalls]);
  const years = useMemo(() => [...new Set(all.map((r) => r.year).filter(Boolean))].sort(), [all]);
  const courses = useMemo(
    () =>
      [...new Set(all.filter((r) => !year || r.year === year).map((r) => r.course))]
        .filter(Boolean)
        .sort(),
    [all, year],
  );
  const term = find.trim().toLowerCase();
  const inPlace = all.filter(
    (r) =>
      (!year || r.year === year) &&
      (!course || r.course === course) &&
      (!term ||
        `${r.text} ${r.answer} ${r.exam} ${r.course} ${r.name} ${r.email}`
          .toLowerCase()
          .includes(term)),
  );
  const list = inPlace.filter((r) => show === "all" || r.done === (show === "done"));
  const tabs: [Show, string, number][] = [
    ["all", "All", inPlace.length],
    ["new", "New", inPlace.filter((r) => !r.done).length],
    ["done", "Done", inPlace.filter((r) => r.done).length],
  ];

  return (
    <>
      <main className="fp-wrap rc">
        <h1>Exam recalls</h1>
        <p>What students wrote in “Add an exam recall”. The newest is first.</p>

        {failed ? (
          <div className="rc-note" role="alert">
            <p>The recalls could not be loaded: {failed}</p>
            <button type="button" className="ad-quiet" onClick={() => void load()}>
              Try again
            </button>
          </div>
        ) : recalls === null ? (
          <p className="rc-note">Loading the recalls</p>
        ) : all.length === 0 ? (
          <p className="rc-note">No student has sent a recall yet. They will appear here.</p>
        ) : (
          <>
            <div className="rc-tools">
              <div className="rc-tabs" role="group" aria-label="Which recalls to show">
                {tabs.map(([key, name, count]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={show === key}
                    onClick={() => setShow(key)}
                  >
                    {name} <span>{count}</span>
                  </button>
                ))}
              </div>
              <select
                aria-label="Year"
                value={year}
                onChange={(e) => {
                  setYear(e.target.value);
                  setCourse("");
                }}
              >
                <option value="">Every year</option>
                {years.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
              <select
                aria-label="Course"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
              >
                <option value="">Every course</option>
                {courses.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <input
                type="search"
                aria-label="Search the recalls"
                placeholder="Search the recalls"
                value={find}
                onChange={(e) => setFind(e.target.value)}
              />
            </div>
            {all.length === MOST && (
              <p className="rc-note">Only the newest {MOST} recalls are shown.</p>
            )}
            {list.length === 0 ? (
              <p className="rc-note">No recall matches what you chose.</p>
            ) : (
              <ul className="rc-list">
                {list.map((r) => (
                  <RecallCard key={r.id} recall={r} onMark={mark} onRemove={remove} />
                ))}
              </ul>
            )}
          </>
        )}
      </main>
    </>
  );
}

function RecallCard({
  recall: r,
  onMark,
  onRemove,
}: {
  recall: Recall;
  onMark: (r: Recall, done: boolean) => Promise<unknown>;
  onRemove: (r: Recall) => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);

  async function run(job: () => Promise<unknown>) {
    setBusy(true);
    try {
      await job();
    } finally {
      setBusy(false);
      setAsking(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(r.answer ? `${r.text}\n\nAnswer: ${r.answer}` : r.text);
      toast.success("Copied");
    } catch {
      toast.error("Could not copy. Select the text instead.");
    }
  }

  return (
    <li className="rc-card" data-done={r.done || undefined}>
      <div className="rc-head">
        <h2>{r.course || "Exam recall"}</h2>
        <span className="rc-kind">{r.kind === "points" ? "Exam points" : "Question"}</span>
        {r.done && <span className="rc-kind rc-done">Done</span>}
      </div>
      <p className="rc-where">{[r.year, r.exam].filter(Boolean).join(" · ")}</p>
      <p className="rc-text" dir="auto">
        {r.text}
      </p>
      {r.answer && (
        <p className="rc-answer" dir="auto">
          <b>Student’s answer</b> {r.answer}
        </p>
      )}
      <div className="rc-foot">
        <p>
          {r.email ? r.email : "Sent without an email"}
          <br />
          {new Date(r.sent).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
        </p>
        {asking ? (
          <div className="rc-do">
            <span>Delete this recall for good?</span>
            <button
              type="button"
              className="ad-quiet ad-quiet-s rc-delete"
              disabled={busy}
              onClick={() => void run(() => onRemove(r))}
            >
              Delete
            </button>
            <button
              type="button"
              className="ad-quiet ad-quiet-s"
              disabled={busy}
              onClick={() => setAsking(false)}
            >
              Keep
            </button>
          </div>
        ) : (
          <div className="rc-do">
            <button
              type="button"
              className="ad-quiet ad-quiet-s"
              disabled={busy}
              onClick={() => void run(() => onMark(r, !r.done))}
            >
              {r.done ? (
                <RotateCcw size={16} aria-hidden="true" />
              ) : (
                <Check size={16} aria-hidden="true" />
              )}
              {r.done ? "Mark as new" : "Mark as done"}
            </button>
            <button type="button" className="ad-quiet ad-quiet-s" onClick={() => void copy()}>
              <Copy size={16} aria-hidden="true" /> Copy
            </button>
            {r.email && (
              <a
                className="ad-quiet ad-quiet-s"
                href={`mailto:${r.email}?subject=${encodeURIComponent(`Your exam recall: ${r.course}`)}`}
              >
                <Mail size={16} aria-hidden="true" /> Reply
              </a>
            )}
            <button
              type="button"
              className="ad-quiet ad-quiet-s"
              aria-label="Delete this recall"
              title="Delete this recall"
              onClick={() => setAsking(true)}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
