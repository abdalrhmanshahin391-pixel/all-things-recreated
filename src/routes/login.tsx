import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  loadRememberedLogin,
  saveRememberedLogin,
  clearRememberedLogin,
} from "@/lib/remember-login";
import { MailNote } from "@/components/auth/MailNote";
import { AuthShell, ErrorBox, Field, PasswordField } from "@/components/AuthShell";
import { useSay } from "@/components/auth/copy";
import { GoogleButton, AuthDivider } from "@/components/auth/GoogleButton";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Sign in — AquaQBank academy" },
      { name: "description", content: "Sign in to your AquaQBank academy account." },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { next?: string } => ({
    next:
      typeof s.next === "string" && s.next.startsWith("/") && !s.next.startsWith("//")
        ? s.next
        : "",
  }),
  component: LoginPage,
});

function LoginPage() {
  const { t } = useTranslation();
  const say = useSay();
  const navigate = useNavigate();
  const router = useRouter();
  const { next } = Route.useSearch();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [hasSaved, setHasSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The address that was not verified yet, while the note about it is open. */
  const [unverified, setUnverified] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<{
    kind: "block" | "suspend";
    message: string | null;
    until: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const saved = loadRememberedLogin();
    if (!saved) return;
    setIdentifier(saved.email);
    setRemember(true);
    setHasSaved(true);
  }, []);

  function clearSaved() {
    clearRememberedLogin();
    setIdentifier("");
    setHasSaved(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!identifier.trim() || !password) {
      setError(t("cms.login.errFill"));
      return;
    }

    setLoading(true);

    const withTimeout = <T,>(p: PromiseLike<T>, ms: number): Promise<T> =>
      new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error("timeout")), ms);
        Promise.resolve(p).then(
          (v) => {
            clearTimeout(t);
            resolve(v);
          },
          (e) => {
            clearTimeout(t);
            reject(e);
          },
        );
      });

    try {
      const email = identifier.trim().toLowerCase();

      const { error: signInError } = (await withTimeout(
        supabase.auth.signInWithPassword({ email, password }),
        15_000,
      )) as { error: { message: string } | null };

      if (signInError) {
        const msg = (signInError.message ?? "").toLowerCase();
        if (msg.includes("confirm") || msg.includes("verif")) {
          setUnverified(email);
        } else {
          setError(t("cms.login.errInvalid"));
        }
        setLoading(false);
        return;
      }

      // Blocked / temporarily suspended accounts
      const { data: sessionData } = await supabase.auth.getSession();
      const uid = sessionData.session?.user?.id;
      if (uid) {
        const { data: prof } = await (supabase.from as any)("profiles")
          .select("locked_at, lock_kind, lock_until, lock_message")
          .eq("id", uid)
          .maybeSingle();
        const stillLocked =
          prof?.locked_at &&
          (prof.lock_kind !== "suspend" ||
            !prof.lock_until ||
            new Date(prof.lock_until).getTime() > Date.now());
        if (stillLocked) {
          await supabase.auth.signOut();
          setBlocked({
            kind: prof.lock_kind === "suspend" ? "suspend" : "block",
            message: prof.lock_message ?? null,
            until: prof.lock_until ?? null,
          });
          setLoading(false);
          return;
        }
      }

      if (remember) saveRememberedLogin({ email });
      else clearRememberedLogin();

      if (next) {
        window.location.href = next;
        return;
      }
      navigate({ to: "/" });
      void router.invalidate();
    } catch (err) {
      const msg =
        err instanceof Error && err.message === "timeout"
          ? t("cms.login.errTimeout")
          : t("cms.login.errGeneric");
      setError(msg);
      setLoading(false);
    }
  }

  return (
    <AuthShell
      screen="login"
      title={t("cms.login.title")}
      subtitle={t("cms.login.subtitle")}
      footer={
        <>
          {t("cms.login.footerText")}{" "}
          <Link to="/register" className="au-link">
            {t("cms.login.footerLink")}
          </Link>
        </>
      }
    >
      {blocked && (
        <div role="dialog" aria-modal="true" aria-labelledby="au-stop-title" className="au-stop">
          <div>
            <h2 id="au-stop-title">
              {say(
                blocked.kind === "suspend"
                  ? "Your account is temporarily stopped"
                  : "Your account has been blocked",
              )}
            </h2>
            {blocked.message && <p className="au-text whitespace-pre-wrap">{blocked.message}</p>}
            {blocked.kind === "suspend" && blocked.until && (
              <p className="au-text">
                {say("Access returns on")} <b>{new Date(blocked.until).toLocaleString()}</b>
              </p>
            )}
            <button type="button" onClick={() => setBlocked(null)} className="fp-btn">
              {say("Close")}
            </button>
          </div>
        </div>
      )}

      {unverified && (
        <MailNote
          title={say("Verify your email first")}
          before={say("We sent a verification link to")}
          email={unverified}
          onClose={() => setUnverified(null)}
          action={
            <button type="button" className="fp-btn" onClick={() => setUnverified(null)}>
              {say("Back to sign in")}
            </button>
          }
        >
          {say("Open that link, then sign in again.")}
        </MailNote>
      )}

      {error && <ErrorBox message={error} />}

      <GoogleButton next={next || undefined} onError={setError} />
      <AuthDivider />

      <form onSubmit={handleSubmit} className="au-form">
        <Field
          label={t("cms.login.emailLabel")}
          type="email"
          dir="ltr"
          autoComplete="email"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="you@example.com"
        />
        <PasswordField
          label={t("cms.login.passwordLabel")}
          aside={
            <Link to="/forgot-password" className="au-link">
              {say("Forgot password?")}
            </Link>
          }
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={say("Enter your password")}
          shown={showPw}
          onToggle={() => setShowPw((v) => !v)}
        />

        <label className="au-check">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => {
              setRemember(e.target.checked);
              if (!e.target.checked) clearRememberedLogin();
            }}
          />
          {say("Keep me signed in on this device")}
        </label>

        <button type="submit" disabled={loading} className="fp-btn">
          {loading ? t("cms.login.submitting") : t("cms.login.submit")}
          {!loading && <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />}
        </button>

        {hasSaved && (
          <button type="button" onClick={clearSaved} className="au-link justify-self-center">
            {say("Not you? Use another email")}
          </button>
        )}
        <Link to="/support" className="au-help justify-self-center">
          {say("Can't sign in? Message us")}
        </Link>
      </form>
    </AuthShell>
  );
}
