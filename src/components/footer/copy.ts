/** Every word of the footer that the admin does not write, and its links. Every page here exists. */
export type FooterLink = { label: string; to: string };
export type FooterColumn = { heading: string; links: FooterLink[] };

export const FOOTER = {
  en: {
    label: "Site footer",
    home: "AquaQBank home",
    top: "Back to top",
    title: ["Answer it.", "Know why."],
    text: "Every question comes with its explanation, written by medical students.",
    button: "Browse the courses",
    soon: "Coming soon",
    legal: "Policies",
    columns: [
      {
        heading: "Study",
        links: [
          { label: "Universities", to: "/universities" },
          { label: "Courses", to: "/courses" },
          { label: "Committee", to: "/committee" },
          { label: "Study guides", to: "/guides" },
        ],
      },
      {
        heading: "Your desk",
        links: [
          { label: "Dashboard", to: "/dashboard" },
          { label: "My courses", to: "/my/courses" },
          { label: "My notes", to: "/notes" },
          { label: "My profile", to: "/profile" },
        ],
      },
      {
        heading: "AquaQBank",
        links: [
          { label: "About us", to: "/about" },
          { label: "Support", to: "/support" },
        ],
      },
    ] as FooterColumn[],
    policies: [
      { label: "Terms", to: "/terms" },
      { label: "Privacy", to: "/privacy" },
      { label: "Refunds", to: "/refund-policy" },
    ] as FooterLink[],
  },
  ar: {
    label: "تذييل الموقع",
    home: "AquaQBank الرئيسية",
    top: "إلى الأعلى",
    title: ["أجب.", "واعرف السبب."],
    text: "مع كل سؤال شرحه، كتبه طلاب طب.",
    button: "تصفّح الدورات",
    soon: "قريباً",
    legal: "السياسات",
    columns: [
      {
        heading: "الدراسة",
        links: [
          { label: "الجامعات", to: "/universities" },
          { label: "الدورات", to: "/courses" },
          { label: "اللجنة", to: "/committee" },
          { label: "أدلة الدراسة", to: "/guides" },
        ],
      },
      {
        heading: "مكتبك",
        links: [
          { label: "لوحتي", to: "/dashboard" },
          { label: "دوراتي", to: "/my/courses" },
          { label: "ملاحظاتي", to: "/notes" },
          { label: "حسابي", to: "/profile" },
        ],
      },
      {
        heading: "AquaQBank",
        links: [
          { label: "من نحن", to: "/about" },
          { label: "الدعم", to: "/support" },
        ],
      },
    ] as FooterColumn[],
    policies: [
      { label: "الشروط", to: "/terms" },
      { label: "الخصوصية", to: "/privacy" },
      { label: "الاسترداد", to: "/refund-policy" },
    ] as FooterLink[],
  },
};
