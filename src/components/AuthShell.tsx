import { useId, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { useLang } from "@/components/LanguageProvider";
import { ThemeButton } from "@/components/ThemeButton";
import { AquaWrite } from "@/components/aqua-girl/AquaWrite";
import { Drawing } from "@/components/auth/Drawing";
import { AUTH_FACTS, AUTH_FIGURES, useSay, type AuthScreen } from "@/components/auth/copy";
import "@/components/home/front/front.css";
import "@/components/auth/auth.css";

/**
 * The frame of sign in, create account, forgot and new password, and finishing a profile: a drawing
 * with a short fact under it on one side, and the form on the open page on the other. On a phone the
 * drawing is small, beside the title, and the fact comes after the form.
 */
export function AuthShell({
  screen,
  title,
  subtitle,
  wide = false,
  children,
  footer,
}: {
  screen: AuthScreen;
  title: string;
  subtitle: string;
  /** A longer form: from 640px its short fields stand two in a row. */
  wide?: boolean;
  children: ReactNode;
  footer: ReactNode;
}) {
  const { lang } = useLang();
  const say = useSay();
  const ar = lang === "ar";
  const { alt, name, fact } = AUTH_FACTS[lang][screen];
  const makesAccount = screen === "register" || screen === "welcome";

  return (
    <div className="fp au min-h-screen">
      <header className="fp-bar">
        <div className="fp-wrap au-bar">
          <Link to="/" className="fp-bar-link">
            <ArrowLeft size={20} strokeWidth={2.4} aria-hidden="true" />
            <span>{say("Back to home")}</span>
          </Link>
          <Link to="/" aria-label="AquaQBank">
            <Logo className="fp-logo" />
          </Link>
          <ThemeButton />
        </div>
      </header>

      <main className="au-main fp-wrap" data-wide={wide ? "" : undefined}>
        <div className="au-figure">
          {screen === "register" ? (
            <div className="au-art">
              <AquaWrite title="heart" text={alt} />
            </div>
          ) : (
            <Drawing key={screen} name={AUTH_FIGURES[screen]} alt={alt} />
          )}
          <p className="au-fact">
            <b>{name}</b>
            {fact}
          </p>
        </div>
        <div className="au-side">
          <div className="au-head">
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          <div className="au-body">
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
