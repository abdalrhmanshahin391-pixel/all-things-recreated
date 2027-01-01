import { useCallback } from "react";
import { useLang } from "@/components/LanguageProvider";

/**
 * The words of the sign-in screens that are not edited in the admin (those are cms.login.* and
 * cms.register.*). Each screen has one drawing from a medical student's world that fits what is being
 * done there, and one checked fact about it: blood comes home, a hand is raised, a memory is lost and
 * found, a new key is cut, a person is told apart.
 */
export type AuthScreen = "login" | "register" | "forgot" | "reset" | "welcome";

/** In /public/sign-in. `alt` says what is drawn, `name` and `fact` stand under it. */
export const AUTH_FIGURES: Record<AuthScreen, string> = {
  login: "heart",
  register: "hand",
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
      alt: "An X-ray of a hand, with one small bone of the wrist circled in red.",
      name: "The hand",
      fact: "Each one has 27 bones. Your two hands hold more than a quarter of the bones in your\u00a0body.",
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
      alt: "صورة أشعة ليد، وحول عظمة صغيرة في الرسغ دائرة حمراء.",
      name: "اليد",
      fact: "في كل يد 27 عظمة. في يديك معًا أكثر من ربع عظام جسمك.",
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
  "Your email isn't verified yet. Please open the verification link we sent you, then sign in again. If it isn't in your inbox, check your spam / junk folder.":
    "لم تؤكّد بريدك بعد. افتح رابط التأكيد الذي أرسلناه إليك ثم سجّل الدخول من جديد. إذا لم تجده في الوارد، فابحث في مجلد الرسائل غير المرغوبة.",
  "Your account is temporarily stopped": "حسابك موقوف مؤقتًا",
  "Your account has been blocked": "حسابك محظور",
  "Access returns on": "يعود الدخول في",
  Close: "إغلاق",
  // Create account
  "Your full name": "اسمك الكامل",
  "Choose a username": "اختر اسم مستخدم",
  "At least 6 characters": "ستة أحرف على الأقل",
  "Re-enter your password": "أعد كتابة كلمة المرور",
  "Check your inbox": "افتح بريدك",
  "One last step before you can sign in.": "خطوة أخيرة قبل أن تدخل.",
  "Already verified?": "أكّدت بريدك؟",
  "Sign in": "تسجيل الدخول",
  "Go to sign in": "إلى تسجيل الدخول",
  "We sent a verification link to": "أرسلنا رابط التأكيد إلى",
  "Open that email and click the link to activate your account. You won't be able to sign in until your email is verified.":
    "افتح الرسالة واضغط الرابط لتفعيل حسابك. لن تستطيع الدخول قبل تأكيد بريدك.",
  "Please check your spam / junk folder — the verification email often lands there. Mark it as “Not spam” so future emails reach your inbox.":
    "ابحث أيضًا في مجلد الرسائل غير المرغوبة، فكثيرًا ما تصل الرسالة إليه. علّمها «ليست غير مرغوبة» لتصلك رسائلنا القادمة في الوارد.",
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
  "If an account exists for this email, a reset link is on its way. It opens a page where you set a new password.":
    "إذا كان لهذا البريد حساب، فالرابط في طريقه إليه. يفتح لك صفحة تختار فيها كلمة مرور جديدة.",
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
