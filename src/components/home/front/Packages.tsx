import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { homePackagesQuery } from "@/components/home/PackagesStrip";
import { useLang } from "@/components/LanguageProvider";
import { COPY } from "@/components/home/front/copy";

const SYMBOL: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", JOD: "JD ", SAR: "SAR " };

/** The packages set in the admin, as plain price cards. */
export function Packages() {
  const { lang } = useLang();
  const c = COPY[lang].packages;
  const { data } = useQuery(homePackagesQuery);
  const packages = data?.packages ?? [];
  if (packages.length === 0) return null;
  return (
    <section className="fp-sec" aria-labelledby="fp-pack-title">
      <div className="fp-wrap">
        <div className="fp-head">
          <h2 id="fp-pack-title">{c.title}</h2>
          <p>{c.text}</p>
        </div>
        <ul className="fp-packs">
          {packages.map((p) => {
            const money = (n: number) => `${SYMBOL[p.currency] ?? `${p.currency} `}${n.toFixed(0)}`;
            const courses = data?.courseCounts[p.id] ?? 0;
            const before = Number(p.original_price ?? 0);
            return (
              <li key={p.id}>
                <h3>{p.name}</h3>
                {p.description && <p>{p.description}</p>}
                <p className="fp-price" dir="ltr">
                  <b>{money(Number(p.price))}</b>
                  {before > Number(p.price) && <s>{money(before)}</s>}
                </p>
                <ul>
                  {courses > 0 && <li>{c.courses(courses)}</li>}
                  <li>{c.lifetime}</li>
                  {p.group_size > 1 && (
                    <li>
                      {c.share(p.group_size)}, {money(Number(p.price) / p.group_size)} {c.each}
                    </li>
                  )}
                </ul>
                <Link to="/packages" className="fp-btn fp-btn-line">
                  {c.button}
                  <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
