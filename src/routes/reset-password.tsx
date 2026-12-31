import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AuthShell, ErrorBox, PasswordField } from "@/components/AuthShell";
import { useSay } from "@/components/auth/copy";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Set a new password — AquaQBank academy" },
      {
        name: "description",
        content: "Choose a new password for your AquaQBank academy account.",
      },
      { property: "og:title", content: "Set a new password — AquaQBank academy" },
      { property: "og:description", content: "Finish resetting your AquaQBank password." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const say = useSay();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  // The recovery link puts a session in place (hash or code exchange).
  useEffect(() => {
    let mounted = true;
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted && session) setReady(true);
    });
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (mounted && data.session) setReady(true);
    })();
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (err) {
      setError(err.message);
      return;
    }
    setDone(true);
    await supabase.auth.signOut();
    setTimeout(() => navigate({ to: "/login" }), 1800);
  }

  return (
    <AuthShell
      screen="reset"
      state={done ? "done" : loading ? "busy" : error && "error"}
      title={say(done ? "Password updated" : "Set a new password")}
      subtitle={say(
        done ? "Taking you to the sign-in page…" : "You will use it the next time you sign in.",
      )}
      footer={
        <>
          {!done && `${say("Changed your mind?")} `}
          <Link to="/login" className="au-link">
            {say("Back to sign in")}
          </Link>
        </>
      }
    >
      {!done && (
        <form onSubmit={handleSubmit} className="au-form">
          {error && <ErrorBox message={error} />}
          {!ready && (
            <p className="au-text">
              {say(
                "Open this page from the reset link in your email. If you got here another way, ask for a new link.",
              )}{" "}
              <Link to="/forgot-password" className="au-link">
                {say("Ask for a new link")}
              </Link>
            </p>
          )}
          <PasswordField
            label={say("New password")}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={say("At least 6 characters")}
            shown={showPw}
            onToggle={() => setShowPw((v) => !v)}
          />
          <PasswordField
            label={say("Confirm new password")}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder={say("Re-enter your password")}
            shown={showPw}
          />
          <button type="submit" disabled={loading || !ready} className="fp-btn">
            {say(loading ? "Saving…" : "Save new password")}
            {!loading && <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
