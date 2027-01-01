import { useCallback } from "react";
import { useLang } from "@/components/LanguageProvider";

/**
 * The words of the sign-in screens that are not edited in the admin (those are cms.login.* and
 * cms.register.*). Each screen has one drawing from a medical student's world that fits what is being
 * done there, and one checked fact about it: blood comes home, a heart starts to beat, a memory is lost and
 * found, a new key is cut, a person is told apart.
 */
export type AuthScreen = "login" | "register" | "forgot" | "reset" | "welcome";

/** In /public/sign-in; a new account has the water girl instead, who draws a heart. `alt` says what is drawn, `name` and `fact` stand under it. */
export const AUTH_FIGURES: Record<Exclude<AuthScreen, "register">, string> = {
  login: "heart",
  forgot: "brain",
  reset: "key",
  welcome: "print",
};

export const AUTH_FACTS: Record<
  "en" | "ar",
  Record<AuthScreen, { alt: string; name: string; fact: string }>
> = {
  en: {
    login: {
      alt: "A heart in cut paper, blue where the blood comes back and red where it leaves, and one line that goes out and returns.",
      name: "The heart",
      fact: "At rest it pumps about five litres a minute. That is roughly all your blood, out and back\u00a0again.",
    },
    register: {
      alt: "The AquaQBank water girl draws a heart on the wall with her marker, and it starts to beat.",
      name: "The heart",
      fact: "It beats about 100,000 times a day, and it makes its own rhythm without waiting for the\u00a0brain.",
    },
    forgot: {
      alt: "A brain in cut paper, with a small seahorse in a window in its side.",
      name: "The hippocampus",
      fact: "It helps you form new memories, and it takes its name from the Greek for\u00a0seahorse.",
    },
    reset: {
      alt: "A red key on its way into a blue enzyme, which has a gap of the same shape.",
      name: "The lock and key",
      fact: "In 1894 Emil Fischer wrote that an enzyme and its substrate must fit each other like a lock and a\u00a0key.",
    },
    welcome: {
      alt: "A blue fingerprint on a card, with a red circle around some of its ridges.",
      name: "The fingerprint",
      fact: "Identical twins share the same DNA, and still their fingerprints are\u00a0different.",
    },
  },
  ar: {
    login: {
      alt: "قلب من ورق مقصوص، أزرق حيث يعود الدم وأحمر حيث يخرج، وخط واحد يخرج منه ويعود إليه.",
      name: "القلب",
      fact: "يضخ في الراحة نحو خمسة لترات في الدقيقة، أي كل دمك تقريبًا، ذهابًا وإيابًا.",
    },
    register: {
      alt: "فتاة الماء ترسم قلبًا على الجدار بقلمها، فيبدأ بالنبض.",
      name: "القلب",
      fact: "ينبض نحو 100,000 مرة في اليوم، ويصنع إيقاعه بنفسه دون أن ينتظر الدماغ.",
    },
    forgot: {
      alt: "دماغ من ورق مقصوص، وفي نافذة في جانبه حصان بحر صغير.",
      name: "الحصين",
      fact: "يساعدك على تكوين ذكريات جديدة، واسمه من الكلمة اليونانية لحصان البحر.",
    },
    reset: {
      alt: "مفتاح أحمر في طريقه إلى إنزيم أزرق فيه فراغ بالشكل نفسه.",
      name: "القفل والمفتاح",
      fact: "كتب إميل فيشر عام 1894 أن الإنزيم وركيزته يتطابقان كالقفل والمفتاح.",
    },
    welcome: {
      alt: "بصمة زرقاء على بطاقة، ودائرة حمراء حول بعض خطوطها.",
      name: "البصمة",
      fact: "يتشارك التوأمان المتطابقان الحمض النووي نفسه، وتبقى بصماتهما مختلفة.",
    },
  },
};

/** Arabic for the labels and messages that are written in English in the screens themselves. */
const AR: Record<string, string> = {
  // The frame
  "Back to home": "العودة إلى الرئيسية",
  Privacy: "الخصوصية",
  Terms: "الشروط",
  Support: "الدعم",
  optional: "اختياري",
  "Show password": "أظهر كلمة المرور",
  "Hide password": "أخفِ كلمة المرور",
  // Google
  "Continue with Google": "المتابعة بحساب Google",
  "Sign up with Google": "التسجيل بحساب Google",
  "Opening Google…": "جاري فتح Google…",
  or: "أو",
  "Google sign-in didn't complete. Please try again.":
    "لم يكتمل الدخول بحساب Google. حاول مرة أخرى.",
  // Sign in
  "Forgot password?": "نسيت كلمة المرور؟",
  "Keep me signed in on this device": "أبقني مسجّلًا على هذا الجهاز",
  "Not you? Use another email": "لست أنت؟ استخدم بريدًا آخر",
  "Can't sign in? Message us": "لا تستطيع الدخول؟ راسلنا",
  "Enter your password": "اكتب كلمة المرور",
  "Verify your email first": "أكّد بريدك أولًا",
  "Open that link, then sign in again.": "افتح الرابط ثم سجّل الدخول من جديد.",
  "Your account is temporarily stopped": "حسابك موقوف مؤقتًا",
  "Your account has been blocked": "حسابك محظور",
  "Access returns on": "يعود الدخول في",
  Close: "إغلاق",
  // Create account
  "Your full name": "اسمك الكامل",
  "Choose a username": "اختر اسم مستخدم",
  "At least 6 characters": "ستة أحرف على الأقل",
  "Re-enter your password": "أعد كتابة كلمة المرور",
  "Check your email": "افتح بريدك",
  "Not there? Look in your spam or junk folder.": "لم تجده؟ ابحث في مجلد الرسائل غير المرغوبة.",
  "Sign in": "تسجيل الدخول",
  "Go to sign in": "إلى تسجيل الدخول",
  "We sent a verification link to": "أرسلنا رابط التأكيد إلى",
  "Open that link to activate your account, then sign in.":
    "افتح الرابط لتفعيل حسابك، ثم سجّل الدخول.",
  "Please accept the Terms of Service and Privacy Policy to continue.":
    "يرجى الموافقة على شروط الخدمة وسياسة الخصوصية للمتابعة.",
  "Please check your information.": "يرجى مراجعة بياناتك.",
  "Please enter your full name.": "يرجى كتابة اسمك الكامل.",
  "Username must be at least 3 characters.": "اسم المستخدم 3 أحرف على الأقل.",
  "Username must be less than 30 characters.": "اسم المستخدم أقل من 30 حرفًا.",
  "Username can only contain letters, numbers, and underscores.":
    "اسم المستخدم حروف إنجليزية وأرقام وشرطة سفلية فقط.",
  "Please enter a valid email address.": "يرجى كتابة بريد إلكتروني صحيح.",
  "Please enter a valid phone number.": "يرجى كتابة رقم هاتف صحيح.",
  "Password must be at least 6 characters.": "كلمة المرور 6 أحرف على الأقل.",
  "Passwords do not match.": "كلمتا المرور غير متطابقتين.",
  "This username is already taken.": "اسم المستخدم هذا محجوز.",
  "This username is already taken — try another one.": "اسم المستخدم هذا محجوز، جرّب غيره.",
  "This phone number is already registered.": "رقم الهاتف هذا مسجّل من قبل.",
  "This email is already registered.": "هذا البريد مسجّل من قبل.",
  "That username or phone number is already in use.": "اسم المستخدم أو رقم الهاتف مستخدم من قبل.",
  "Something went wrong.": "حدث خطأ ما.",
  // Forgot and new password
  "Reset your password": "استعد كلمة المرور",
  "Write the email you signed up with. We send you a link to set a new password.":
    "اكتب البريد الذي سجّلت به، ونرسل إليك رابطًا لاختيار كلمة مرور جديدة.",
  Email: "البريد الإلكتروني",
  "Sending…": "جاري الإرسال…",
  "Send reset link": "أرسل الرابط",
  "Remembered it?": "تذكّرتها؟",
  "Back to sign in": "العودة إلى تسجيل الدخول",
  "Please enter your email address.": "يرجى كتابة بريدك الإلكتروني.",
  "We sent a link to set a new password to": "أرسلنا رابطًا لاختيار كلمة مرور جديدة إلى",
  "It arrives in a few minutes if this email has an account.":
    "يصل خلال دقائق إذا كان لهذا البريد حساب.",
  "Set a new password": "اختر كلمة مرور جديدة",
  "You will use it the next time you sign in.": "ستستخدمها في المرة القادمة التي تدخل فيها.",
  "Changed your mind?": "غيّرت رأيك؟",
  "Password updated": "تغيّرت كلمة المرور",
  "Taking you to the sign-in page…": "ننقلك إلى صفحة الدخول…",
  "Open this page from the reset link in your email. If you got here another way, ask for a new link.":
    "افتح هذه الصفحة من الرابط الذي في بريدك. إذا وصلت إليها بطريقة أخرى، فاطلب رابطًا جديدًا.",
  "Ask for a new link": "اطلب رابطًا جديدًا",
  "New password": "كلمة المرور الجديدة",
  "Confirm new password": "تأكيد كلمة المرور",
  "Saving…": "جاري الحفظ…",
  "Save new password": "احفظ كلمة المرور",
  // After Google: finishing the profile
  "Finish your profile": "أكمل حسابك",
  "Signed in as": "دخلت باسم",
  "Full name": "الاسم الكامل",
  Username: "اسم المستخدم",
  "Phone number": "رقم الهاتف",
  Continue: "متابعة",
  "Sign out": "تسجيل الخروج",
  "Signing you in…": "جاري إدخالك…",
  "We couldn't finish signing you in.": "لم نستطع إكمال دخولك.",
};

/** The English text in the visitor's language; what has no Arabic here stays as it is. */
export function useSay() {
  const { lang } = useLang();
  return useCallback((text: string) => (lang === "ar" ? (AR[text] ?? text) : text), [lang]);
}
