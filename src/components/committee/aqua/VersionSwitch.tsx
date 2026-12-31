import { useEffect, useState } from "react";
import { Library, Sparkles, X } from "lucide-react";
import { switchCommitteeVersion, useCommitteeVersion, type CommitteeVersion } from "@/lib/committee-version";

const SEEN_KEY = "aqua-summaries-cloud-seen";

/**
 * The switch between the university resources page and the AQUA version. Looks the same on both.
 * On the university page the AQUA button glows, and a small cloud above it invites students to try the Aqua
 * summaries. The cloud goes away for good once the student has opened the AQUA version (or closed the cloud).
 */
export function VersionSwitch({ className = "", variant = "pill" }: { className?: string; variant?: "pill" | "hero" }) {
  if (variant === "hero") return <VersionCards className={className} />;
  return <VersionPill className={className} />;
}

/**
 * The big version of the switch, for the two front pages (University resources and AQUA summaries): two cards side by
 * side that say what each section holds, in English and Arabic, so students see there are two sections and can tell
 * them apart. The section the student is on is marked; the AQUA card carries a "New" badge until it has been opened.
 */
function VersionCards({ className = "" }: { className?: string }) {
  const { version } = useCommitteeVersion();
  const [fresh, setFresh] = useState(false);

  useEffect(() => {
    try {
      setFresh(localStorage.getItem(SEEN_KEY) !== "1");
    } catch {
      setFresh(false);
    }
  }, []);

  const go = (next: CommitteeVersion, e: React.MouseEvent<HTMLElement>) => {
    if (next === "aqua") {
      setFresh(false);
      try {
        localStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* ignore */
      }
    }
    if (next === version) return;
    const r = e.currentTarget.getBoundingClientRect();
    switchCommitteeVersion(next, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  };

  const cards: {
    id: CommitteeVersion;
    icon: typeof Library;
    title: string;
    titleAr: string;
    text: string;
  }[] = [
    {
      id: "university",
      icon: Library,
      title: "University resources",
      titleAr: "مصادر الجامعة",
      text: "Official books, lectures and files",
    },
    {
      id: "aqua",
      icon: Sparkles,
      title: "AQUA summaries",
      titleAr: "تلاخيص أكوا",
      text: "High-yield summaries by the AQUA team",
    },
  ];

  return (
    <div className={`w-full max-w-2xl ${className}`}>
      <style>{`
        @keyframes aqua-glow { 0%,100% { box-shadow: 0 0 0 0 rgba(217,160,43,.38); }
                                50% { box-shadow: 0 0 0 8px rgba(217,160,43,0); } }
        .aqua-glow { animation: aqua-glow 2.2s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .aqua-glow { animation: none; } }
      `}</style>
      <div className="mb-3 flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
        <span>Choose a section</span>
        <span aria-hidden>·</span>
        <span dir="rtl" lang="ar" className="normal-case tracking-normal">
          اختر القسم
        </span>
      </div>
      <div role="tablist" aria-label="Resources section" className="grid grid-cols-2 gap-2.5 sm:gap-4">
        {cards.map((c) => {
          const active = version === c.id;
          const Icon = c.icon;
          const glow = c.id === "aqua" && !active;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={(e) => go(c.id, e)}
              className={`relative flex flex-col items-center gap-1 rounded-2xl border-2 px-3 py-4 text-center transition-all sm:px-5 sm:py-5 ${
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-[0_18px_40px_-22px_rgba(15,27,61,0.7)]"
                  : glow
                    ? "aqua-glow border-[color:var(--gold)]/70 bg-[color:var(--gold)]/10 text-foreground hover:-translate-y-0.5 hover:bg-[color:var(--gold)]/20"
                    : "border-border bg-card text-foreground hover:-translate-y-0.5 hover:border-primary/50"
              }`}
            >
              {active ? (
                <span className="absolute right-2 top-2 rounded-full bg-primary-foreground px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-primary sm:text-[10px]">
                  You are here
                </span>
              ) : c.id === "aqua" && fresh ? (
                <span className="absolute right-2 top-2 rounded-full bg-[color:var(--gold)] px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-[color:var(--primary)] sm:text-[10px]">
                  New
                </span>
              ) : null}
              <Icon
                size={26}
                strokeWidth={1.8}
                className={`mt-4 ${active ? "text-primary-foreground" : c.id === "aqua" ? "text-[color:var(--gold)]" : "text-primary"}`}
              />
              <span className="text-sm font-extrabold sm:text-base">{c.title}</span>
              <span dir="rtl" lang="ar" className="text-sm font-bold sm:text-base">
                {c.titleAr}
              </span>
              <span className={`text-[11px] leading-snug sm:text-xs ${active ? "text-primary-foreground/80" : "text-muted-foreground"}`}>
                {c.text}
              </span>
              {!active && (
                <span className="mt-1.5 text-[11px] font-bold text-primary sm:text-xs">Open →</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function VersionPill({ className = "" }: { className?: string }) {
  const { version } = useCommitteeVersion();
  const [cloud, setCloud] = useState(false);

  useEffect(() => {
    try {
      setCloud(localStorage.getItem(SEEN_KEY) !== "1");
    } catch {
      setCloud(true);
    }
  }, []);

  const markSeen = () => {
    setCloud(false);
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* private mode: the cloud simply shows again next visit */
    }
  };

  const go = (next: CommitteeVersion, e: React.MouseEvent<HTMLElement>) => {
    if (next === "aqua") markSeen();
    const r = e.currentTarget.getBoundingClientRect();
    switchCommitteeVersion(next, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  };

  const onUniversity = version === "university";
  const showCloud = cloud && onUniversity;
  const base =
    "inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold tracking-wide transition-all sm:px-6";

  return (
    <div className={`relative inline-flex ${showCloud ? "pt-16 sm:pt-[4.5rem]" : ""}`}>
      <style>{`
        @keyframes aqua-glow { 0%,100% { box-shadow: 0 0 0 0 rgba(217,160,43,.38); }
                                50% { box-shadow: 0 0 0 7px rgba(217,160,43,0); } }
        @keyframes aqua-float { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }
        @keyframes aqua-shine { 0% { transform: translateX(-120%) skewX(-18deg); } 60%,100% { transform: translateX(260%) skewX(-18deg); } }
        .aqua-glow { animation: aqua-glow 2.2s ease-in-out infinite; }
        .aqua-float { animation: aqua-float 2.6s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .aqua-glow, .aqua-float { animation: none; } }
      `}</style>

      {showCloud ? (
        <div
          role="status"
          className="aqua-float absolute bottom-[3.5rem] right-0 z-10 w-max max-w-[min(17rem,calc(100vw-2rem))] sm:bottom-[3.9rem]"
        >
          <div className="relative rounded-xl border border-[color:var(--gold)]/50 bg-card px-4 py-2.5 pr-8 text-center shadow-[0_18px_40px_-20px_rgba(15,27,61,0.55)]">
            <button
              type="button"
              aria-label="Close"
              onClick={markSeen}
              className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X size={14} />
            </button>
            <button type="button" onClick={(e) => go("aqua", e)} className="block w-full text-center">
              <span dir="rtl" className="block text-sm font-bold leading-snug text-foreground sm:text-base">
                جرّب تلاخيص أكوا
              </span>
              <span className="block text-xs font-semibold text-[color:var(--primary)] sm:text-sm">Try the Aqua summaries</span>
            </button>
            {/* the tail of the cloud, pointing down at the AQUA button */}
            <span
              aria-hidden
              className="absolute -bottom-[7px] right-12 h-3.5 w-3.5 rotate-45 border-b border-r border-[color:var(--gold)]/50 bg-card"
            />
          </div>
        </div>
      ) : null}

      <div
        role="tablist"
        aria-label="Committee version"
        className={`inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 p-1 ${className}`}
      >
        <button
          type="button"
          role="tab"
          aria-selected={version === "university"}
          onClick={(e) => go("university", e)}
          className={`${base} ${
            onUniversity ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Library size={16} strokeWidth={1.9} /> University
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={version === "aqua"}
          onClick={(e) => go("aqua", e)}
          className={`${base} relative overflow-hidden ${
            version === "aqua"
              ? "bg-primary text-primary-foreground shadow"
              : "aqua-glow bg-[color:var(--gold)]/15 text-primary ring-1 ring-[color:var(--gold)]/55 hover:bg-[color:var(--gold)]/25"
          }`}
        >
          <Sparkles size={16} strokeWidth={1.9} className={version === "aqua" ? "" : "text-[color:var(--gold)]"} /> AQUA version
        </button>
      </div>
    </div>
  );
}
