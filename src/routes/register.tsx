import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, MailCheck } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { AuthShell, ErrorBox, Field, PasswordField } from "@/components/AuthShell";
import { useSay } from "@/components/auth/copy";
import { GoogleButton, AuthDivider } from "@/components/auth/GoogleButton";
import { useLang } from "@/components/LanguageProvider";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Create account — AquaQBank academy" },
      { name: "description", content: "Create your AquaQBank academy account." },
    ],
  }),
  component: RegisterPage,
});

const schema = z
  .object({
    full_name: z.string().trim().min(2, "Please enter your full name.").max(100),
    username: z
      .string()
      .trim()
      .min(3, "Username must be at least 3 characters.")
      .max(30, "Username must be less than 30 characters.")
      .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores."),
    email: z.string().trim().email("Please enter a valid email address.").max(255),
    phone: z
      .string()
      .trim()
      .max(20)
      .optional()
      .or(z.literal(""))
      .refine((v) => !v || /^[0-9+\-\s()]{6,20}$/.test(v), "Please enter a valid phone number."),
    password: z.string().min(6, "Password must be at least 6 characters.").max(72),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, {
    message: "Passwords do not match.",
    path: ["confirm"],
  });

function RegisterPage() {
  const { t } = useTranslation();
  const { lang } = useLang();
  const say = useSay();
  const ar = lang === "ar";
  const [form, setForm] = useState({
    full_name: "",
    username: "",
    email: "",
    phone: "",
    password: "",
    confirm: "",
  });
  const [accepted, setAccepted] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!accepted) {
      setError("Please accept the Terms of Service and Privacy Policy to continue.");
      return;
    }

    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your information.");
      return;
    }
    const data = parsed.data;
    const phone = data.phone ? data.phone : null;

    setLoading(true);
    try {
      // Pre-check uniqueness on username and phone via security-definer RPC
      // (email uniqueness is enforced by Supabase Auth)
      const { data: taken, error: rpcErr } = await (supabase.rpc as any)("identity_taken", {
        _username: data.username,
        _phone: phone ?? "",
      });
      if (rpcErr) {
        setError(rpcErr.message);
        setLoading(false);
        return;
      }
      if (taken?.username) {
        setError("This username is already taken.");
        setLoading(false);
        return;
      }
      if (taken?.phone) {
        setError("This phone number is already registered.");
        setLoading(false);
        return;
      }

      const { error: signUpError } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          emailRedirectTo: `${window.location.origin}/`,
          data: {
            full_name: data.full_name,
            username: data.username,
            phone: phone ?? "",
          },
        },
      });

      if (signUpError) {
        const msg = signUpError.message.toLowerCase();
        if (msg.includes("registered") || msg.includes("exists")) {
          setError("This email is already registered.");
        } else {
          setError(signUpError.message);
        }
        setLoading(false);
        return;
      }

      setSentTo(data.email);
      setLoading(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong.";
      // Surface unique-constraint races from the profile trigger
      if (/duplicate|unique/i.test(msg)) {
        setError("That username or phone number is already in use.");
      } else {
        setError(msg);
      }
      setLoading(false);
    }
  }

  if (sentTo) {
    return (
      <AuthShell
        screen="register"
        state="done"
        title={say("Check your inbox")}
        subtitle={say("One last step before you can sign in.")}
        footer={
          <>
            {say("Already verified?")}{" "}
            <Link to="/login" className="au-link">
              {say("Sign in")}
            </Link>
          </>
        }
      >
        <div className="au-done">
          <MailCheck size={40} strokeWidth={1.8} aria-hidden="true" />
          <p className="au-text">
            {say("We sent a verification link to")} <b dir="ltr">{sentTo}</b>
          </p>
          <p className="au-text">
            {say(
              "Open that email and click the link to activate your account. You won't be able to sign in until your email is verified.",
            )}
          </p>
          <p className="au-text">
            {say(
              "Please check your spam / junk folder — the verification email often lands there. Mark it as “Not spam” so future emails reach your inbox.",
            )}
          </p>
          <Link to="/login" className="fp-btn">
            {say("Go to sign in")}
            <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      screen="register"
      state={loading ? "busy" : error && "error"}
      wide
      title={t("cms.register.title")}
      subtitle={t("cms.register.subtitle")}
      footer={
        <>
          {t("cms.register.footerText")}{" "}
          <Link to="/login" className="au-link">
            {t("cms.register.footerLink")}
          </Link>
        </>
      }
    >
      {error && <ErrorBox message={error} />}

      <GoogleButton label="Sign up with Google" onError={setError} />
      <AuthDivider />

      <form onSubmit={handleSubmit} className="au-form">
        <Field
          half
          label={t("cms.register.fullName")}
          type="text"
          autoComplete="name"
          value={form.full_name}
          onChange={(e) => update("full_name", e.target.value)}
          placeholder={say("Your full name")}
        />
        <Field
          half
          label={t("cms.register.username")}
          type="text"
          autoComplete="username"
          value={form.username}
          onChange={(e) => update("username", e.target.value)}
          placeholder={say("Choose a username")}
        />
        <Field
          half
          label={t("cms.register.email")}
          type="email"
          dir="ltr"
          autoComplete="email"
          value={form.email}
          onChange={(e) => update("email", e.target.value)}
          placeholder="you@example.com"
        />
        <Field
          half
          label={t("cms.register.phone")}
          aside={<span className="au-optional">{say("optional")}</span>}
          type="tel"
          dir="ltr"
          autoComplete="tel"
          value={form.phone}
          onChange={(e) => update("phone", e.target.value)}
          placeholder="07XXXXXXXX"
        />
        <PasswordField
          half
          label={t("cms.register.password")}
          autoComplete="new-password"
          value={form.password}
          onChange={(e) => update("password", e.target.value)}
          placeholder={say("At least 6 characters")}
          shown={showPw}
          onToggle={() => setShowPw((v) => !v)}
        />
        <PasswordField
          half
          label={t("cms.register.confirm")}
          autoComplete="new-password"
          value={form.confirm}
          onChange={(e) => update("confirm", e.target.value)}
          placeholder={say("Re-enter your password")}
          shown={showPw}
        />

        <label className="au-check">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
          />
          <span>
            {ar ? "قرأت وأوافق على " : "I have read and accept the "}
            <Link to="/terms" target="_blank">
              {ar ? "شروط الخدمة" : "Terms of Service"}
            </Link>
            {ar ? " و" : ", "}
            <Link to="/privacy" target="_blank">
              {ar ? "سياسة الخصوصية" : "Privacy Policy"}
            </Link>
            {ar ? " و" : " and "}
            <Link to="/refund-policy" target="_blank">
              {ar ? "سياسة الاسترداد" : "Refund Policy"}
            </Link>
            .
          </span>
        </label>
        {/* A legal notice: its wording is the team's, so it is not translated here. */}
        <p className="au-small" lang="en" dir="ltr">
          AquaQBank sells online access to solved university archive exam questions with written
          explanations — digital content only, no physical goods. Access is sold per academic year
          or per semester depending on the course. Orders are processed by Paddle.com, our reseller
          and Merchant of Record, which will appear on your statement. Content is unlocked
          immediately, so purchases are non-refundable once accessed, except in the cases listed in
          the Refund Policy. Accounts are personal and must not be shared.
        </p>

        <button type="submit" disabled={loading || !accepted} className="fp-btn">
          {loading ? t("cms.register.submitting") : t("cms.register.submit")}
          {!loading && <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />}
        </button>
      </form>
    </AuthShell>
  );
}
