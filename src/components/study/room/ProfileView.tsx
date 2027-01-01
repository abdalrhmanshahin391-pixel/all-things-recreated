import { useState, type FormEvent, type ReactNode } from "react";
import { Eye, EyeOff, UserRound } from "lucide-react";
import { PROFILE as c } from "@/components/study/room/menu-copy";
import "@/components/study/room/profile.css";

export type Details = { fullName: string; username: string; phone: string };
export type Role = keyof typeof c.role;
/** What came of a press: said in words beside the button that was pressed. */
export type Said = { ok: boolean; words: string };

/**
 * The profile, beside the thing it fills in: the badge a student wears on the ward. It hangs from
 * the top of the page, and the name on it follows the form as it is typed.
 */
export function ProfileView({
  email,
  first,
  role,
  roleText,
  since,
  notifications,
  onSave,
  onPassword,
  onReset,
  onBilling,
}: {
  email: string;
  first: Details;
  role: Role;
  /** What the role gives, for the roles that give something. */
  roleText?: string;
  /** When the account was made. */
  since?: string;
  notifications: ReactNode;
  onSave: (details: Details) => Promise<Said>;
  onPassword: (current: string, next: string) => Promise<Said>;
  onReset: () => Promise<Said>;
  /** Null when billing opened. */
  onBilling: () => Promise<Said | null>;
}) {
  const [details, setDetails] = useState(first);
  return (
    <div className="pf">
      <Badge details={details} role={role} roleText={roleText} since={since} />
      <div className="pf-main">
        <h1>{c.title}</h1>
        <p className="pf-lead">{c.text}</p>
        <DetailsForm details={details} email={email} onChange={setDetails} onSave={onSave} />
        <section className="pf-part" id="notifications" aria-labelledby="pf-notifications">
          <h2 id="pf-notifications">{c.notifications}</h2>
          {notifications}
        </section>
        <PasswordForm onPassword={onPassword} onReset={onReset} />
        <Billing onBilling={onBilling} />
      </div>
    </div>
  );
}

function Badge({
  details,
  role,
  roleText,
  since,
}: {
  details: Details;
  role: Role;
  roleText?: string;
  since?: string;
}) {
  const name = details.fullName.trim() || details.username.trim();
  return (
    <div className="pf-hang">
      <span className="pf-strap" aria-hidden="true">
        <i>AquaQBank</i>
      </span>
      <Clip />
      <div className="pf-badge" data-role={role}>
        <span className="pf-slot" aria-hidden="true" />
        <span className="pf-photo" aria-hidden="true">
          {initials(name) || <UserRound strokeWidth={1.6} />}
        </span>
        <div>
          <p className="pf-name" data-empty={name ? undefined : ""}>
            <bdi>{name || c.noName}</bdi>
          </p>
          {details.username && <p className="pf-user">@{details.username}</p>}
        </div>
        {since && (
          <p className="pf-since">
            {c.since} <b>{month(since)}</b>
          </p>
        )}
        <p className="pf-role">
          <b>{c.role[role]}</b>
          {roleText && <span>{roleText}</span>}
        </p>
      </div>
    </div>
  );
}

/** The first letters of the first and the last name. The space keeps two Arabic letters apart. */
function initials(name: string) {
  const words = name.split(/\s+/).filter(Boolean);
  const [first, last] = [words[0], words.length > 1 ? words[words.length - 1] : undefined];
  return [first, last]
    .map((w) => (w ? [...w][0]!.toUpperCase() : ""))
    .filter(Boolean)
    .join(/[\u0600-\u06FF]/.test(name) ? "\u2009" : "");
}

/** The metal clip between the strap and the badge, drawn in one line. */
function Clip() {
  return (
    <svg className="pf-clip" viewBox="0 0 40 46" fill="none" aria-hidden="true">
      <path d="M9 1.5H31V11C31 14 29 16 26 16H14C11 16 9 14 9 11Z" fill="#fff" />
      <path d="M20 16V22" />
      <path
        d="M14 22H26C28 22 29 23.5 28.6 25.4L25.4 41C25 43.2 23.6 44.5 21.5 44.5H18.5C16.4 44.5 15 43.2 14.6 41L11.4 25.4C11 23.5 12 22 14 22Z"
        fill="#fff"
      />
      <path d="M20 28V36" />
    </svg>
  );
}

const month = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

function Say({ said }: { said: Said | null }) {
  if (!said) return null;
  return (
    <p className="sr-say" role={said.ok ? "status" : "alert"} data-bad={said.ok ? undefined : ""}>
      {said.words}
    </p>
  );
}

function DetailsForm({
  details,
  email,
  onChange,
  onSave,
}: {
  details: Details;
  email: string;
  onChange: (d: Details) => void;
  onSave: (d: Details) => Promise<Said>;
}) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  const field = (key: keyof Details) => ({
    value: details[key],
    onChange: (e: { target: { value: string } }) => {
      setSaid(null);
      onChange({ ...details, [key]: e.target.value });
    },
  });
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSaid(await onSave(details));
    setBusy(false);
  }
  return (
    <form className="pf-part" onSubmit={save} aria-labelledby="pf-details">
      <h2 id="pf-details">{c.details}</h2>
      <div className="sr-fields">
        <label className="sr-field">
          <span>{c.fullName}</span>
          <input autoComplete="name" dir="auto" {...field("fullName")} />
        </label>
        <label className="sr-field sr-field-half">
          <span>{c.username}</span>
          <input autoComplete="username" autoCapitalize="none" {...field("username")} />
        </label>
        <label className="sr-field sr-field-half">
          <span>{c.phone}</span>
          <input type="tel" autoComplete="tel" placeholder="07XXXXXXXX" {...field("phone")} />
        </label>
        <label className="sr-field">
          <span>{c.email}</span>
          <input value={email} disabled />
          <small>{c.emailHint}</small>
        </label>
        <Say said={said} />
      </div>
      <button type="submit" className="sr-btn" disabled={busy}>
        {busy ? c.saving : c.save}
      </button>
    </form>
  );
}

function strength(p: string): { words: string; of4: number } | null {
  if (!p) return null;
  if (p.length < 6) return { words: c.strength.short, of4: 1 };
  if (p.length < 10) return { words: c.strength.okay, of4: 2 };
  if (/[^a-zA-Z0-9]/.test(p) && /\d/.test(p)) return { words: c.strength.strong, of4: 4 };
  return { words: c.strength.good, of4: 3 };
}

function PasswordForm({
  onPassword,
  onReset,
}: {
  onPassword: (current: string, next: string) => Promise<Said>;
  onReset: () => Promise<Said>;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState<"change" | "reset" | null>(null);
  const [said, setSaid] = useState<Said | null>(null);
  const how = strength(next);

  async function change(e: FormEvent) {
    e.preventDefault();
    if (next.length < 6) return setSaid({ ok: false, words: c.tooShort });
    if (next !== again) return setSaid({ ok: false, words: c.noMatch });
    setBusy("change");
    setSaid(null);
    const answer = await onPassword(current, next);
    setSaid(answer);
    if (answer.ok) {
      setCurrent("");
      setNext("");
      setAgain("");
    }
    setBusy(null);
  }
  async function reset() {
    setBusy("reset");
    setSaid(null);
    setSaid(await onReset());
    setBusy(null);
  }
  return (
    <form className="pf-part" onSubmit={change} aria-labelledby="pf-password">
      <h2 id="pf-password">{c.password}</h2>
      <div className="sr-fields">
        <Password
          label={c.current}
          value={current}
          onChange={setCurrent}
          autoComplete="current-password"
        />
        <Password
          label={c.next}
          value={next}
          onChange={setNext}
          autoComplete="new-password"
          half
          below={
            how ? (
              <small className="pf-strength" data-of4={how.of4}>
                <i />
                <i />
                <i />
                <i />
                {how.words}
              </small>
            ) : (
              <small>{c.nextHint}</small>
            )
          }
        />
        <Password
          label={c.confirm}
          value={again}
          onChange={setAgain}
          autoComplete="new-password"
          half
        />
        <Say said={said} />
      </div>
      <div className="pf-go">
        <button type="submit" className="sr-btn sr-btn-ink" disabled={!!busy || !current || !next}>
          {busy === "change" ? c.changing : c.change}
        </button>
        <button type="button" className="sr-link" onClick={reset} disabled={!!busy}>
          {busy === "reset" ? c.resetting : c.reset}
        </button>
      </div>
    </form>
  );
}

function Password({
  label,
  value,
  onChange,
  autoComplete,
  half,
  below,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  half?: boolean;
  below?: ReactNode;
}) {
  const [shown, setShown] = useState(false);
  return (
    <div className={half ? "sr-field sr-field-half" : "sr-field"}>
      <label>
        <span className="pf-label">{label}</span>
        <span className="sr-eye">
          <input
            className="sr-input"
            type={shown ? "text" : "password"}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            autoComplete={autoComplete}
          />
          <button
            type="button"
            onClick={() => setShown((v) => !v)}
            aria-label={shown ? "Hide password" : "Show password"}
          >
            {shown ? <EyeOff size={20} /> : <Eye size={20} />}
          </button>
        </span>
      </label>
      {below}
    </div>
  );
}

function Billing({ onBilling }: { onBilling: () => Promise<Said | null> }) {
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<Said | null>(null);
  return (
    <section className="pf-part" aria-labelledby="pf-billing">
      <h2 id="pf-billing">{c.billing}</h2>
      <p className="pf-text">{c.billingText}</p>
      {said && (
        <div style={{ marginTop: 16 }}>
          <Say said={said} />
        </div>
      )}
      <button
        type="button"
        className="sr-btn sr-btn-quiet"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setSaid(await onBilling());
          setBusy(false);
        }}
      >
        {c.billingButton}
      </button>
      <p className="pf-small">{c.billingNote}</p>
    </section>
  );
}
