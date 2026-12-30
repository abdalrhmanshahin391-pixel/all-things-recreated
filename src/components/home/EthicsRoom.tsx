import { BANDS } from "@/components/about/EthicsBands";
import { useLang } from "@/components/LanguageProvider";
import { useRise } from "@/components/home/use-rise";

type Band = (typeof BANDS)[number];

/** The two Golden Age paintings and their ethics (the About page's own words), on black. */
export function EthicsRoom() {
  return (
    <section className="aq-room">
      <div className="aq-room-card aq-ethics">
        {BANDS.map((band) => (
          <Painting key={band.eyebrow.en} band={band} />
        ))}
      </div>
    </section>
  );
}

function Painting({ band }: { band: Band }) {
  const { lang } = useLang();
  const { ref, state } = useRise<HTMLDivElement>();
  const say = (v: { en: string; ar: string }) => (lang === "ar" ? v.ar : v.en);
  return (
    <div ref={ref} data-rise={state} className="aq-row" data-flip={band.imageFirst || undefined}>
      <div className="aq-copy">
        <p className="aq-kicker aq-rise">{say(band.eyebrow)}</p>
        <h2 className="aq-h2 aq-rise">{say(band.title)}</h2>
        <p className="aq-lead aq-rise">{say(band.body)}</p>
        <ul className="aq-points aq-rise">
          {band.points.map((p) => (
            <li key={p.en}>{say(p)}</li>
          ))}
        </ul>
      </div>
      <figure className="aq-media aq-rise">
        <img src={band.src} alt={say(band.alt)} loading="lazy" />
        <figcaption>{say(band.caption)}</figcaption>
      </figure>
    </div>
  );
}
