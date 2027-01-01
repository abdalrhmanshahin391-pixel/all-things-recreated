/** A row of support_requests with the category "exam_recall" (sent by ExamRecallModal.tsx). */
export type RecallRow = {
  id: string;
  ticket_no: number;
  name: string | null;
  email: string | null;
  subject: string | null;
  message: string | null;
  status: string;
  created_at: string;
};

export type Recall = {
  id: string;
  year: string;
  course: string;
  exam: string;
  kind: "question" | "points";
  /** The student's own words, without the lines the form puts around them. */
  text: string;
  answer: string;
  name: string;
  /** Empty when the student left none. */
  email: string;
  done: boolean;
  sent: string;
};

/** What the form writes when nobody is signed in and no email was given. */
const NO_EMAIL = "student@aquaqbank.com";

const line = (message: string, name: string) =>
  message.match(new RegExp(`^${name}: (.*)$`, "m"))?.[1]?.trim() ?? "";

export function readRecall(row: RecallRow): Recall {
  const full = (row.message ?? "").replace(/\r\n/g, "\n");
  const mark = full.lastIndexOf("__RECALL__:");
  const message = (mark < 0 ? full : full.slice(0, mark)).trim();
  let meta: Record<string, unknown> = {};
  try {
    if (mark >= 0) meta = JSON.parse(full.slice(mark + "__RECALL__:".length)) ?? {};
  } catch {
    // A very long recall is cut at its end: its first lines say the same.
  }
  const word = (key: string, name: string) =>
    typeof meta[key] === "string" ? (meta[key] as string) : line(message, name);

  const start = message.match(/^(Question|Points):\n/m);
  let text = start ? message.slice(start.index! + start[0].length) : message;
  let answer = "";
  const end = start ? text.lastIndexOf("\n\nAnswer / notes: ") : -1;
  if (end >= 0) {
    answer = text.slice(end + "\n\nAnswer / notes: ".length).trim();
    text = text.slice(0, end);
  }

  return {
    id: row.id,
    year: word("yearLabel", "Year"),
    course: word("courseTitle", "Material"),
    exam: word("exam", "Exam"),
    kind: meta.kind === "points" || start?.[1] === "Points" ? "points" : "question",
    text: text.trim() || (row.subject ?? ""),
    answer,
    name: row.name ?? "",
    email: row.email && row.email !== NO_EMAIL ? row.email : "",
    done: row.status === "resolved" || row.status === "closed",
    sent: row.created_at,
  };
}
