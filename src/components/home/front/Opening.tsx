import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { COPY, yearName } from "@/components/home/front/copy";
import { sharesOf } from "@/components/home/front/heart-dots";
import { Heart } from "@/components/home/front/Heart";
import { useCourseYears } from "@/hooks/useCourseYears";

const num = (n: number) => n.toLocaleString("en-US");

/** The opening screen: the words, and a heart drawn with a dot for each question of the bank. */
export function Opening({ bar, signedIn }: { bar: ReactNode; signedIn: boolean }) {
  const { lang } = useLang();
  const c = COPY[lang].opening;
  const shares = sharesOf(useCourseYears(), (y) => yearName(y, lang));
  const [picked, setPicked] = useState<number | null>(null);
  const active = shares.find((s) => s.id === picked) ?? shares[0] ?? null;
  return (
    <section className="hp-open" aria-labelledby="hp-open-title">
      {bar}
      <div className="fp-wrap hp-open-in">
        <div className="hp-open-words">
          <h1 id="hp-open-title">
            {c.title[0]}
            <br />
            {c.title[1]}
          </h1>
          <p>{c.text}</p>
          <Link to={signedIn ? "/dashboard" : "/register"} className="fp-btn">
            {signedIn ? c.buttonUser : c.button}
            <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
          </Link>
          {active && (
            <p className="hp-open-note">
              <i aria-hidden="true" />
              {c.note(active.name, num(active.to - active.from))}
            </p>
          )}
        </div>
        <Heart
          shares={shares}
          active={active}
          onPick={setPicked}
          alt={c.heart}
          label={c.key}
          countOf={num}
        />
      </div>
    </section>
  );
}
