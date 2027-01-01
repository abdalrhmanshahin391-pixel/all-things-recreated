import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { InboxGirl, Letter } from "@/components/inbox/Inbox";
import { useAuth } from "@/hooks/useAuth";
import { guardRedirect } from "@/lib/guard-redirect";
import {
  cleanLink,
  deleteMessage,
  inboxKey,
  POSES,
  saveMessage,
  useSentMessages,
  type InboxDraft,
  type InboxMessage,
  type InboxPose,
} from "@/lib/inbox";

export const Route = createFileRoute("/admin/inbox")({
  head: () => ({
    meta: [{ title: "Inbox messages — Administration" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminInbox,
});

const EMPTY = {
  tag: "News",
  title: "",
  text: "",
  withButton: false,
  label: "",
  href: "",
  pose: "jump" as InboxPose,
};
const field =
  "mt-1.5 block w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-base text-foreground";
const quiet = "min-h-11 rounded-xl border border-border px-4 text-sm font-semibold hover:bg-muted";

function AdminInbox() {
  const { isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const client = useQueryClient();
  const sent = useSentMessages(isAdmin);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  /** What waits for a yes: sending the draft, or the id of a message to delete. */
  const [asking, setAsking] = useState<"send" | { remove: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !isAdmin) guardRedirect(navigate);
  }, [loading, isAdmin, navigate]);
  if (loading || !isAdmin) return <div className="min-h-screen" />;

  const set = (part: Partial<typeof EMPTY>) => {
    setForm((f) => ({ ...f, ...part }));
    setAsking(null);
    setProblem(null);
  };
  const href = cleanLink(form.href);
  const draft: InboxDraft = {
    tag: form.tag.trim(),
    title: form.title.trim(),
    text: form.text.trim(),
    button:
      form.withButton && form.label.trim() && href ? { label: form.label.trim(), href } : null,
    pose: form.pose,
  };
  const preview: InboxMessage = {
    ...draft,
    title: draft.title || "Your title",
    text: draft.text || "Your text appears here.",
    button: form.withButton ? { label: form.label.trim() || "Button", href: href ?? "/" } : null,
    id: "preview",
    at: new Date().toISOString(),
  };

  const clear = () => {
    setForm(EMPTY);
    setEditing(null);
    setAsking(null);
    setProblem(null);
  };
  const run = async (work: () => Promise<void>, done: string) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
      toast.success(done);
      return true;
    } catch (e) {
      const why = e instanceof Error ? e.message : (e as { message?: string })?.message;
      setProblem(why || "It did not work. Try again.");
      return false;
    } finally {
      setBusy(false);
      setAsking(null);
      void client.invalidateQueries({ queryKey: inboxKey });
    }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.title || !draft.text) return setProblem("Write a title and a text first.");
    if (form.withButton && !form.label.trim()) return setProblem("Write the words on the button.");
    if (form.withButton && !href) {
      return setProblem("The button needs a link: a page like /courses, or a full web address.");
    }
    if (!editing) {
      setProblem(null);
      return setAsking("send");
    }
    if (await run(() => saveMessage(draft, editing), "The message was changed.")) clear();
  };
  const edit = (m: InboxMessage) => {
    setForm({
      tag: m.tag,
      title: m.title,
      text: m.text,
      withButton: !!m.button,
      label: m.button?.label ?? "",
      href: m.button?.href ?? "",
      pose: m.pose,
    });
    setEditing(m.id);
    setAsking(null);
    setProblem(null);
    window.scrollTo({ top: 0 });
  };

  return (
    <main className="mx-auto max-w-5xl px-5 pb-20 pt-14 text-foreground">
      <h1 className="text-4xl font-semibold">Inbox messages</h1>
      <p className="mt-2 text-muted-foreground">
        Write to everyone who has an account. It waits in their inbox on the website, in red until
        they open it.
      </p>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_440px]">
        <form
          onSubmit={submit}
          noValidate
          className="grid gap-5 rounded-2xl border border-border bg-card p-6"
        >
          <h2 className="text-xl font-semibold">{editing ? "Change a message" : "New message"}</h2>
          <label className="text-sm font-semibold">
            Label
            <input
              className={field}
              value={form.tag}
              maxLength={30}
              placeholder="News, Welcome, Exams"
              onChange={(e) => set({ tag: e.target.value })}
            />
          </label>
          <fieldset className="min-w-0">
            <legend className="text-sm font-semibold">Picture</legend>
            <div className="ib-poses">
              {POSES.map(([pose, name]) => (
                <label key={pose}>
                  <input
                    type="radio"
                    name="pose"
                    checked={form.pose === pose}
                    onChange={() => set({ pose })}
                  />
                  <InboxGirl pose={pose} height={74} />
                  {name}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="text-sm font-semibold">
            Title
            <input
              className={field}
              dir="auto"
              value={form.title}
              maxLength={120}
              onChange={(e) => set({ title: e.target.value })}
            />
          </label>
          <label className="text-sm font-semibold">
            Text
            <textarea
              className={field}
              dir="auto"
              value={form.text}
              maxLength={4000}
              rows={8}
              onChange={(e) => set({ text: e.target.value })}
            />
            <span className="mt-1.5 block font-normal text-muted-foreground">
              Leave an empty line to start a new paragraph.
            </span>
          </label>
          <label className="flex min-h-11 items-center gap-3 text-base">
            <input
              type="checkbox"
              className="size-5"
              checked={form.withButton}
              onChange={(e) => set({ withButton: e.target.checked })}
            />
            Add a button at the end
          </label>
          {form.withButton && (
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="text-sm font-semibold">
                Words on the button
                <input
                  className={field}
                  dir="auto"
                  value={form.label}
                  maxLength={40}
                  placeholder="Start learning"
                  onChange={(e) => set({ label: e.target.value })}
                />
              </label>
              <label className="text-sm font-semibold">
                Where it goes
                <input
                  className={field}
                  value={form.href}
                  placeholder="/courses or https://…"
                  onChange={(e) => set({ href: e.target.value })}
                />
              </label>
            </div>
          )}
          {problem && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              {problem}
            </p>
          )}
          {asking === "send" && (
            <p role="status" className="text-base">
              Everyone with an account will get this message. Send it now?
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            {asking === "send" ? (
              <button
                type="button"
                disabled={busy}
                className="min-h-11 rounded-xl bg-primary px-5 font-semibold text-primary-foreground disabled:opacity-60"
                onClick={async () => {
                  if (await run(() => saveMessage(draft), "Sent to every inbox.")) clear();
                }}
              >
                {busy ? "Sending…" : "Yes, send it"}
              </button>
            ) : (
              <button
                type="submit"
                disabled={busy}
                className="min-h-11 rounded-xl bg-primary px-5 font-semibold text-primary-foreground disabled:opacity-60"
              >
                {editing ? (busy ? "Saving…" : "Save changes") : "Send to everyone"}
              </button>
            )}
            {(editing || asking === "send") && (
              <button
                type="button"
                className={quiet}
                disabled={busy}
                onClick={() => (editing ? clear() : setAsking(null))}
              >
                {editing ? "Cancel" : "Not yet"}
              </button>
            )}
          </div>
        </form>

        <section aria-label="Preview">
          <h2 className="mb-3 text-xl font-semibold">How it will look</h2>
          <div className="ib-paper" dir="ltr">
            <Letter message={preview} />
          </div>
        </section>
      </div>

      <h2 className="mb-3 mt-12 text-2xl font-semibold">Sent</h2>
      {sent.isError ? (
        <p className="text-muted-foreground">The sent messages did not load. Refresh the page.</p>
      ) : !sent.data ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : sent.data.length === 0 ? (
        <p className="text-muted-foreground">
          Nothing sent yet. Everyone already has the two welcome messages.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
          {sent.data.map((m) => {
            const removing = typeof asking === "object" && asking?.remove === m.id;
            return (
              <li key={m.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="truncate font-semibold" dir="auto">
                    {m.title}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {removing
                      ? "Delete it from every inbox? It can't be brought back."
                      : `${m.tag ? `${m.tag} · ` : ""}${new Date(m.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`}
                  </p>
                </div>
                {removing ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      className="min-h-11 rounded-xl bg-destructive px-4 text-sm font-semibold text-destructive-foreground disabled:opacity-60"
                      onClick={async () => {
                        const ok = await run(() => deleteMessage(m.id), "The message was deleted.");
                        if (ok && editing === m.id) clear();
                      }}
                    >
                      {busy ? "Deleting…" : "Yes, delete"}
                    </button>
                    <button type="button" className={quiet} onClick={() => setAsking(null)}>
                      Keep it
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className={quiet} onClick={() => edit(m)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className={quiet}
                      onClick={() => setAsking({ remove: m.id })}
                    >
                      Delete
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
