import type { CourseYear } from "@/hooks/useCourseYears";

/**
 * Every word of the home page, in one place. Short, exact, and only what is true:
 * the figures are the team's own (20,000+ questions, 200 sources, 400+ students).
 * Nothing about payment for now (the user, 30 Dec 2026). `question` belongs to QuestionBank, which is off the page.
 */
export const COPY = {
  en: {
    opening: {
      title: ["Know it", "by heart."],
      text: "This heart is drawn with 20,000 dots, and behind every dot is a question. Medical students wrote them for the exams you are about to sit, each with its explanation.",
      button: "Start practising",
      buttonUser: "Continue studying",
      note: (year: string, count: string) => `In blue: the ${count} questions of ${year}.`,
      key: "Questions in each year",
      heart: "A human heart from the front, drawn in dots like a plate in an anatomy book",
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
    spotter: {
      question: "Which letter marks the artery most often blocked in a heart attack?",
      ask: "Choose a letter on the heart.",
      why: {
        A: {
          name: "A is the ascending aorta.",
          text: "It carries blood from the left ventricle to the whole body. The arteries that feed the heart itself leave it just above its valve, so look lower.",
        },
        B: {
          name: "B is the pulmonary trunk.",
          text: "It takes blood from the right ventricle to the lungs. Block it and you have a pulmonary embolism, not a heart attack.",
        },
        C: {
          name: "C, the left anterior descending artery.",
          text: "It feeds the front of the left ventricle and most of the septum, so a blockage here takes a large part of the muscle that pumps to the body.",
        },
        D: {
          name: "D is the right coronary artery.",
          text: "Close. It is the second most often blocked, and it usually gives an inferior infarct. The answer lies on the front of the heart, between the two ventricles.",
        },
      },
      last: "That is how a question ends here: with the reason.",
      heart: "The same heart with four structures marked A to D",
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
    faq: { title: "Good to know." },
  },
  ar: {
    opening: {
      title: ["احفظها", "عن ظهر قلب."],
      text: "هذا القلب مرسوم بـ20,000 نقطة، ووراء كل نقطة سؤال. كتبها طلاب طب للامتحانات التي تنتظرك، ومع كل سؤال شرحه.",
      button: "ابدأ التدرّب",
      buttonUser: "تابع دراستك",
      note: (year: string, count: string) => `بالأزرق: ${count} سؤال، ${year}.`,
      key: "عدد الأسئلة في كل سنة",
      heart: "قلب إنسان من الأمام، مرسوم بالنقاط كلوحات كتب التشريح",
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
    spotter: {
      question: "أي حرف يشير إلى الشريان الأكثر انسدادًا في الجلطة القلبية؟",
      ask: "اختر حرفًا على القلب.",
      why: {
        A: {
          name: "A هو الأبهر الصاعد.",
          text: "ينقل الدم من البطين الأيسر إلى الجسم كله. الشرايين التي تغذّي القلب نفسه تخرج منه فوق صمامه مباشرة، فانظر إلى الأسفل.",
        },
        B: {
          name: "B هو الجذع الرئوي.",
          text: "ينقل الدم من البطين الأيمن إلى الرئتين. انسداده انصمام رئوي، لا جلطة قلبية.",
        },
        C: {
          name: "C، الشريان الأمامي النازل الأيسر.",
          text: "يغذّي مقدمة البطين الأيسر ومعظم الحاجز، فانسداده يصيب جزءًا كبيرًا من العضلة التي تضخ الدم إلى الجسم.",
        },
        D: {
          name: "D هو الشريان التاجي الأيمن.",
          text: "قريب. هو الثاني في الانسداد، ويسبب عادة احتشاءً سفليًا. الجواب على مقدمة القلب بين البطينين.",
        },
      },
      last: "هكذا ينتهي السؤال هنا: بالسبب.",
      heart: "القلب نفسه وعليه أربع بنى من A إلى D",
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
    faq: { title: "يهمّك أن تعرف." },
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
