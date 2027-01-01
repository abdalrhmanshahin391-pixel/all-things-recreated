import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

/**
 * The inbox of every signed-in person. What the admin sends is kept in site_content, one row for each
 * message (everyone may read them, only an admin may write them). Which ones a person has opened is
 * kept with their account, and on the device so it shows at once.
 */
export type InboxMessage = {
  id: string;
  /** The small label over the title: "Welcome", "News". */
  tag: string;
  title: string;
  text: string;
  /** The button at the end, when there is one. */
  button: { label: string; href: string } | null;
  at: string;
  /** What the water girl does in its picture. */
  pose: InboxPose;
};
export type InboxDraft = Pick<InboxMessage, "tag" | "title" | "text" | "button" | "pose">;

/** The pictures of the water girl an admin chooses from, and what each is called. */
export const POSES = [
  ["jump", "Celebrating"],
  ["wave", "Waving"],
  ["excited", "Excited"],
  ["announce", "Announcing"],
  ["think", "Thinking"],
  ["ask", "Asking"],
  ["idea", "New idea"],
  ["read", "Reading"],
  ["sleep", "Sleeping"],
  ["love", "Thank you"],
  ["alert", "Important"],
  ["sad", "Sorry"],
] as const;
export type InboxPose = (typeof POSES)[number][0];

const GROUP = "inbox";
const KEY = "inbox.";
const MOST = 50;
export const inboxKey = ["inbox-messages"] as const;
const readKey = (userId: string | undefined) => ["inbox-read", userId] as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = () => (supabase.from as any)("site_content");

/** Two letters to begin with, from the day the person joined. */
export const welcome = (joined: string): InboxMessage[] => [
  {
    id: "welcome",
    tag: "Welcome",
    title: "Welcome to AquaQBank",
    text: "You now have one place for your medical questions, year by year, and I'm here to study with you.\n\nEvery question comes with an explanation, so a wrong answer teaches you as much as a right one.\n\nA few questions every day go a long way. Shall we start?",
    button: { label: "Choose a course", href: "/courses" },
    at: joined,
    pose: "wave",
  },
  {
    id: "minute",
    tag: "Welcome",
    title: "AquaQBank in a minute",
    text: "Here's how it works. Open a course and tick the topics you want.\n\nNew session asks you the questions one by one and keeps your place, so you can pause and come back. Study mode shows each question with its answer already there.\n\nYour dashboard keeps your progress and the questions you got wrong. Save any explanation you like to My notes.",
    button: { label: "Open my dashboard", href: "/dashboard" },
    at: joined,
    pose: "think",
  },
];

type Row = { key: string; value_en: string; created_at: string };

export function fromRow(r: Row): InboxMessage | null {
  try {
    const x = JSON.parse(r.value_en) as Partial<InboxDraft>;
    if (!x.title) return null;
    const href = x.button ? cleanLink(x.button.href) : null;
    return {
      id: r.key.slice(KEY.length),
      tag: x.tag ?? "",
      title: x.title,
      text: x.text ?? "",
      button: x.button?.label && href ? { label: x.button.label, href } : null,
      at: r.created_at,
      // Messages from before there was a choice show her celebrating.
      pose: POSES.find(([name]) => name === x.pose)?.[0] ?? "jump",
    };
  } catch {
    return null;
  }
}

/** A page of the site ("/courses") or a full web address; null for anything else. */
export function cleanLink(raw: string): string | null {
  const s = raw.trim();
  if (/^\/(?![/\\])/.test(s)) return s;
  if (!/^https?:\/\//i.test(s) && !/^[a-z0-9-]+(\.[a-z0-9-]+)+([/?#].*)?$/i.test(s)) return null;
  try {
    return new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`).href;
  } catch {
    return null;
  }
}

async function fetchMessages(): Promise<InboxMessage[]> {
  const { data, error } = await table()
    .select("key,value_en,created_at")
    .eq("group_key", GROUP)
    .order("created_at", { ascending: false })
    .limit(MOST);
  if (error) throw error;
  return ((data ?? []) as Row[]).map(fromRow).filter((m) => m !== null);
}

/** What the admin has sent, newest first. */
export const useSentMessages = (enabled: boolean) =>
  useQuery({
    queryKey: inboxKey,
    enabled,
    staleTime: 2 * 60_000,
    refetchOnWindowFocus: true,
    queryFn: fetchMessages,
  });

const shelf = (userId: string) => `aqua-inbox:${userId}`;
function onDevice(userId: string): string[] {
  try {
    const x: unknown = JSON.parse(window.localStorage.getItem(shelf(userId)) ?? "[]");
    return Array.isArray(x) ? x.filter((i) => typeof i === "string") : [];
  } catch {
    return [];
  }
}
function keepOnDevice(userId: string, ids: string[]) {
  try {
    window.localStorage.setItem(shelf(userId), JSON.stringify(ids));
  } catch {
    // The account still remembers them.
  }
}
/** The opened ones, as the account has them now. */
async function inAccount(userId: string): Promise<string[]> {
  const { data } = await supabase.auth.getUser();
  const x: unknown = data.user?.id === userId ? data.user.user_metadata?.inbox_read : null;
  return Array.isArray(x) ? x.filter((i) => typeof i === "string") : [];
}

export function useInbox() {
  const { user } = useAuth();
  const client = useQueryClient();
  const userId = user?.id;
  const joined = user?.created_at ?? "";
  const sent = useSentMessages(!!userId);
  const read = useQuery({
    queryKey: readKey(userId),
    enabled: !!userId,
    staleTime: 5 * 60_000,
    queryFn: async () => [...new Set([...onDevice(userId!), ...(await inAccount(userId!))])],
  });

  const messages = useMemo(() => [...(sent.data ?? []), ...welcome(joined)], [sent.data, joined]);
  const seen = read.data;
  const unread = useMemo(() => {
    // Nothing is called new before it is known what was opened.
    if (!seen || sent.isPending) return new Set<string>();
    const had = new Set(seen);
    // What was sent before the person joined is there to read, but it is not news to them.
    return new Set(messages.filter((m) => !had.has(m.id) && m.at >= joined).map((m) => m.id));
  }, [messages, seen, sent.isPending, joined]);

  const open = async (id: string) => {
    if (!userId || !unread.has(id)) return;
    const there = new Set(messages.map((m) => m.id));
    // Messages that were deleted are forgotten, so the list stays short.
    const tidy = (ids: string[]) => [...new Set([...ids, id])].filter((x) => there.has(x));
    const next = tidy(seen ?? []);
    client.setQueryData(readKey(userId), next);
    keepOnDevice(userId, next);
    try {
      const all = tidy([...next, ...(await inAccount(userId))]);
      await supabase.auth.updateUser({ data: { inbox_read: all } });
    } catch (e) {
      console.warn("[inbox] opened on this device only", e);
    }
  };
  return { messages, unread, open, signedIn: !!userId };
}

/* ---- For the admin ------------------------------------------------------------------------------- */

const body = (d: InboxDraft) => ({
  group_key: GROUP,
  group_label: "Inbox",
  label: d.title,
  kind: "json",
  value_en: JSON.stringify(d),
});

/** Sends a message to everyone, or changes one that was sent. Throws when nothing was saved. */
export async function saveMessage(draft: InboxDraft, id?: string): Promise<void> {
  const call = id
    ? table()
        .update(body(draft))
        .eq("key", KEY + id)
    : table().insert({ key: KEY + crypto.randomUUID().slice(0, 8), ...body(draft) });
  const { data, error } = await call.select("key");
  if (error) throw error;
  if (!data?.length) throw new Error("Nothing was saved. Sign in again and try.");
}

export async function deleteMessage(id: string): Promise<void> {
  const { data, error } = await table()
    .delete()
    .eq("key", KEY + id)
    .select("key");
  if (error) throw error;
  if (!data?.length) throw new Error("Nothing was deleted. Sign in again and try.");
}
