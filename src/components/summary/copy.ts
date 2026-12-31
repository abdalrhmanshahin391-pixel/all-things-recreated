/** Every word of the summaries' pages that is not typed by their author, in one place. */
export const SUMMARIES = {
  title: "A whole topic, on\u00a0a\u00a0few\u00a0pages.",
  text: "Choose a topic from the bank, your red flags, a text, photos of a book or a PDF. AI writes it up as one summary, with tables, traps and a recap.",
  create: "New summary",
  yours: "Your summaries",
  count: (n: number) => `${n} ${n === 1 ? "summary" : "summaries"}`,
  failed: "Your summaries could not be loaded. They are safe: refresh the page to try again.",
  empty: {
    title: "The first one starts here.",
    text: "Your summaries will stand here, each with its own cover.",
  },
  guest: {
    title: "Sign in to make summaries.",
    text: "They are kept in your account.",
    button: "Sign in",
  },
  public: "Public",
  private: "Private",
  makePrivate: "Public. Press to make it private.",
  makePublic: "Private. Press to make it public.",
  copyLink: "Copy the link",
  copied: "Link copied.",
  remove: "Delete",
  sure: "Delete this summary?",
  removed: "Summary deleted.",
  by: (name: string) => `By ${name}`,
};

export const READER = {
  back: "All summaries",
  share: "Copy link",
  pdf: "Save as PDF",
  loading: "Opening the summary",
  failed: "The summary could not be loaded. Refresh the page to try again.",
  missing: "This summary is not here, or it is private.",
  contents: "Contents",
  recap: "Quick recap",
  noRecap: "This summary has no recap.",
  page: (n: number) => `Page ${n}`,
};

export const LABELS = {
  highYield: "High yield",
  trap: "Common trap",
  pearl: "Clinical pearl",
  note: "Note",
  mnemonic: "Mnemonic",
  usage: "When to use it",
};

export const NEW = {
  back: "All summaries",
  steps: ["What it is made from", "How it reads"],
  title: ["What should it be made\u00a0from?", "How should it\u00a0read?"],
  sources: {
    subject: "A topic",
    flags: "My red flags",
    text: "Text",
    photos: "Photos",
    pdf: "PDF",
  },
  flagsNote: "Made only from the questions you flagged in this topic.",
  next: "Continue",
  previous: "Back",
  make: "Make the summary",
  making: "Making your summary",
  wait: "This usually takes 10 to 25 seconds.",
  yourTitle: "Your title",
  preview: "The cover, as it will look",
  lengths: {
    short: ["Short", "2 to 3 pages"],
    standard: ["Standard", "4 to 6 pages"],
    comprehensive: ["Comprehensive", "8 to 12 pages"],
  },
  tones: {
    exam: ["Exam", "What is asked, and the traps"],
    concept: ["Concept", "Why it happens"],
    revision: ["Revision", "Short lines, like flashcards"],
  },
  providers: {
    gemini: ["Gemini", "Free, uses the saved key"],
    lovable: ["Lovable AI", "Paid, always available"],
  },
} as const;
