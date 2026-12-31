import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { refreshAuthProfile } from "@/lib/auth-store";
import { AuthShell, ErrorBox, Field } from "@/components/AuthShell";
import { useSay } from "@/components/auth/copy";

export const Route = createFileRoute("/welcome")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Finish your profile — AquaQBank academy" },
      {
        name: "description",
        content:
          "Add your name, username and phone number to finish setting up your AquaQBank academy account.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { next?: string } => ({
    next:
      typeof s.next === "string" && s.next.startsWith("/") && !s.next.startsWith("//")
        ? s.next
        : "",
  }),
  component: WelcomePage,
});

const schema = z.object({
  full_name: z.string().trim().min(2, "Please enter your full name.").max(100),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters.")
    .max(30, "Username must be less than 30 characters.")
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores."),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{6,20}$/, "Please enter a valid phone number."),
});

function WelcomePage() {
  const say = useSay();
  const navigate = useNavigate();
  const { next } = Route.useSearch();
  const [form, setForm] = useState({ full_name: "", username: "", phone: "" });
  const [email, setEmail] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      if (!user) {
        window.location.replace("/login");
        return;
      }
      const { data: prof } = await supabase
        .from("profiles")
        .select("full_name, username, phone")
        .eq("id", user.id)
        .maybeSingle();
      if (cancelled) return;
      setEmail(user.email ?? "");
      setForm({
        full_name: "",
        username: "",
        phone: prof?.phone ?? "",
      });
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check your information.");
      return;
    }
    const data = parsed.data;

    setSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) {
        window.location.replace("/login");
        return;
      }

      const { data: taken, error: rpcErr } = await (supabase.rpc as any)("identity_taken", {
        _username: data.username,
        _phone: data.phone,
      });
      if (rpcErr) {
        setError(rpcErr.message);
        setSaving(false);
        return;
      }
      if (taken?.username) {
        setError("This username is already taken — try another one.");
        setSaving(false);
        return;
      }
      if (taken?.phone) {
        setError("This phone number is already registered.");
        setSaving(false);
        return;
      }

      const { error: updErr } = await supabase
        .from("profiles")
        .update({
          full_name: data.full_name,
          username: data.username,
          phone: data.phone,
        })
        .eq("id", uid);

      if (updErr) {
        setError(
          /duplicate|unique/i.test(updErr.message)
            ? "That username or phone number is already in use."
            : updErr.message,
        );
        setSaving(false);
        return;
      }

      await refreshAuthProfile();
      try {
        sessionStorage.removeItem("aqua-auth-next");
      } catch {
        /* ignore */
      }
      if (next) {
        void navigate({ to: next as string, replace: true });
        return;
      }
      void navigate({ to: "/", replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setSaving(false);
    }
  }

  return (
    <AuthShell
      screen="welcome"
      state={saving ? "busy" : error && "error"}
      title={say("Finish your profile")}
      subtitle={email ? `${say("Signed in as")} ${email}` : " "}
      footer={
        <button
          type="button"
          onClick={async () => {
            await supabase.auth.signOut();
            window.location.replace("/login");
          }}
          className="au-link"
        >
          {say("Sign out")}
        </button>
      }
    >
      {!ready ? (
        <div className="au-form animate-pulse">
          <div className="au-wait" />
          <div className="au-wait" />
          <div className="au-wait" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="au-form">
          {error && <ErrorBox message={error} />}
          <Field
            label={say("Full name")}
            type="text"
            autoComplete="name"
            value={form.full_name}
            onChange={(e) => update("full_name", e.target.value)}
            placeholder={say("Your full name")}
          />
          <Field
            label={say("Username")}
            type="text"
            autoComplete="username"
            value={form.username}
            onChange={(e) => update("username", e.target.value)}
            placeholder={say("Choose a username")}
          />
          <Field
            label={say("Phone number")}
            type="tel"
            dir="ltr"
            autoComplete="tel"
            value={form.phone}
            onChange={(e) => update("phone", e.target.value)}
            placeholder="07XXXXXXXX"
          />
          <button type="submit" disabled={saving} className="fp-btn">
            {say(saving ? "Saving…" : "Continue")}
            {!saving && <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
