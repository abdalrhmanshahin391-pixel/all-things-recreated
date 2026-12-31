import { useEffect, useId, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { useLang } from "@/components/LanguageProvider";
import { AquaGreeter } from "@/components/auth/AquaGreeter";
import { AUTH_LINES, useSay, type AuthScreen } from "@/components/auth/copy";
import type { Mood } from "@/components/auth/greeter";
import "@/components/home/front/front.css";
import "@/components/auth/auth.css";

/**
 * The frame of sign in, create account, forgot and new password, and finishing a profile: a large
 * sentence and the water girl on one side, the form on a white card on the other. She answers what
 * happens in the form; nothing is told by her alone.
 */
export function AuthShell({
  screen,
  title,
  subtitle,
  wide = false,
  state,
  children,
  footer,
}: {
  screen: AuthScreen;
  title: string;
  subtitle: string;
  /** A longer form: from 640px its short fields stand two in a row. */
  wide?: boolean;
  /** Where the form is: being sent, refused, or done. */
  state?: "busy" | "error" | "done" | "" | null;
  children: ReactNode;
  footer: ReactNode;
}) {
  const { lang } = useLang();
  const say = useSay();
  const ar = lang === "ar";
  const words = AUTH_LINES[lang][screen];
  const makesAccount = screen === "register" || screen === "welcome";

  const [mood, setMood] = useState<Mood>("hello");
  const [look, setLook] = useState(0);
  useEffect(() => {
    if (state) setMood(state === "done" ? "yes" : "ask");
    else setMood((m) => (m === "yes" || m === "ask" ? "wait" : m));
  }, [state]);

  /** What she makes of the field a person is in. */
  function follow(target: EventTarget) {
    const input = (target as Element).closest(".au-box")?.querySelector("input");
    if (!input) return setMood((m) => (m === "read" || m === "hide" || m === "peek" ? "wait" : m));
    const secret = input.autocomplete.endsWith("password");
    setMood(!secret ? "read" : input.type === "password" ? "hide" : "peek");
    setLook(Math.min(1, input.value.length / 26));
  }

  return (
    <div className="fp au min-h-screen">
      <header className="fp-bar">
        <div className="fp-wrap fp-bar-in">
          <Link to="/" aria-label="AquaQBank">
            <Logo className="fp-logo" />
          </Link>
          <div className="fp-bar-end">
            <Link to="/" className="fp-bar-link">
              <ArrowLeft size={18} strokeWidth={2.4} aria-hidden="true" />
              {say("Back to home")}
            </Link>
          </div>
        </div>
      </header>

      <main className="au-main fp-wrap">
        <div className="au-words">
          <p className="au-line">
            {words.line[0]}
            <br />
            {words.line[1]}
          </p>
          <p className="au-more">{words.more}</p>
          <AquaGreeter mood={mood} look={look} />
        </div>
        <div
          className="au-card"
          data-wide={wide ? "" : undefined}
          onFocus={(e) => follow(e.target)}
          onInput={(e) => follow(e.target)}
          onBlur={() => setMood((m) => (m === "read" || m === "hide" || m === "peek" ? "wait" : m))}
          // the eye of a password: by then the field has changed
          onClick={(e) => {
            const { target } = e;
            if ((target as Element).closest(".au-eye")) setTimeout(() => follow(target));
          }}
        >
          <div className="au-head">
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          {children}
          <div className="au-below">
            <div>{footer}</div>
            {makesAccount && (
              <p className="au-small">
                {ar ? "بإنشاء حساب فأنت توافق على " : "By creating an account you agree to our "}
                <Link to="/terms" target="_blank">
                  {ar ? "الشروط" : "terms"}
                </Link>
                {ar ? " و" : " and "}
                <Link to="/privacy" target="_blank">
                  {ar ? "سياسة الخصوصية" : "privacy policy"}
                </Link>
                .
              </p>
            )}
          </div>
        </div>
      </main>

      {/* Finishing a profile has the site's full footer under it. */}
      {screen !== "welcome" && (
        <footer className="au-foot">
          <div className="fp-wrap">
            <span dir="ltr">© {new Date().getFullYear()} AquaQBank</span>
            <nav aria-label={ar ? "روابط" : "Links"}>
              <Link to="/privacy">{say("Privacy")}</Link>
              <Link to="/terms">{say("Terms")}</Link>
              <Link to="/support">{say("Support")}</Link>
            </nav>
          </div>
        </footer>
      )}
    </div>
  );
}

type FieldProps = Omit<ComponentPropsWithoutRef<"input">, "id" | "className"> & {
  label: string;
  /** Stands at the end of the label's line. */
  aside?: ReactNode;
  /** Shares its row with the next field on a wide card. */
  half?: boolean;
};

export function Field({ label, aside, half, children, ...input }: FieldProps) {
  const id = useId();
  return (
    <div className={half ? "au-half" : undefined}>
      <div className="au-label">
        <label htmlFor={id}>{label}</label>
        {aside}
      </div>
      <div className="au-box">
        <input id={id} className="au-input" {...input} />
        {children}
      </div>
    </div>
  );
}

/** A password with the eye that shows it. `shown` belongs to the form, so two fields can share it. */
export function PasswordField({
  shown,
  onToggle,
  ...field
}: Omit<FieldProps, "type" | "children"> & { shown: boolean; onToggle?: () => void }) {
  const say = useSay();
  return (
    <Field {...field} type={shown ? "text" : "password"} dir="ltr">
      {onToggle && (
        <button
          type="button"
          className="au-eye"
          onClick={onToggle}
          aria-label={say(shown ? "Hide password" : "Show password")}
        >
          {shown ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      )}
    </Field>
  );
}

export function ErrorBox({ message }: { message: string }) {
  const say = useSay();
  return (
    <p role="alert" className="au-error">
      {say(message)}
    </p>
  );
}
