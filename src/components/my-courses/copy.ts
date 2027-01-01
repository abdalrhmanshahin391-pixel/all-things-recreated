/**
 * Every word of My Courses, in one place. The names of the years and semesters are the home page's
 * (COPY.years). Counted words change with the number, in Arabic as well: 3 كورسات, 11 كورسًا.
 */
type Counted = "course" | "topic" | "question";

const FORMS: { en: Record<Counted, [string, string]>; ar: Record<Counted, string[]> } = {
  en: {
    course: ["course", "courses"],
    topic: ["topic", "topics"],
    question: ["question", "questions"],
  },
  // One, two, 3 to 10, 11 to 99, the hundreds.
  ar: {
    course: ["كورس", "كورسان", "كورسات", "كورسًا", "كورس"],
    topic: ["موضوع", "موضوعان", "مواضيع", "موضوعًا", "موضوع"],
    question: ["سؤال", "سؤالان", "أسئلة", "سؤالًا", "سؤال"],
  },
};

export type Lang = "en" | "ar";

export const num = (n: number) => n.toLocaleString("en-US");

/** The word that goes with a number, without the number. */
export function word(lang: Lang, what: Counted, n: number): string {
  if (lang === "en") return FORMS.en[what][n === 1 ? 0 : 1];
  const forms = FORMS.ar[what];
  if (n === 1) return forms[0];
  if (n === 2) return forms[1];
  const rest = n % 100;
  return rest >= 3 && rest <= 10 ? forms[2] : rest >= 11 ? forms[3] : forms[4];
}

/** "12 topics", and in Arabic "موضوع واحد", "موضوعان", "12 موضوعًا". */
export function count(lang: Lang, what: Counted, n: number): string {
  if (lang === "ar" && n === 1) return `${word(lang, what, n)} واحد`;
  if (lang === "ar" && n === 2) return word(lang, what, n);
  return `${num(n)} ${word(lang, what, n)}`;
}

/** "today", "yesterday", "3 days ago", counted in calendar days on the student's own clock. */
export function ago(lang: Lang, iso: string, now = new Date()): string {
  const then = new Date(iso);
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;
  const days = Math.min(0, day(then) - day(now));
  const say = new Intl.RelativeTimeFormat(lang === "ar" ? "ar-u-nu-latn" : "en", {
    numeric: "auto",
  });
  if (days > -14) return say.format(days, "day");
  if (days > -60) return say.format(Math.round(days / 7), "week");
  return say.format(Math.round(days / 30), "month");
}

export const MY_COPY = {
  en: {
    title: "My courses",
    text: "Each column is one of your courses, and each band in it is a topic. Answer its questions and the band turns blue.",
    textFew: "In each bar, green is right, red is wrong and gray is not solved yet.",
    textPlain: "Everything you are studying, year by year.",
    figure: "Your courses, drawn by their topics. Pick one to go to it.",
    answered: "answered",
    lastIn: "You were last in",
    start: "Start",
    go: "Continue",
    soon: "Coming soon",
    studied: "Last studied",
    ofQuestions: (a: number, q: number) => `${num(a)} of ${num(q)} answered`,
    right: (p: number) => `${p}% right`,
    saved: (n: number) => `${num(n)} saved`,
    marks: (r: number, w: number, u: number) =>
      `${num(r)} right, ${num(w)} wrong, ${num(u)} unsolved`,
    inside: "What is inside",
    more: { title: "Studying something else?", link: "All courses" },
    empty: {
      title: "Your courses start here.",
      text: "Open a course from your year. It stays on this page, with everything you answer in it.",
    },
    error: {
      title: "Your courses did not load.",
      text: "Check your connection.",
      again: "Try again",
    },
    loading: "Loading your courses",
  },
  ar: {
    title: "كورساتي",
    text: "كل عمود هنا كورس من كورساتك، وكل شريط فيه موضوع. أجب عن أسئلة الموضوع فيتلوّن شريطه بالأزرق.",
    textFew: "في كل شريط: الأخضر صحيح، والأحمر خطأ، والرمادي لم يُحل بعد.",
    textPlain: "كل ما تدرسه، سنة بسنة.",
    figure: "كورساتك مرسومة بمواضيعها. اختر واحدًا لتصل إليه.",
    answered: "أجبت عنها",
    lastIn: "آخر كورس درسته",
    start: "ابدأ",
    go: "تابع",
    soon: "قريبًا",
    studied: "آخر دراسة",
    ofQuestions: (a: number, q: number) => `أجبت عن ${num(a)} من ${num(q)}`,
    right: (p: number) => `${p}% صحيحة`,
    saved: (n: number) => `${num(n)} محفوظة`,
    marks: (r: number, w: number, u: number) =>
      `${num(r)} صحيحة، ${num(w)} خاطئة، ${num(u)} لم تُحل`,
    inside: "ماذا في داخله",
    more: { title: "تدرس شيئًا آخر؟", link: "كل الكورسات" },
    empty: {
      title: "كورساتك تبدأ من هنا.",
      text: "افتح كورسًا من سنتك، فيبقى في هذه الصفحة مع كل ما تجيب عنه فيه.",
    },
    error: {
      title: "لم تُحمَّل كورساتك.",
      text: "تأكّد من اتصالك بالإنترنت.",
      again: "حاول مرة أخرى",
    },
    loading: "نحمّل كورساتك",
  },
};
