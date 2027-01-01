import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Instagram,
  Link2,
  Mail,
  MessageCircle,
  Phone,
  type LucideIcon,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { AquaGreeter } from "@/components/auth/AquaGreeter";
import type { Mood } from "@/components/auth/greeter";
import { FrontBar } from "@/components/home/front/FrontBar";
import { useLang } from "@/components/LanguageProvider";
import { useAuth } from "@/hooks/useAuth";
import {
  cooldownLeft,
  draftProblems,
  pick,
  submitSupportRequest,
  useSupportChannels,
  useSupportSettings,
  type DraftField,
  type SupportChannel,
} from "@/lib/support";
import "@/components/home/front/front.css";
import "@/components/auth/auth.css";
import "@/components/support/support.css";

/** The longest message the server keeps, and from where the form says how much is left. */
const LONGEST = 4000;
const COUNT_FROM = 3500;

/** What the team would ask back, by the topics the site started with. Topics added later have none. */
const TELL_US: Record<string, string> = {
  payment: "Which course, the date you paid, and the email on the receipt.",
  access: "Which course, and what you see when you open it.",
  technical: "Your device and browser, the page, and what you pressed before it went wrong.",
};

const ICONS: Record<string, LucideIcon> = {
  telegram: MessageCircle,
  whatsapp: MessageCircle,
  mail: Mail,
  phone: Phone,
  instagram: Instagram,
};

type Sent = { ticket: number | null; topic: string; subject: string; email: string };

/**
 * Support, in the design of the home page and the sign-in screens. The form opens the way a question
 * of the bank does, with lettered answers, and the water girl follows what is written. What the page
 * says, the topics and the ways to reach the team are set in the admin (Support Center).
 */
export function SupportPage() {
  const { lang } = useLang();
  const { user, loading } = useAuth();
  const settings = useSupportSettings();
  const channels = useSupportChannels().filter((c) => c.visible);
  const [mood, setMood] = useState<Mood>("hello");
  const [look, setLook] = useState(0);

  const open = settings.page_enabled;
  const reach = open && settings.channels_enabled && channels.length > 0;

  return (
    <div className="fp sp min-h-screen">
      {user && <SiteHeader />}
      {!user && (loading ? <div className="sp-bar-wait" /> : <FrontBar />)}
      <main className="sp-main fp-wrap" data-alone={open && settings.form_enabled ? undefined : ""}>
        <div className="sp-words">
          <h1>
            {open ? pick(lang, settings.intro_title_en, settings.intro_title_ar) : "Back soon."}
          </h1>
          <p>
            {open
              ? pick(lang, settings.intro_text_en, settings.intro_text_ar)
              : "Support is currently unavailable. Please check back soon."}
          </p>
          <AquaGreeter mood={mood} look={look} />
        </div>

        {open && settings.form_enabled && (
          <MessageCard
            onMood={(next, at) => {
              setMood(next);
              if (at !== undefined) setLook(at);
            }}
          />
        )}

        <div className="sp-reach">
          {reach && (
            <>
              <h2>Or reach us directly</h2>
              <ul>
                {channels.map((c) => (
                  <li key={c.id}>
                    <Channel channel={c} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function Channel({ channel }: { channel: SupportChannel }) {
  const { lang } = useLang();
  const Icon = ICONS[channel.icon] ?? Link2;
  const words = (
    <>
      <Icon size={24} strokeWidth={1.9} aria-hidden="true" />
      <span>
        <b>{pick(lang, channel.label_en, channel.label_ar)}</b>
        <bdi>{channel.value}</bdi>
      </span>
    </>
  );
  if (!channel.href) return <div className="sp-way">{words}</div>;
  // a mail or phone link opens its app, and a new tab for it would stay empty
  const page = /^https?:/i.test(channel.href);
  return (
    <a
      className="sp-way"
      href={channel.href}
      {...(page && { target: "_blank", rel: "noreferrer noopener" })}
    >
      {words}
      <ArrowUpRight size={20} strokeWidth={2.2} aria-hidden="true" />
    </a>
  );
}

function MessageCard({ onMood }: { onMood: (mood: Mood, look?: number) => void }) {
  const { lang } = useLang();
  const { user, profile } = useAuth();
  const settings = useSupportSettings();
  const mail = useSupportChannels().find((c) => c.visible && c.icon === "mail")?.value;
  const topics = settings.categories;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [picked, setPicked] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState("");
  const [sent, setSent] = useState<Sent | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    setName((v) => v || profile?.full_name || profile?.username || "");
    setEmail((v) => v || profile?.email || user?.email || "");
  }, [profile, user]);
  useEffect(() => {
    if (sent) done.current?.focus();
  }, [sent]);

  // With no topics in the admin there is nothing to choose, and the message is filed under "other".
  const topic = topics.find((t) => t.key === picked);
  const draft = {
    name,
    email,
    category: topics.length ? (topic?.key ?? "") : "other",
    subject,
    message,
    userId: user?.id ?? null,
  };
  const problems = tried ? draftProblems(draft) : {};

  async function send(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setTried(true);
    setRefused("");
    const first = Object.keys(draftProblems(draft))[0];
    if (first) {
      onMood("ask");
      form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    const left = cooldownLeft();
    if (left > 0) {
      onMood("ask");
      setRefused(
        `You sent a message a moment ago. You can send another in ${Math.ceil(left / 1000)} seconds.`,
      );
      return;
    }
    setBusy(true);
    onMood("ask");
    try {
      const ticket = await submitSupportRequest(draft);
      setSent({
        ticket,
        topic: topic ? pick(lang, topic.en, topic.ar) : "",
        subject: subject.trim(),
        email: email.trim(),
      });
      setSubject("");
      setMessage("");
      setPicked("");
      setTried(false);
      onMood("yes");
    } catch (err) {
      const why = err instanceof Error ? err.message : "";
      // the server's own sentences are written for the student, anything else is not
      setRefused(
        /^(Please|Too many)/.test(why)
          ? why
          : `Your message did not go through, and it is still here. Check your connection and send it again${mail ? `, or write to ${mail}` : ""}.`,
      );
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <section className="au-card sp-card sp-sent" aria-labelledby="sp-sent">
        <h2 id="sp-sent" ref={done} tabIndex={-1}>
          Message sent
        </h2>
        <p className="sp-note">
          {pick(lang, settings.response_note_en, settings.response_note_ar)}
        </p>
        <dl>
          {sent.ticket !== null && (
            <div className="sp-ticket">
              <dt>Ticket number</dt>
              <dd>#{sent.ticket}</dd>
            </div>
          )}
          {sent.topic && (
            <div>
              <dt>Topic</dt>
              <dd>{sent.topic}</dd>
            </div>
          )}
          <div>
            <dt>Subject</dt>
            <dd>{sent.subject}</dd>
          </div>
          <div>
            <dt>We reply to</dt>
            <dd>{sent.email}</dd>
          </div>
        </dl>
        <button
          type="button"
          className="sp-again"
          onClick={() => {
            setSent(null);
            onMood("wait");
          }}
        >
          Send another message
        </button>
      </section>
    );
  }

  return (
    <section className="au-card sp-card" aria-labelledby="sp-title">
      <h2 id="sp-title">Send us a message</h2>
      <form
        ref={form}
        noValidate
        onSubmit={send}
        onFocus={(e) => follow(e.target)}
        onInput={(e) => follow(e.target)}
        onBlur={(e) => isText(e.target) && onMood("wait")}
      >
        {topics.length > 0 && (
          <fieldset aria-describedby={problems.category ? "sp-no-topic" : undefined}>
            <legend>What is it about?</legend>
            <div className="sp-topics">
              {topics.map((t, i) => (
                <label key={t.key}>
                  <input
                    type="radio"
                    name="category"
                    value={t.key}
                    checked={t.key === picked}
                    onChange={() => {
                      setPicked(t.key);
                      onMood("ask");
                    }}
                  />
                  <i aria-hidden="true">{String.fromCharCode(65 + (i % 26))}</i>
                  {pick(lang, t.en, t.ar)}
                </label>
              ))}
            </div>
            {problems.category && (
              <p id="sp-no-topic" className="sp-problem">
                {problems.category}
              </p>
            )}
          </fieldset>
        )}
        <Line label="Subject" problem={problems.subject}>
          {(field) => (
            <input
              {...field}
              name="subject"
              value={subject}
              maxLength={200}
              autoComplete="off"
              onChange={(e) => setSubject(e.target.value)}
            />
          )}
        </Line>
        <Line label="How can we help?" hint={TELL_US[picked]} problem={problems.message}>
          {(field) => (
            <textarea
              {...field}
              name="message"
              rows={5}
              value={message}
              maxLength={LONGEST}
              onChange={(e) => setMessage(e.target.value)}
            />
          )}
        </Line>
        {message.length >= COUNT_FROM && (
          <p className="sp-count">{LONGEST - message.length} characters left</p>
        )}
        <Line half label="Your name" problem={problems.name}>
          {(field) => (
            <input
              {...field}
              name="name"
              value={name}
              maxLength={120}
              autoComplete="name"
              onChange={(e) => setName(e.target.value)}
            />
          )}
        </Line>
        <Line half label="Email" problem={problems.email}>
          {(field) => (
            <input
              {...field}
              type="email"
              name="email"
              dir="ltr"
              value={email}
              maxLength={200}
              autoComplete="email"
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Line>
        <div className="sp-send">
          {refused && (
            <p role="alert" className="au-error">
              {refused}
            </p>
          )}
          <button type="submit" className="fp-btn" aria-disabled={busy}>
            {busy ? "Sending…" : "Send message"}
            {!busy && <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />}
          </button>
          <p className="sp-note">
            {pick(lang, settings.response_note_en, settings.response_note_ar)}
          </p>
        </div>
      </form>
    </section>
  );

  /** Her eyes go along the line that is being written, and back at its end. */
  function follow(target: EventTarget) {
    if (isText(target)) onMood("read", (target.value.length % 48) / 47);
  }
}

function isText(target: EventTarget): target is HTMLInputElement | HTMLTextAreaElement {
  return (
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLInputElement && target.type !== "radio")
  );
}

type FieldProps = {
  id: string;
  className: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

/** A label, its field, and under the field what is missing from it. */
function Line({
  label,
  hint,
  problem,
  half,
  children,
}: {
  label: string;
  hint?: string;
  problem?: string;
  half?: boolean;
  children: (field: FieldProps) => ReactNode;
}) {
  const id = useId();
  const about = [hint && `${id}-hint`, problem && `${id}-problem`].filter(Boolean).join(" ");
  return (
    <div className={half ? "sp-half" : undefined}>
      <div className="au-label">
        <label htmlFor={id}>{label}</label>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="sp-hint">
          {hint}
        </p>
      )}
      {children({
        id,
        className: "au-input",
        "aria-invalid": problem ? true : undefined,
        "aria-describedby": about || undefined,
      })}
      {problem && (
        <p id={`${id}-problem`} className="sp-problem">
          {problem}
        </p>
      )}
    </div>
  );
}
