/**
 * Every word of the About page, in one place, written from the texts of the page before it (Dec 2026).
 * Only what the team has said itself: no names, no size of the team, nothing about payment.
 * \u00a0 keeps the last two words of a title on one line.
 */
type Words = {
  opening: { kicker: string; title: string; text: string; more: string; sheet: string };
  button: string;
  buttonUser: string;
  story: { title: string; text: string[] };
  yerevan: { title: string; text: string; facts: [string, string][]; open: string };
  patient: { title: string; text: string; points: string[]; photo: string };
  end: { title: string; button: string };
};

export const ABOUT: { en: Words; ar: Words } = {
  en: {
    opening: {
      kicker: "About us",
      title: "We study medicine. This is what we were missing.",
      text: "AquaQBank is made by medical students. We know what these years ask of you because we are living them, so we built the place we wanted to study in: questions, clinical cases and sources, in order by year and subject.",
      more: "Read our story",
      sheet:
        "A printed anatomy question corrected by hand in blue ink: words crossed out, better ones written above them, the right answer circled, and three ticks beside “read by three”.",
    },
    button: "Start practising",
    buttonUser: "Continue studying",
    story: {
      title: "Start with a question, not a slide.",
      text: [
        "After an evening of slides, everything looks familiar. Then a question asks you to choose, and you find out what you really know.",
        "So the question comes first here. One of us writes it, three more read it, and every answer is explained. What you understand stays with you in the exam hall, and later beside a patient.",
      ],
    },
    yerevan: {
      title: "It began in Yerevan.",
      text: "Medical students in the city had no single place to practise questions and find good study material. So we made one, around Yerevan State Medical University: its years, its courses, the way it asks.",
      facts: [
        ["20,000+", "questions"],
        ["200", "sources"],
        ["400+", "students"],
      ],
      open: "See what is inside",
    },
    patient: {
      title: "A patient is a person, not a case.",
      text: "Someone arrives carrying fear, a family, and a life they were in the middle of. We study for the day we meet them.",
      points: [
        "Listen before you label.",
        "Honesty when you don’t know.",
        "Care is part of the treatment.",
      ],
      photo: "Yerevan at dusk, its windows lit, with Mount Ararat on the horizon",
    },
    end: { title: "Study hard. Someone will need\u00a0it.", button: "Create your account" },
  },
  ar: {
    opening: {
      kicker: "من نحن",
      title: "ندرس الطب، وهذا ما كان ينقصنا.",
      text: "AquaQBank من صنع طلاب طب. نعرف تحديات هذه السنوات لأننا نعيشها بأنفسنا، فبنينا المكان الذي تمنّينا أن ندرس فيه: أسئلة وحالات سريرية ومصادر، مرتّبة حسب السنة والمادة.",
      more: "اقرأ قصتنا",
      sheet:
        "سؤال تشريح مطبوع بالإنجليزية ومصحّح بخط اليد بالحبر الأزرق: كلمات مشطوبة وفوقها كلمات أدق، ودائرة حول الإجابة الصحيحة، وثلاث علامات صح بجانب عبارة «قرأه ثلاثة»",
    },
    button: "ابدأ التدرّب",
    buttonUser: "تابع دراستك",
    story: {
      title: "ابدأ بسؤال، لا\u00a0بشريحة.",
      text: [
        "بعد ليلة مع الشرائح يبدو كل شيء مألوفًا. ثم يطلب منك سؤال واحد أن تختار، فتكتشف ما الذي تعرفه فعلًا.",
        "لذلك يأتي السؤال أولًا هنا. يكتبه واحد منا، ويقرؤه ثلاثة آخرون، ومع كل إجابة شرحها. وما تفهمه يبقى معك في قاعة الامتحان، ثم بجانب سرير المريض.",
      ],
    },
    yerevan: {
      title: "بدأنا من يريفان.",
      text: "لم يكن لطلاب الطب في المدينة مكان واحد يتدرّبون فيه على الأسئلة ويجدون مصادر جيدة. فصنعناه حول جامعة يريفان الطبية الحكومية: سنواتها، وموادها، وطريقتها في السؤال.",
      facts: [
        ["20,000+", "سؤال"],
        ["200", "مصدر"],
        ["400+", "طالب"],
      ],
      open: "شاهد ما بداخلها",
    },
    patient: {
      title: "المريض إنسان، لا\u00a0حالة.",
      text: "يأتيك إنسان يحمل خوفًا وأهلًا وحياةً كان في منتصفها. ونحن ندرس من أجل اليوم الذي نلتقيه فيه.",
      points: ["أنصت قبل أن تسمّي.", "الصدق حين لا تعرف.", "الرحمة جزء من العلاج."],
      photo: "يريفان عند الغروب ونوافذها مضاءة، وجبل أرارات في الأفق",
    },
    end: { title: "اجتهد، سيحتاج أحدهم\u00a0ذلك.", button: "أنشئ حسابك" },
  },
};
