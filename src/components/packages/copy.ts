/** Every word of the packages page that is not typed in the admin, in one place. */
export const PACKAGES = {
  title: "Take the whole\u00a0course.",
  text: "A package opens several courses with one payment.",
  tablet: "A tablet is a question bank",
  capsule: "A capsule is a set of recorded lectures",
  loading: "Opening the packages",
  failed: "The packages could not be loaded.",
  checkoutFailed: "The checkout could not be opened.",
  empty: {
    title: "The first packages are on\u00a0their\u00a0way.",
    text: "Until they are here, every course is on the courses page.",
    button: "Browse courses",
  },
  forOne: "For one student",
  forGroup: (n: number) => `For a group of ${n}`,
  pick: (n: number, all: number) => `You choose ${n} of these ${all}`,
  items: (n: number) => `${n} ${n === 1 ? "course" : "courses"} inside`,
  questions: (n: number) => `${n.toLocaleString("en-US")} questions`,
  lectures: "recorded lectures",
  year: (y: number) => (y ? `Year ${y}` : "Zero course"),
  showAll: (n: number) => `Show all ${n}`,
  save: (p: number) => `Save ${p}%`,
  once: "One payment",
  buy: (price: string) => `Subscribe for ${price}`,
  choose: (n: number) => `Choose your ${n}`,
  group: "Add your group",
  opening: "Opening the checkout",
  secure: "Secure payment by Paddle",
  close: "Close",
};

export const CHOICE = {
  text: (n: number) => `Choose ${n}, and the strip is full.`,
  find: "Find a course",
  none: "No course has these words.",
  left: (n: number) => `${n} more to choose`,
  ready: "The strip is full.",
  pay: (price: string) => `Pay ${price}`,
};

export const GROUP = {
  text: (n: number) =>
    `You have the first place. Add the other ${n === 1 ? "student" : `${n} students`} by their AquaQBank accounts.`,
  you: "You",
  find: "Username, email or full name",
  label: "Find a student",
  full: "Everyone is here.",
  none: "No account has this name.",
  remove: (name: string) => `Remove ${name}`,
  pay: (price: string) => `Pay ${price}`,
};

/** The price as it is, cents and all. */
export function money(amount: number | string, currency?: string | null) {
  const n = Number(amount);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: (currency || "usd").toUpperCase(),
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    }).format(n);
  } catch {
    return `$${n}`;
  }
}
