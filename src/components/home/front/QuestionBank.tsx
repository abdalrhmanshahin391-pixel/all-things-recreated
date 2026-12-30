import { useLang } from "@/components/LanguageProvider";
import { LiveQuestion } from "@/components/home/front/LiveQuestion";
import { BANK_PHOTO } from "@/components/home/front/photos";

/** The product itself under an open sky: a real question to answer, above a photograph shown whole. */
export function QuestionBank() {
  const { lang } = useLang();
  const ar = lang === "ar";
  const photo = BANK_PHOTO;
  return (
    <section
      className="fp-bank"
      data-photo={photo ? "" : undefined}
      aria-labelledby="fp-bank-title"
    >
      {photo && (
        <img
          className="fp-bank-photo"
          src={photo.src}
          width={photo.width}
          height={photo.height}
          alt={photo.alt[lang]}
          loading="lazy"
        />
      )}
      <div className="fp-wrap">
        <div className="fp-bank-in">
          <h2 id="fp-bank-title">
            {ar ? "كتبها طلاب نجحوا قبلك." : "Written by students who already passed."}
          </h2>
          <p>
            {ar
              ? "جاوب سؤال، وشوف ليش الجواب صح."
              : "Answer one, and see why the right answer is right."}
          </p>
          <LiveQuestion />
        </div>
      </div>
    </section>
  );
}
