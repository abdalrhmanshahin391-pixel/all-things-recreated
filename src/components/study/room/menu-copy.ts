/** Every word of the pages the side bar opens: all courses, my notes, profile, study mode. */
const plural = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

export const COURSES = {
  search: "Find a course",
  slides: "Go to a year",
  courses: (n: number) => plural(n, "course"),
  questions: (n: number) => plural(n, "question"),
  topics: (n: number) => plural(n, "topic"),
  zero: "Zero",
  every: "All years",
  all: "All",
  semester: { 1: "Semester 1", 2: "Semester 2" } as Record<number, string>,
  bySemester: "Show by semester",
  start: "Start",
  go: "Continue",
  open: "Open",
  free: "Free",
  unlock: "Unlock",
  until: (date: string) => `until ${date}`,
  soon: "Coming soon",
  soonAdmin: "Coming soon, hidden from students",
  offer: "Offer",
  limitedOffer: "Limited offer",
  none: (q: string) => `No course matches “${q}”.`,
  clear: "Show all courses",
};

export const RECALL = {
  title: "Just finished an exam?",
  text: "Write down a question you remember, or the points it asked about. The team reviews every recall and adds it to the bank.",
  button: "Add an exam recall",
  dialog: "Exam recall",
  intro: "Tell us what your exam asked. We review it and add it as a question.",
  thanks: "Thank you.",
  thanksText: "The team will review it and add it to the bank as a question.",
};

export const NOTES = {
  title: "My notes",
  sum: (notes: number, courses: number) =>
    `${plural(notes, "note")} from ${plural(courses, "course")}.`,
  search: "Search your notes",
  all: "All courses",
  byCourse: "Show the notes of one course",
  other: "Without a topic",
  count: (n: number) => plural(n, "note"),
  yours: "Your note",
  add: "Write in the margin",
  edit: "Edit",
  delete: "Delete",
  save: "Save",
  saving: "Saving",
  cancel: "Cancel",
  placeholder: "What do you want to remember about this?",
  more: "Show the rest",
  less: "Show less",
  none: "No note matches that.",
  clear: "Show all notes",
  saveFailed: "The note was not saved. Your words are still here, try again.",
  deleteFailed: "The note was not deleted. Try again.",
  deleteTitle: "Delete this note?",
  deleteText: "The saved text and what you wrote beside it will be gone.",
  keep: "Keep it",
  emptyTitle: "Your margins are still clean.",
  emptyText:
    "Everything you save from an explanation lands here, with room beside it for your words.",
  steps: [
    "Open the explanation of any question.",
    "Press Create Note and highlight the lines worth keeping.",
    "Press Capture, and add a word of your own.",
  ],
  emptyMargin: "This side is yours.",
  emptyButton: "Choose a course",
  failed: "Your notes could not be loaded. They are safe, only the connection failed.",
};

export const SAVE_NOTE = {
  title: "Save to My notes",
  text: "Add a word of your own beside it. You will find both in My notes.",
  save: "Save note",
  failed: "The note was not saved. Try again.",
};

export const PROFILE = {
  title: "Profile",
  text: "Your name here is the name on your badge.",
  since: "Member since",
  noName: "Your name",
  role: {
    admin: "Admin",
    golden: "Golden member",
    teacher: "Teacher",
    committee: "Committee",
    qa: "QA",
    student: "Student",
  },
  roleText: {
    golden: "All courses and lectures are included.",
    committeeEn: "You can edit in the Committee section.",
    committeeAr: "Member of the Medicine and Surgery Committee.",
  },
  details: "Your details",
  fullName: "Full name",
  username: "Username",
  email: "Email",
  emailHint: "You sign in with it, so it can't be changed here.",
  phone: "Phone number",
  save: "Save changes",
  saving: "Saving",
  saved: "Saved.",
  signedOut: "You are signed out. Sign in again to save.",
  usernameTaken: "That username is already taken.",
  phoneTaken: "That phone number is already in use.",
  notifications: "Notifications",
  password: "Password",
  current: "Current password",
  next: "New password",
  nextHint: "Use at least 6 characters.",
  confirm: "New password again",
  strength: { short: "Too short", okay: "Okay", good: "Good", strong: "Strong" },
  change: "Change password",
  changing: "Changing",
  changed: "Password changed.",
  wrongCurrent: "The current password is not right.",
  tooShort: "The new password needs at least 6 characters.",
  noMatch: "The two new passwords are not the same.",
  reset: "Email me a reset link",
  resetting: "Sending",
  resetSent: (email: string) => `We sent a reset link to ${email}. Check your inbox.`,
  billing: "Billing",
  billingText:
    "See your saved cards, invoices and receipts, or remove a card. This opens Paddle, the company that takes our payments.",
  billingButton: "Open billing",
  billingNote: "Your card details are kept by Paddle, never on AquaQBank.",
  billingFailed: "Could not open billing. Try again.",
};

const size = (n: number, seconds: number) => `${plural(n, "question")}, ${seconds} seconds each.`;
export const CHALLENGE = {
  menu: "Challenge",
  dashboard: "Challenge dashboard",
  none: (n: number, seconds: number) => ({
    title: "Take the course challenge",
    text: `${size(n, seconds)} One attempt, ranked against your classmates.`,
    button: "View challenge",
  }),
  active: {
    title: "Your challenge is in progress",
    text: "The question you left is marked wrong. Continue with the next one.",
    button: "Resume",
  },
  finished: {
    title: "Challenge finished",
    text: "See your rank, the leaderboard and the right answers.",
    button: "See results",
  },
  on: (n: number, seconds: number) => ({
    title: "The challenge is on",
    text: `${size(n, seconds)} Follow the players and the results.`,
    button: "Open dashboard",
  }),
  off: {
    title: "The challenge is off",
    text: "Only admins see this. Choose its topics and turn it on for students.",
    button: "Set it up",
  },
};

export const STUDY = {
  title: "Study mode",
  topic: "Topic",
  topicOf: (i: number, n: number) => `Topic ${i} of ${n}`,
  practise: "Practise this topic",
  next: "Next topic",
  edit: "Edit these questions",
  noTopics: "This course has no questions to study yet.",
  empty:
    "There is nothing to study in this topic. It may be empty, or not open on your account yet.",
  toCourse: "Back to the course",
  failed: "The questions could not be loaded. Check your connection.",
  signIn: "Sign in to study this course.",
  signInButton: "Sign in",
  loading: "Opening the questions",
};
