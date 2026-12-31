import type { StudyFilter } from "@/lib/study-room/session";

/** Every word of the study room, in both languages. */

/** Arabic nouns follow their number: one, two, 3 to 10, 11 to 99, and the hundreds. */
function count(n: number, one: string, two: string, few: string, many: string, hundred: string) {
  if (n === 1) return one;
  if (n === 2) return two;
  const r = n % 100;
  if (r >= 3 && r <= 10) return `${n} ${few}`;
  return `${n} ${r >= 11 ? many : hundred}`;
}
const asQuestions = (n: number) => count(n, "سؤال واحد", "سؤالان", "أسئلة", "سؤالًا", "سؤال");

const en = {
  nav: {
    dashboard: "Dashboard",
    courses: "All courses",
    notes: "My notes",
    profile: "Profile",
    overview: "Overview",
    newSession: "New session",
    read: "Read with answers",
    manage: "Edit this course",
    back: "Dashboard",
    menu: "Menu",
    close: "Close",
    signOut: "Sign out",
    language: "العربية",
  },
  hello: (name: string) => (name ? `Welcome back, ${name}.` : "Welcome back."),
  trouble: "This page could not be loaded. Check your connection.",
  whole: "Whole course",
  more: (n: number) => ` +${n} more`,
  comma: ", ",
  legal: "This content is protected, and publishing it may expose you to legal liability.",
  mode: { practice: "Practice", exam: "Exam" },
  filter: {
    all: "All questions",
    new: "Not answered yet",
    wrong: "Wrong last time",
    flagged: "Flagged",
  } satisfies Record<StudyFilter, string>,
  dash: {
    answeredOf: (a: number, t: number) => `${a} of ${t} answered`,
    right: (n: number) => `${n} right`,
    timeLeft: (t: string) => `${t} left`,
    continue: "Continue",
    another: "Start a new one",
    firstTitle: "Your first session is a few taps away.",
    firstText:
      "Choose a course, choose how many questions, and stop whenever you like. It waits for you.",
    choose: "Choose a course",
    doneTitle: "Nothing left open.",
    doneText: "Every session you started is finished. Begin the next one.",
    courses: "Your courses",
    all: "All courses",
    noCourses: "The courses you open will be here, with your progress in each.",
    done: (a: string, t: string) => `${a} of ${t} questions done`,
    figures: {
      questions: "Questions answered",
      percent: "Answered right",
      days: "Days in a row",
      today: "Answered today",
      noAnswers: "No answers yet",
    },
  },
  sessions: {
    title: "Last sessions",
    empty: "The sessions you start will be here, so you can leave one and come back to it.",
    continue: "Continue",
    review: "Review",
    right: (p: number) => `${p}% right`,
    unmarked: "Marked at the end",
    none: "Not marked yet",
    device:
      "Your sessions are kept on this device for now. They will move to your account by themselves.",
  },
  course: {
    facts: (topics: number, questions: string) => `${topics} topics, ${questions} questions`,
    year: (y: number) => `Year ${y}`,
    done: "Questions done",
    of: (t: string) => `of ${t}`,
    percent: "Right last time",
    wrong: "Wrong last time",
    flagged: "Flagged",
    practise: "Practise them",
    topics: "Topics",
    topicsText: "Tap a topic to practise it.",
    topicCount: (done: number, total: number) => `${done} / ${total}`,
    challenge: "Challenge",
    noTopics: "This course has no topics yet.",
    soonTitle: "Coming soon.",
    soonText: "This course opens for students shortly.",
    missing: "This course is not here any more.",
    toCourses: "All courses",
  },
  make: {
    title: "New session",
    kind: "How do you want to solve?",
    practice: "Practice",
    practiceText: "See the answer and why after each question.",
    exam: "Exam",
    examText: "Answers and explanations at the end.",
    which: "Which questions?",
    howMany: "How many?",
    available: (n: number) => `${n} available`,
    count: "Number of questions",
    time: "Time",
    noLimit: "No limit",
    minutes: (n: number) => `${n} min`,
    topics: "Topics",
    topicsText: "Choose none to include them all.",
    search: "Search topics",
    noMatch: "No topic by that name.",
    clear: "Clear",
    summary: "Your session",
    sumKind: "Type",
    sumWhich: "Questions",
    allTopics: "All topics",
    nTopics: (n: number) => (n === 1 ? "1 topic" : `${n} topics`),
    start: (n: number) => (n === 1 ? "Start 1 question" : `Start ${n} questions`),
    starting: "Starting",
    none: {
      all: "These topics have no questions yet.",
      new: "You have answered every question here. Try the ones you got wrong.",
      wrong: "Nothing wrong here. Well done.",
      flagged: "You have not flagged a question here yet.",
    } satisfies Record<StudyFilter, string>,
    failed: "The session could not start. Check your connection and try again.",
    challengeOut:
      "The course challenge has its own questions. Finish it first to practise them here.",
  },
  play: {
    leave: "Leave, it stays saved",
    question: (i: number, n: number) => `Question ${i} of ${n}`,
    flag: "Flag",
    flagged: "Flagged",
    several: "More than one answer is right. Choose them all.",
    submit: "Submit answer",
    next: "Next",
    previous: "Previous",
    last: "Finish",
    correct: "Correct.",
    wrong: (letters: string) => `The answer is ${letters}.`,
    explanation: "Explanation",
    noExplanation: "This question has no explanation yet.",
    map: "All questions",
    finish: "Finish session",
    finishExam: "Finish exam",
    unanswered: (n: number) =>
      n === 1 ? "1 question has no answer yet." : `${n} questions have no answer yet.`,
    later: "Or leave now and finish it later.",
    keepGoing: "Keep solving",
    yes: "Finish now",
    timeUp: "Time is up. Your exam is marked.",
    skip: "Next question",
    save: {
      account: "Saved",
      device: "Saved on this device",
      offline: "No connection. Saved on this device",
      "signed-out": "You are signed out. Your answers are kept on this device.",
    },
    signIn: "Sign in again",
    flagFailed: "The flag was not saved. Try again.",
    loading: "Opening your session",
    failed: "The questions could not be loaded. Your answers are safe.",
    retry: "Try again",
    missing: "This session is not on this account or this device.",
    gone: "The questions of this session are not in the course any more.",
  },
  result: {
    practice: "Session finished.",
    exam: "Exam finished.",
    right: "Right",
    wrong: "Wrong",
    empty: "Not answered",
    again: (n: number) => (n === 1 ? "Practise the wrong one" : `Practise the ${n} wrong ones`),
    new: "New session",
    course: "Back to the course",
    review: "Your answers",
    show: { all: "All", wrong: "Wrong", empty: "Not answered" },
    yours: "Your answer",
    noAnswer: "You left this one empty.",
    nothing: "Nothing here.",
    open: "Show the question",
  },
  ago: {
    now: "Just now",
    minutes: (n: number) => `${n} min ago`,
    hours: (n: number) => (n === 1 ? "1 hour ago" : `${n} hours ago`),
    yesterday: "Yesterday",
    days: (n: number) => `${n} days ago`,
  },
};

const ar: typeof en = {
  nav: {
    dashboard: "لوحتي",
    courses: "كل الدورات",
    notes: "ملاحظاتي",
    profile: "حسابي",
    overview: "نظرة عامة",
    newSession: "جلسة جديدة",
    read: "قراءة مع الإجابات",
    manage: "تعديل الدورة",
    back: "لوحتي",
    menu: "القائمة",
    close: "إغلاق",
    signOut: "تسجيل الخروج",
    language: "English",
  },
  hello: (name) => (name ? `أهلًا بعودتك، ${name}.` : "أهلًا بعودتك."),
  trouble: "تعذّر تحميل الصفحة. تحقّق من اتصالك.",
  whole: "الدورة كاملة",
  more: (n) =>
    n === 1
      ? " وموضوع آخر"
      : n === 2
        ? " وموضوعان آخران"
        : ` و${count(n, "", "", "مواضيع أخرى", "موضوعًا آخر", "موضوع آخر")}`,
  comma: "، ",
  legal: "هذا المحتوى محمي، ونشره قد يعرضك للمساءلة القانونية.",
  mode: { practice: "تدريب", exam: "امتحان" },
  filter: {
    all: "كل الأسئلة",
    new: "لم تُحلّ بعد",
    wrong: "أخطأت فيها آخر مرة",
    flagged: "المعلّمة",
  },
  dash: {
    answeredOf: (a, t) => `أجبت عن ${a} من ${t}`,
    right: (n) => `${n} صحيحة`,
    timeLeft: (t) => `بقي ${t}`,
    continue: "تابع",
    another: "ابدأ جلسة جديدة",
    firstTitle: "جلستك الأولى على بُعد خطوات.",
    firstText: "اختر الدورة وعدد الأسئلة، وتوقّف متى شئت. ستجدها بانتظارك.",
    choose: "اختر دورة",
    doneTitle: "لا جلسات مفتوحة.",
    doneText: "أنهيت كل جلسة بدأتها. ابدأ التالية.",
    courses: "دوراتك",
    all: "كل الدورات",
    noCourses: "هنا تظهر الدورات التي تفتحها، مع تقدّمك في كل منها.",
    done: (a, t) => `حللت ${a} من ${t}`,
    figures: {
      questions: "أسئلة حللتها",
      percent: "إجابات صحيحة",
      days: "أيام متتالية",
      today: "حللتها اليوم",
      noAnswers: "لا إجابات بعد",
    },
  },
  sessions: {
    title: "آخر الجلسات",
    empty: "هنا تظهر الجلسات التي تبدؤها، فتترك الجلسة وتعود إليها متى شئت.",
    continue: "تابع",
    review: "راجع",
    right: (p) => `${p}% صحيحة`,
    unmarked: "العلامة في النهاية",
    none: "بلا علامة بعد",
    device: "جلساتك محفوظة على هذا الجهاز حاليًا، وستنتقل إلى حسابك تلقائيًا.",
  },
  course: {
    facts: (topics, questions) => `المواضيع: ${topics}، الأسئلة: ${questions}`,
    year: (y) => `السنة ${y}`,
    done: "أسئلة حللتها",
    of: (t) => `من ${t}`,
    percent: "صحيحة آخر مرة",
    wrong: "أخطأت فيها آخر مرة",
    flagged: "المعلّمة",
    practise: "تدرّب عليها",
    topics: "المواضيع",
    topicsText: "اضغط على موضوع لتتدرّب عليه.",
    topicCount: (done, total) => `${done} / ${total}`,
    challenge: "التحدي",
    noTopics: "لا مواضيع في هذه الدورة بعد.",
    soonTitle: "قريبًا.",
    soonText: "ستُفتح هذه الدورة للطلاب قريبًا.",
    missing: "هذه الدورة لم تعد موجودة.",
    toCourses: "كل الدورات",
  },
  make: {
    title: "جلسة جديدة",
    kind: "كيف تريد أن تحل؟",
    practice: "تدريب",
    practiceText: "ترى الإجابة وشرحها بعد كل سؤال.",
    exam: "امتحان",
    examText: "الإجابات والشرح في النهاية.",
    which: "أي أسئلة؟",
    howMany: "كم سؤالًا؟",
    available: (n) => `المتاح ${n}`,
    count: "عدد الأسئلة",
    time: "الوقت",
    noLimit: "بلا حد",
    minutes: (n) => count(n, "دقيقة", "دقيقتان", "دقائق", "دقيقة", "دقيقة"),
    topics: "المواضيع",
    topicsText: "لا تختر شيئًا إن أردتها كلها.",
    search: "ابحث في المواضيع",
    noMatch: "لا موضوع بهذا الاسم.",
    clear: "إلغاء الاختيار",
    summary: "جلستك",
    sumKind: "النوع",
    sumWhich: "الأسئلة",
    allTopics: "كل المواضيع",
    nTopics: (n) => count(n, "موضوع واحد", "موضوعان", "مواضيع", "موضوعًا", "موضوع"),
    start: (n) => `ابدأ ${count(n, "سؤالًا واحدًا", "سؤالين", "أسئلة", "سؤالًا", "سؤال")}`,
    starting: "لحظة",
    none: {
      all: "لا أسئلة في هذه المواضيع بعد.",
      new: "حللت كل الأسئلة هنا. جرّب التي أخطأت فيها.",
      wrong: "لا أخطاء هنا. أحسنت.",
      flagged: "لم تعلّم أي سؤال هنا بعد.",
    },
    failed: "تعذّر بدء الجلسة. تحقّق من اتصالك وحاول مرة أخرى.",
    challengeOut: "لتحدي الدورة أسئلته الخاصة. أكمله أولًا لتتدرّب عليها هنا.",
  },
  play: {
    leave: "اخرج، وستبقى محفوظة",
    question: (i, n) => `السؤال ${i} من ${n}`,
    flag: "علّم السؤال",
    flagged: "معلّم",
    several: "أكثر من إجابة صحيحة. اخترها كلها.",
    submit: "أكّد الإجابة",
    next: "التالي",
    previous: "السابق",
    last: "إنهاء",
    correct: "صحيح.",
    wrong: (letters) => `الإجابة ${letters}.`,
    explanation: "الشرح",
    noExplanation: "لا شرح لهذا السؤال بعد.",
    map: "كل الأسئلة",
    finish: "أنهِ الجلسة",
    finishExam: "أنهِ الامتحان",
    unanswered: (n) => `بلا إجابة: ${asQuestions(n)}.`,
    later: "أو اخرج الآن وأكملها لاحقًا.",
    keepGoing: "أكمل الحل",
    yes: "أنهِ الآن",
    timeUp: "انتهى الوقت، وهذه نتيجتك.",
    skip: "السؤال التالي",
    save: {
      account: "محفوظة",
      device: "محفوظة على هذا الجهاز",
      offline: "لا يوجد اتصال. محفوظة على هذا الجهاز",
      "signed-out": "انتهى تسجيل دخولك. إجاباتك محفوظة على هذا الجهاز.",
    },
    signIn: "سجّل الدخول",
    flagFailed: "لم تُحفظ العلامة. حاول مرة أخرى.",
    loading: "نفتح جلستك",
    failed: "تعذّر تحميل الأسئلة. إجاباتك محفوظة.",
    retry: "حاول مرة أخرى",
    missing: "هذه الجلسة ليست على هذا الحساب ولا على هذا الجهاز.",
    gone: "أسئلة هذه الجلسة لم تعد في الدورة.",
  },
  result: {
    practice: "انتهت الجلسة.",
    exam: "انتهى الامتحان.",
    right: "صحيحة",
    wrong: "خاطئة",
    empty: "بلا إجابة",
    again: (n) => `تدرّب على أخطائك (${n})`,
    new: "جلسة جديدة",
    course: "عودة إلى الدورة",
    review: "إجاباتك",
    show: { all: "الكل", wrong: "الخاطئة", empty: "بلا إجابة" },
    yours: "إجابتك",
    noAnswer: "تركت هذا السؤال بلا إجابة.",
    nothing: "لا شيء هنا.",
    open: "أظهر السؤال",
  },
  ago: {
    now: "الآن",
    minutes: (n) => `قبل ${count(n, "دقيقة", "دقيقتين", "دقائق", "دقيقة", "دقيقة")}`,
    hours: (n) => `قبل ${count(n, "ساعة", "ساعتين", "ساعات", "ساعة", "ساعة")}`,
    yesterday: "أمس",
    days: (n) => `قبل ${count(n, "يوم", "يومين", "أيام", "يومًا", "يوم")}`,
  },
};

export type RoomCopy = typeof en;
export const ROOM: Record<"en" | "ar", RoomCopy> = { en, ar };

/** 1,240 in both languages: the site writes its figures in these digits everywhere. */
export const num = (n: number) => n.toLocaleString("en-US");

export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const two = (x: number) => String(x).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

/** "3 hours ago", then the date. */
export function when(at: number, now: number, lang: "en" | "ar"): string {
  const c = ROOM[lang].ago;
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return c.now;
  if (minutes < 60) return c.minutes(minutes);
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  if (at >= midnight.getTime()) return c.hours(Math.floor(minutes / 60));
  const then = new Date(at);
  then.setHours(0, 0, 0, 0);
  const days = Math.round((midnight.getTime() - then.getTime()) / 86_400_000);
  if (days === 1) return c.yesterday;
  if (days < 7) return c.days(days);
  return new Date(at).toLocaleDateString(lang === "ar" ? "ar-u-nu-latn" : "en-GB", {
    day: "numeric",
    month: "long",
  });
}
