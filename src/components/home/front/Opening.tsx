import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/components/LanguageProvider";
import { OPENING_PHOTO } from "@/components/home/front/photos";

/** The same figures the team gives for AquaQBank on Uzywa's About page. */
const FACTS = [
  { value: "20,000+", en: "questions", ar: "سؤال" },
  { value: "200", en: "sources", ar: "مصدر" },
  { value: "400+", en: "students", ar: "طالب" },
];

/** The opening screen: the students' own city, one sentence, one button and three facts. */
export function Opening({ signedIn }: { signedIn: boolean }) {
  const { lang } = useLang();
  const ar = lang === "ar";
  const photo = OPENING_PHOTO;
  return (
    <section className="fp-open" aria-labelledby="fp-open-title">
      {photo && (
        <img
          className="fp-open-photo"
          src={photo.src}
          width={photo.width}
          height={photo.height}
          alt={photo.alt[lang]}
          style={{ objectPosition: photo.focus }}
          fetchPriority="high"
        />
      )}
      <div className="fp-open-shade" />
      <div className="fp-wrap fp-open-in">
        <h1 id="fp-open-title">
          {ar ? "اعرف امتحانك قبل ما تقدّمه." : "Know your exam before you sit it."}
        </h1>
        <p>
          {ar
            ? "بنك أسئلة لطلاب الطب، مرتّب حسب الجامعة والسنة والمادة."
            : "The question bank for medical students, sorted by university, year and course."}
        </p>
        <Link to={signedIn ? "/universities" : "/register"} className="fp-btn">
          {signedIn ? (ar ? "الجامعات" : "Universities") : ar ? "ابدأ الآن" : "Get started"}
          <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
        </Link>
        <dl className="fp-facts">
          {FACTS.map((f) => (
            <div key={f.value}>
              <dt>{ar ? f.ar : f.en}</dt>
              <dd>{f.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
