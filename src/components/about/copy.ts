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
  voices: { title: string; text: string; list: Voice[] };
  end: { title: string; button: string };
};
type Voice = { name: string; years: string; quote: string; theme: string };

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
    voices: {
      title: "Five voices we still study by.",
      text: "We don’t need their remedies back. We need the way they thought. They didn’t just study diseases, they studied humans.",
      list: [
        {
          name: "Al-Razi (Rhazes)",
          years: "854 – 925",
          quote: "“The physician’s aim is to do good, even to our enemies.”",
          theme: "Observation, honestly recorded",
        },
        {
          name: "Ibn Sina (Avicenna)",
          years: "980 – 1037",
          quote:
            "“Medicine considers the human body as to the means by which it is cured, and by which it is driven away from health.”",
          theme: "Medicine as reasoning",
        },
        {
          name: "Al-Zahrawi (Abulcasis)",
          years: "936 – 1013",
          quote:
            "“Whoever devotes himself to surgery must first be versed in anatomy; otherwise he will fall into error that costs lives.”",
          theme: "Craft as a moral duty",
        },
        {
          name: "Ibn al-Nafis",
          years: "1213 – 1288",
          quote:
            "“In determining what we say, we depend on examination and honest study, not on what others have said.”",
          theme: "The courage to correct authority",
        },
        {
          name: "Al-Ruhawi",
          years: "c. 9th century",
          quote:
            "“The physician must be a guardian of the body, and of the secret entrusted with it.”",
          theme: "The character of the physician",
        },
      ],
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
    voices: {
      title: "خمسة أصوات ما زلنا ندرس على هديها.",
      text: "لا نحتاج إلى عودة وصفاتهم، بل إلى عقليتهم. لم يدرسوا الأمراض فحسب، بل درسوا البشر.",
      list: [
        {
          name: "أبو بكر الرازي",
          years: "854 – 925",
          quote: "«غاية الطبيب فعل الخير، حتى مع أعدائنا.»",
          theme: "الملاحظة المدوَّنة بصدق",
        },
        {
          name: "ابن سينا",
          years: "980 – 1037",
          quote: "«الطب علم يُتعرف منه أحوال بدن الإنسان من جهة ما يصحّ ويزول عن الصحة.»",
          theme: "الطب بوصفه استدلالًا",
        },
        {
          name: "أبو القاسم الزهراوي",
          years: "936 – 1013",
          quote: "«من تصدّى للجراحة فليتقن التشريح أولًا، وإلا وقع في خطأ تذهب فيه الأرواح.»",
          theme: "الإتقان واجبٌ أخلاقي",
        },
        {
          name: "ابن النفيس",
          years: "1213 – 1288",
          quote: "«اعتمدنا في ما قلناه على المعاينة والنظر الصادق، لا على ما قاله غيرنا.»",
          theme: "شجاعة تصحيح السلطة",
        },
        {
          name: "إسحاق بن علي الرهاوي",
          years: "القرن التاسع تقريبًا",
          quote: "«على الطبيب أن يكون حافظًا للبدن وللسرّ المودَع معه.»",
          theme: "أخلاق الطبيب",
        },
      ],
    },
    end: { title: "اجتهد، سيحتاج أحدهم\u00a0ذلك.", button: "أنشئ حسابك" },
  },
};
