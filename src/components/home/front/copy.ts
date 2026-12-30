/**
 * Every word of the home page, in one place. Short, exact, and only what is true:
 * the figures are the team's own (20,000+ questions, 200 sources, 400+ students).
 */
export const COPY = {
  en: {
    opening: {
      title: ["20,000 questions.", "One exam: yours."],
      text: "Practise what your own university asks, with every answer explained by medical students who passed before you.",
      button: "Start practising",
      buttonUser: "Continue studying",
    },
    universities: {
      title: "Built around your university.",
      text: "Its years, its courses, the way it asks. Choose yours and everything falls into order.",
      soon: "Coming soon",
    },
    question: {
      title: "The explanation is the lesson.",
      text: "A score tells you where you stand. The reasoning is what you carry into the exam hall. Try one from Anatomy.",
    },
    library: {
      title: "200 sources, already in order.",
      text: "Books, committee notes, past papers and lectures, arranged by year and subject, so your evening goes to studying and not to searching.",
      files: {
        title: "The library",
        text: "Open your year, then your subject. The right file is there.",
      },
      lectures: {
        title: "The lectures",
        text: "Full recordings. Pause, go back, and hear it again before the exam.",
      },
    },
    makers: {
      title: "Written by students who sat where you sit.",
      text: "They sat the same midterms and finals, so they know what gets asked. Each question is written by one of them, then read by three more before it reaches you.",
      facts: [
        ["20,000+", "questions"],
        ["200", "sources"],
        ["400+", "students"],
      ],
    },
    packages: {
      title: "The whole year, in one step.",
      text: "A package opens several courses together, for less than buying them one by one.",
      courses: (n: number) => (n === 1 ? "1 course" : `${n} courses`),
      lifetime: "Lifetime access",
      share: (n: number) => `For ${n} students`,
      each: "per student",
      button: "See the package",
    },
    faq: { title: "Good to know." },
    end: {
      title: "Your next exam starts with one question.",
      button: "Create a free account",
      buttonUser: "Go to your university",
    },
  },
  ar: {
    opening: {
      title: ["20,000 سؤال،", "لامتحانك وحده."],
      text: "تدرّب على ما تسأله جامعتك فعلًا، مع شرح لكل إجابة كتبه طلاب طب اجتازوا الطريق قبلك.",
      button: "ابدأ التدرّب",
      buttonUser: "تابع دراستك",
    },
    universities: {
      title: "مبنيّ حول جامعتك.",
      text: "سنواتها، وموادها، وطريقتها في السؤال. اختر جامعتك ويأخذ كل شيء مكانه.",
      soon: "قريبًا",
    },
    question: {
      title: "الشرح هو الدرس.",
      text: "العلامة تخبرك أين أنت، أما المنطق خلف الإجابة فهو ما تدخل به قاعة الامتحان. جرّب سؤالًا من التشريح.",
    },
    library: {
      title: "200 مصدر، مرتّبة مسبقًا.",
      text: "كتب، وملاحظات لجان، وامتحانات سابقة، ومحاضرات، مرتّبة حسب السنة والمادة، ليذهب مساؤك للدراسة لا للبحث.",
      files: { title: "المكتبة", text: "افتح سنتك ثم مادتك، وستجد الملف الصحيح بانتظارك." },
      lectures: {
        title: "المحاضرات",
        text: "تسجيلات كاملة. أوقفها، وارجع، واسمعها مرة أخرى قبل الامتحان.",
      },
    },
    makers: {
      title: "كتبها طلاب جلسوا في مقعدك.",
      text: "قدّموا نفس امتحانات النصف والنهائي، ويعرفون ما الذي يُسأل فعلًا. يكتب السؤال واحد منهم، ثم يراجعه ثلاثة آخرون قبل أن يصل إليك.",
      facts: [
        ["20,000+", "سؤال"],
        ["200", "مصدر"],
        ["400+", "طالب"],
      ],
    },
    packages: {
      title: "السنة كاملة، بخطوة واحدة.",
      text: "الباقة تفتح لك عدة دورات معًا، بأقل من شرائها واحدة واحدة.",
      courses: (n: number) => (n === 1 ? "دورة واحدة" : n === 2 ? "دورتان" : `${n} دورات`),
      lifetime: "وصول دائم",
      share: (n: number) => `لـ ${n} طلاب`,
      each: "للطالب",
      button: "تفاصيل الباقة",
    },
    faq: { title: "يهمّك أن تعرف." },
    end: {
      title: "امتحانك القادم يبدأ بسؤال واحد.",
      button: "أنشئ حسابًا مجانيًا",
      buttonUser: "إلى جامعتك",
    },
  },
};

/** The answers keep to what the site offers today. The English list is also sent to search engines. */
export const FRONT_FAQ = {
  en: [
    {
      q: "What is AquaQBank?",
      a: "An online study academy for medical students. Question banks, lectures, committee notes and past exam-style questions sit in one place, arranged by university, year and course.",
    },
    {
      q: "Which universities does it cover?",
      a: "Each university has its own space, with its own years, courses and material. New universities are added over time.",
    },
    {
      q: "Which subjects are inside?",
      a: "The core preclinical and clinical subjects, such as anatomy, physiology, biochemistry, histology, microbiology, pathology and pharmacology.",
    },
    {
      q: "What does it cost?",
      a: "You pay per course, by the year or the semester. Every price is on its course page, and packages cost less than buying the same courses separately.",
    },
    {
      q: "Can I look around first?",
      a: "Yes. Universities, courses and the free study guides are open to everyone. You need a free account to start studying, and a purchase to open a paid course.",
    },
  ],
  ar: [
    {
      q: "ما هو AquaQBank؟",
      a: "أكاديمية دراسة إلكترونية لطلاب الطب، تجمع بنوك الأسئلة والمحاضرات وملاحظات اللجان وأسئلة على نمط الامتحانات السابقة في مكان واحد، مرتّبة حسب الجامعة والسنة والمادة.",
    },
    {
      q: "ما الجامعات الموجودة؟",
      a: "لكل جامعة مساحتها الخاصة بسنواتها ودوراتها وموادها، وتُضاف جامعات جديدة مع الوقت.",
    },
    {
      q: "ما المواد الموجودة؟",
      a: "المواد الأساسية والسريرية، مثل التشريح ووظائف الأعضاء والكيمياء الحيوية والأنسجة والأحياء الدقيقة وعلم الأمراض وعلم الأدوية.",
    },
    {
      q: "كم التكلفة؟",
      a: "تدفع لكل دورة، للسنة أو للفصل. السعر مكتوب في صفحة كل دورة، والباقات أوفر من شراء الدورات نفسها منفصلة.",
    },
    {
      q: "هل أستطيع أن أتصفّح أولًا؟",
      a: "نعم. الجامعات والدورات وأدلة الدراسة المجانية مفتوحة للجميع. تحتاج حسابًا مجانيًا لبدء الدراسة، وشراءً لفتح دورة مدفوعة.",
    },
  ],
};
