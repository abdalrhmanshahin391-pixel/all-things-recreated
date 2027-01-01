import type { CourseYear } from "@/hooks/useCourseYears";

/**
 * Every word of the home page, in one place. Short, exact, and only what is true:
 * the figures are the team's own (20,000+ questions, 200 sources, 400+ students).
 * Nothing about payment for now (the user, 30 Dec 2026). `question` belongs to QuestionBank, which is off the page.
 */
export const COPY = {
  en: {
    opening: {
      title: ["For the nights", "before the exam."],
      figures: [
        ["20,000+", "Questions"],
        ["30+", "Courses"],
        ["400+", "Students"],
      ],
      button: "Start practising",
      buttonUser: "Browse universities",
      night:
        "The AquaQBank girl at her desk at three in the morning, solving questions and falling asleep.",
      unis: "Where we study",
      places: {
        mutah: ["Mutah University", "Al-Karak, Jordan"],
        ysmu: ["Yerevan State Medical University", "Yerevan, Armenia"],
      },
      own: "The two universities where we study. AquaQBank is our own project; neither of them runs or endorses it.",
    },
    years: {
      title: ["Every year, in order.", "Start with yours."],
      all: "All courses",
      last: "courses open now",
      zero: "Zero course",
      every: "For all years",
      names: ["", "Year 1", "Year 2", "Year 3", "Year 4", "Year 5", "Year 6"],
      semester: { 1: "First semester", 2: "Second semester" },
      courses: "Courses",
      questions: "Questions",
      open: "Open its courses",
      soon: "Coming soon",
      totals: [
        ["20,000+", "questions, each with its explanation"],
        ["200", "sources behind them"],
        ["400+", "medical students studying with us"],
      ],
    },
    universities: {
      title: "Built around your university.",
      text: "Its years, its courses, the way it asks. Open yours and everything is already in its place.",
      facts: [
        ["20,000+", "questions"],
        ["200", "sources"],
        ["400+", "students"],
      ],
      open: "See what is inside",
      soon: "Coming soon",
    },
    question: {
      title: "The explanation is the lesson.",
      text: "A score tells you where you stand. The reasoning is what you carry into the exam hall. Try one from Anatomy.",
    },
    makers: {
      title: "Written by students who sat where you sit.",
      text: "They sat the same midterms and finals, so they know what gets asked. Each question is written by one of them, then read by three more before it reaches you.",
      more: "Who we are",
      figures: [
        ["20,000+", "Questions, each explained"],
        ["200", "Sources behind them"],
        ["400+", "Students studying with us"],
      ],
    },
    faq: { title: "Frequently asked questions" },
  },
  ar: {
    opening: {
      title: ["لليالي", "ما قبل الامتحان."],
      figures: [
        ["20,000+", "سؤال"],
        ["30+", "مادة"],
        ["400+", "طالب"],
      ],
      button: "ابدأ التدرّب",
      buttonUser: "تصفّح الجامعات",
      night: "فتاة AquaQBank على مكتبها في الثالثة فجرًا، تحل الأسئلة ويغلبها النعاس.",
      unis: "أين ندرس",
      places: {
        mutah: ["جامعة مؤتة", "الكرك، الأردن"],
        ysmu: ["جامعة يريفان الطبية الحكومية", "يريفان، أرمينيا"],
      },
      own: "هاتان الجامعتان اللتان ندرس فيهما. AquaQBank مشروعنا الخاص، ولا تديره ولا ترعاه أي منهما.",
    },
    years: {
      title: ["لكل سنة مكانها.", "ابدأ بسنتك."],
      all: "كل الكورسات",
      last: "كورسًا مفتوحًا الآن",
      zero: "زيرو كورس",
      every: "لكل السنوات",
      names: [
        "",
        "السنة الأولى",
        "السنة الثانية",
        "السنة الثالثة",
        "السنة الرابعة",
        "السنة الخامسة",
        "السنة السادسة",
      ],
      semester: { 1: "الفصل الأول", 2: "الفصل الثاني" },
      courses: "كورسات",
      questions: "سؤال",
      open: "افتح كورساتها",
      soon: "قريبًا",
      totals: [
        ["20,000+", "سؤال، ومع كل سؤال شرحه"],
        ["200", "مصدر وراء هذه الأسئلة"],
        ["400+", "طالب طب يدرسون معنا"],
      ],
    },
    universities: {
      title: "مبنيّ حول جامعتك.",
      text: "سنواتها، وموادها، وطريقتها في السؤال. افتح جامعتك وتجد كل شيء في مكانه.",
      facts: [
        ["20,000+", "سؤال"],
        ["200", "مصدر"],
        ["400+", "طالب"],
      ],
      open: "شاهد ما بداخلها",
      soon: "قريبًا",
    },
    question: {
      title: "الشرح هو الدرس.",
      text: "العلامة تخبرك أين أنت، أما المنطق خلف الإجابة فهو ما تدخل به قاعة الامتحان. جرّب سؤالًا من التشريح.",
    },
    makers: {
      title: "كتبها طلاب جلسوا في مقعدك.",
      text: "قدّموا نفس امتحانات النصف والنهائي، ويعرفون ما الذي يُسأل فعلًا. يكتب السؤال واحد منهم، ثم يراجعه ثلاثة آخرون قبل أن يصل إليك.",
      more: "من نحن",
      figures: [
        ["20,000+", "سؤال، ومع كل سؤال شرحه"],
        ["200", "مصدر وراءها"],
        ["400+", "طالب يدرسون معنا"],
      ],
    },
    faq: { title: "الأسئلة الشائعة" },
  },
};

/** What a year is called on its card and beside the heart. */
export function yearName(item: CourseYear, lang: "en" | "ar") {
  const c = COPY[lang].years;
  if (item.kind === "zero") return c.zero;
  return item.kind === "all" ? c.every : (c.names[item.year] ?? item.label);
}

/** The answers keep to what the site offers today. The English list is also sent to search engines. */
export const FRONT_FAQ = {
  en: [
    {
      q: "What is AquaQBank?",
      a: "An online study academy for medical students. Question banks, lectures, committee notes and past exam-style questions sit in one place, arranged by university, year and course.",
    },
    {
      q: "Which universities does it cover?",
      a: "Yerevan State Medical University, in a space of its own with its years, courses and material. New universities are added over time.",
    },
    {
      q: "Which subjects are inside?",
      a: "The core preclinical and clinical subjects, such as anatomy, physiology, biochemistry, histology, microbiology, pathology and pharmacology.",
    },
    {
      q: "Can I look around first?",
      a: "Yes. Universities, courses and the study guides are open to everyone. You need an account to start studying.",
    },
  ],
  ar: [
    {
      q: "ما هو AquaQBank؟",
      a: "أكاديمية دراسة إلكترونية لطلاب الطب، تجمع بنوك الأسئلة والمحاضرات وملاحظات اللجان وأسئلة على نمط الامتحانات السابقة في مكان واحد، مرتّبة حسب الجامعة والسنة والمادة.",
    },
    {
      q: "ما الجامعات الموجودة؟",
      a: "جامعة يريفان الطبية الحكومية، ولها مساحتها الخاصة بسنواتها ودوراتها وموادها. وتُضاف جامعات جديدة مع الوقت.",
    },
    {
      q: "ما المواد الموجودة؟",
      a: "المواد الأساسية والسريرية، مثل التشريح ووظائف الأعضاء والكيمياء الحيوية والأنسجة والأحياء الدقيقة وعلم الأمراض وعلم الأدوية.",
    },
    {
      q: "هل أستطيع أن أتصفّح أولًا؟",
      a: "نعم. الجامعات والدورات وأدلة الدراسة مفتوحة للجميع. تحتاج حسابًا لبدء الدراسة.",
    },
  ],
};
