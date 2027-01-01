import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Mail, MailOpen } from "lucide-react";
import { AquaGirl } from "@/components/aqua-girl/AquaGirl";
import { useInbox, type InboxMessage, type InboxPose } from "@/lib/inbox";
import "@/components/inbox/inbox.css";

/** Three pictures are a second of the water girl's own round; the others are in poses.ts. */
const STILL = { wave: 1.35, think: 5.4, jump: 8.2 };
const GAP = 12;
const WIDTH = 440;

/** The water girl in the picture of a message. */
export function InboxGirl({ pose, height }: { pose: InboxPose; height: number }) {
  return pose === "wave" || pose === "think" || pose === "jump" ? (
    <AquaGirl height={height} still={STILL[pose]} />
  ) : (
    <AquaGirl height={height} pose={pose} />
  );
}

/** The envelope in the bar, red while something is unopened, and the inbox under it. */
export function InboxButton({ className = "" }: { className?: string }) {
  const { messages, unread, open: markRead, signedIn } = useInbox();
  const [shown, setShown] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => {
    setShown(false);
    button.current?.focus();
  };
  if (!signedIn) return null;
  const n = unread.size;
  return (
    <>
      <button
        ref={button}
        type="button"
        className={`ib-btn ${className}`}
        aria-haspopup="dialog"
        aria-expanded={shown}
        aria-label={n ? `Inbox, ${n} new` : "Inbox"}
        title="Inbox"
        onClick={() => setShown((v) => !v)}
      >
        {n ? <Mail size={20} aria-hidden="true" /> : <MailOpen size={20} aria-hidden="true" />}
        {n > 0 && <b aria-hidden="true">{n > 9 ? "9+" : n}</b>}
      </button>
      {shown &&
        createPortal(
          <Panel
            under={button}
            messages={messages}
            unread={unread}
            onRead={(id) => void markRead(id)}
            onClose={close}
          />,
          document.body,
        )}
    </>
  );
}

function Panel({
  under,
  messages,
  unread,
  onRead,
  onClose,
}: {
  under: React.RefObject<HTMLButtonElement | null>;
  messages: InboxMessage[];
  unread: Set<string>;
  onRead: (id: string) => void;
  onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<CSSProperties>({ visibility: "hidden" });
  const [only, setOnly] = useState(false);
  const [at, setAt] = useState<string | null>(null);
  const message = messages.find((m) => m.id === at);
  const list = only ? messages.filter((m) => unread.has(m.id)) : messages;

  // Under the envelope, its right edge with the envelope's where there is room.
  useLayoutEffect(() => {
    const put = () => {
      const r = under.current?.getBoundingClientRect();
      if (!r || !r.width) return onClose();
      const wide = document.documentElement.clientWidth;
      const width = Math.min(WIDTH, wide - 2 * GAP);
      const left = Math.min(Math.max(GAP, r.right - width), wide - width - GAP);
      const top = Math.max(GAP, r.bottom + 10);
      setPlace({ left, top, width, maxHeight: `calc(100dvh - ${top + GAP}px)` });
    };
    put();
    window.addEventListener("resize", put);
    return () => window.removeEventListener("resize", put);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shut = useRef(onClose);
  shut.current = onClose;
  useEffect(() => {
    const away = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!box.current?.contains(t) && !under.current?.contains(t)) shut.current();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") shut.current();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [under]);

  // The keyboard follows: into the box, and to the top of what was just opened.
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    box.current?.scrollTo(0, 0);
  }, [at]);

  return (
    <div
      ref={box}
      className="ib"
      role="dialog"
      aria-label="Inbox"
      tabIndex={-1}
      style={place}
      dir="ltr"
    >
      {message ? (
        <>
          <button type="button" className="ib-back" onClick={() => setAt(null)}>
            <ArrowLeft size={18} aria-hidden="true" />
            All messages
          </button>
          <Letter message={message} onGo={onClose} />
        </>
      ) : (
        <>
          <div className="ib-head">
            <h2>Inbox</h2>
            <span data-new={unread.size ? "" : undefined}>
              {unread.size ? `${unread.size} new` : "All read"}
            </span>
          </div>
          <div className="ib-tabs">
            <button type="button" aria-pressed={!only} onClick={() => setOnly(false)}>
              All
            </button>
            <button type="button" aria-pressed={only} onClick={() => setOnly(true)}>
              New
            </button>
          </div>
          {list.length === 0 ? (
            <p className="ib-none">Nothing new. You have read everything.</p>
          ) : (
            <ul className="ib-list">
              {list.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    data-new={unread.has(m.id) ? "" : undefined}
                    onClick={() => {
                      setAt(m.id);
                      onRead(m.id);
                    }}
                  >
                    <span className="ib-face">
                      <InboxGirl height={44} pose={m.pose} />
                    </span>
                    <span className="ib-line">
                      <Facts message={m} />
                      <strong dir="auto">
                        {m.title}
                        {unread.has(m.id) && <span className="sr-only"> (new)</span>}
                      </strong>
                      <span className="ib-start" dir="auto">
                        {m.text.replace(/\s+/g, " ")}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function Facts({ message: m }: { message: InboxMessage }) {
  const day = m.at ? new Date(m.at) : null;
  return (
    <span className="ib-facts">
      {m.tag && <em dir="auto">{m.tag}</em>}
      {day && !Number.isNaN(day.getTime()) && (
        <time dateTime={m.at}>
          {day.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
        </time>
      )}
    </span>
  );
}

/** One message, opened. The admin's preview shows the same. */
export function Letter({ message: m, onGo }: { message: InboxMessage; onGo?: () => void }) {
  const router = useRouter();
  const inside = m.button?.href.startsWith("/");
  return (
    <article className="ib-letter">
      <div className="ib-picture">
        <InboxGirl height={150} pose={m.pose} />
      </div>
      <Facts message={m} />
      <h3 dir="auto">{m.title}</h3>
      {m.text
        .split(/\n\s*\n/)
        .filter((p) => p.trim())
        .map((p, i) => (
          <p key={i} dir="auto">
            {p.trim()}
          </p>
        ))}
      {m.button && (
        <a
          className="ib-go"
          href={m.button.href}
          {...(inside ? {} : { target: "_blank", rel: "noopener noreferrer" })}
          onClick={(e) => {
            if (!inside || e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            onGo?.();
            router.history.push(m.button!.href);
          }}
        >
          <bdi>{m.button.label}</bdi>
          <ArrowRight size={19} aria-hidden="true" />
        </a>
      )}
    </article>
  );
}
