import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { MailNote } from "@/components/auth/MailNote";
import { AuthShell, ErrorBox, Field } from "@/components/AuthShell";
import { useSay } from "@/components/auth/copy";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Reset your password — AquaQBank academy" },
      {
        name: "description",
        content: "Send yourself a password reset link for your AquaQBank academy account.",
      },
      { property: "og:title", content: "Reset your password — AquaQBank academy" },
      { property: "og:description", content: "Get a reset link by email and set a new password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const say = useSay();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    setLoading(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    setSent(true);
  }

  return (
    <AuthShell
      screen="forgot"
      title={say("Reset your password")}
      subtitle={say(
        "Write the email you signed up with. We send you a link to set a new password.",
      )}
      footer={
        <>
          {say("Remembered it?")}{" "}
          <Link to="/login" className="au-link">
            {say("Back to sign in")}
          </Link>
        </>
      }
    >
      {sent && (
        <MailNote
          title={say("Check your email")}
          before={say("We sent a link to set a new password to")}
          email={email.trim()}
          onClose={() => setSent(false)}
          action={
            <Link to="/login" className="fp-btn">
              {say("Back to sign in")}
            </Link>
          }
        >
          {say("It arrives in a few minutes if this email has an account.")}
        </MailNote>
      )}
      <form onSubmit={handleSubmit} className="au-form">
        {error && <ErrorBox message={error} />}
        <Field
          label={say("Email")}
          type="email"
          dir="ltr"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        <button type="submit" disabled={loading} className="fp-btn">
          {say(loading ? "Sending…" : "Send reset link")}
          {!loading && <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />}
        </button>
      </form>
    </AuthShell>
  );
}
