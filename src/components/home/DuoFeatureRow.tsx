import type { CSSProperties } from "react";
import { BookOpenCheck, Check, FileCheck2, PenLine, Send } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { Recording } from "@/components/home/Recording";
import { useRise } from "@/components/home/use-rise";

type Props = {
  eyebrow?: string;
  title: string;
  body: string;
  /** "subjects": the recorded study material. "notebook": how a question is reviewed. */
  variant: "subjects" | "notebook";
};

/** One claim on one side, the real thing on the other. On phones the words come first. */
export function DuoFeatureRow({ eyebrow, title, body, variant }: Props) {
  const { ref, state } = useRise<HTMLDivElement>();
  return (
    <section className="aq-sec">
      <div ref={ref} data-rise={state} className="aq-wrap aq-row">
        <div className="aq-copy">
          {eyebrow && <p className="aq-label aq-rise first-letter:uppercase">{eyebrow}</p>}
          <h2 className="aq-h2 aq-rise first-letter:uppercase">{title}</h2>
          <p className="aq-lead aq-rise first-letter:uppercase">{body}</p>
        </div>
        <div className="aq-media aq-rise">
          {variant === "subjects" ? <SubjectsClip /> : <ReviewTrail />}
        </div>
      </div>
    </section>
  );
}

function SubjectsClip() {
  const { lang } = useLang();
  return (
    <div className="aq-frame">
      <Recording
        name="resources"
        label={
          lang === "ar"
            ? "تسجيل شاشة: مواد كل سنة في صفحة اللجنة"
            : "Screen recording: each year's material on the committee page"
        }
      />
    </div>
  );
}

/** How a question reaches students: its review trail. */
const REVIEW_STEPS = [
  { Icon: PenLine, title: "Written by a senior", note: "From the real midterm and final material" },
  {
    Icon: FileCheck2,
    title: "Reviewed by 3 seniors",
    note: "Answer, wording and explanation checked",
  },
  {
    Icon: BookOpenCheck,
    title: "Explained step by step",
    note: "Why the right answer is right, and why the others are not",
  },
  { Icon: Send, title: "Published to students", note: "Cardiology · Mock 04" },
];

function ReviewTrail() {
  return (
    <div className="aq-trail" dir="ltr" lang="en">
      <div className="aq-trail-top">
        <div>
          <p className="aq-trail-name">Cardiology · Mock 04</p>
          <p className="aq-trail-sub">Question review trail</p>
        </div>
        <span className="aq-trail-ok">
          <Check size={15} strokeWidth={3} aria-hidden="true" /> Verified
        </span>
      </div>
      <ol>
        {REVIEW_STEPS.map(({ Icon, title, note }, i) => (
          <li key={title} style={{ "--n": i } as CSSProperties}>
            <span className="aq-trail-icon">
              <Icon size={21} strokeWidth={2} aria-hidden="true" />
            </span>
            <span>
              <b>{title}</b>
              <small>{note}</small>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
