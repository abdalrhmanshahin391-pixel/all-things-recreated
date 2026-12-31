import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Lock } from "lucide-react";
import type { PackageWithCourses } from "@/lib/packages.functions";
import { capitalizeFirst } from "@/lib/text";
import { PACKAGES as c, money } from "@/components/packages/copy";
import { Pill, Strip, placeOf, type Place } from "@/components/packages/Strip";
import { LivePlate } from "@/components/summary/Plate";
import "@/components/home/front/front.css";
import "@/components/packages/packages.css";

/** The page: what a package is, then every package as its strip, its price and what is inside it. */
export function PackagesView({
  packages,
  error,
  opening,
  onSubscribe,
}: {
  /** null while they are on their way. */
  packages: PackageWithCourses[] | null;
  error: string | null;
  opening: string | null;
  onSubscribe: (pkg: PackageWithCourses) => void;
}) {
  const empty = packages?.length === 0;
  const kinds = new Set((packages ?? []).flatMap((p) => p.courses.map((x) => placeOf(x.kind))));
  return (
    <main className="fp-wrap pk-main">
      <section className="pk-top" aria-labelledby="pk-title">
        <div>
          <h1 id="pk-title">{empty ? c.empty.title : c.title}</h1>
          <p>{empty ? c.empty.text : c.text}</p>
          {empty ? (
            <Link to="/courses" className="fp-btn">
              {c.empty.button}
              <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
            </Link>
          ) : (
            kinds.size > 0 && (
              <ul className="pk-key">
                {kinds.has("tablet") && (
                  <li>
                    <Pill />
                    {c.tablet}
                  </li>
                )}
                {kinds.has("capsule") && (
                  <li>
                    <Pill kind="lectures" />
                    {c.capsule}
                  </li>
                )}
              </ul>
            )
          )}
        </div>
        <LivePlate file="/packs/strip.svg" alt="A strip of tablets, some already taken" />
      </section>

      {error && (
        <p className="pk-error" role="alert">
          {error}
        </p>
      )}

      {packages === null && !error && (
        <div className="pk-list" aria-busy="true" aria-label={c.loading}>
          <div className="pk-wait" />
          <div className="pk-wait" />
        </div>
      )}

      {!!packages?.length && (
        <div className="pk-list" data-one={packages.length === 1 || undefined}>
          {packages.map((pkg) => (
            <Pack
              key={pkg.id}
              pkg={pkg}
              opening={opening === pkg.id}
              onSubscribe={() => onSubscribe(pkg)}
            />
          ))}
        </div>
      )}
    </main>
  );
}

/** How many courses a card names before "Show all". */
const SHOWN = 5;

function Pack({
  pkg,
  opening,
  onSubscribe,
}: {
  pkg: PackageWithCourses;
  opening: boolean;
  onSubscribe: () => void;
}) {
  const [all, setAll] = useState(false);
  const isGroup = pkg.package_type === "group";
  const isChoice = pkg.selection_mode === "student_choice";
  const count = pkg.choice_count || 3;
  const price = money(pkg.price, pkg.currency);
  const before = Number(pkg.original_price ?? 0);
  const hasDiscount = before > Number(pkg.price);
  const totalQ = pkg.courses.reduce(
    (a, x) => a + x.questions_count_mid + x.questions_count_final,
    0,
  );
  const places: Place[] = isChoice
    ? Array.from({ length: count }, () => ({ kind: "blank" }))
    : pkg.courses.map((x) => ({ kind: placeOf(x.kind) }));
  const listed = all || pkg.courses.length <= SHOWN + 1 ? pkg.courses : pkg.courses.slice(0, SHOWN);

  return (
    <article className="pk-card">
      <div className="pk-tray">
        {pkg.image_url && <img className="pk-photo" src={pkg.image_url} alt="" loading="lazy" />}
        {places.length > 0 && <Strip places={places} print={pkg.name} />}
        {pkg.badge_text && <span className="pk-badge">{pkg.badge_text}</span>}
      </div>

      <div className="pk-body">
        <h2>{pkg.name}</h2>
        <p className="pk-for">{isGroup ? c.forGroup(pkg.group_size) : c.forOne}</p>
        <p className="pk-price">
          <strong>{price}</strong>
          {hasDiscount && <s>{money(before, pkg.currency)}</s>}
          {hasDiscount && (
            <b>{c.save(Math.round(((before - Number(pkg.price)) / before) * 100))}</b>
          )}
          <span>{c.once}</span>
        </p>
        {pkg.description && <p className="pk-text">{pkg.description}</p>}
        {pkg.notes && <p className="pk-notes">{pkg.notes}</p>}

        <div className="pk-inside">
          <h3>{isChoice ? c.pick(count, pkg.courses.length) : c.items(pkg.courses.length)}</h3>
          {totalQ > 0 && !isChoice && <span>{c.questions(totalQ)}</span>}
        </div>
        <ul className="pk-courses">
          {listed.map((x) => (
            <li key={x.id}>
              <Pill kind={x.kind} />
              <span>
                <b>{capitalizeFirst(x.title)}</b>
                <small>
                  {[
                    c.year(x.year),
                    x.kind === "lectures"
                      ? c.lectures
                      : c.questions(x.questions_count_mid + x.questions_count_final),
                    x.note,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </small>
              </span>
            </li>
          ))}
        </ul>
        {listed.length < pkg.courses.length && (
          <button type="button" className="pk-all" onClick={() => setAll(true)}>
            {c.showAll(pkg.courses.length)}
          </button>
        )}

        <div className="pk-end">
          <button type="button" className="fp-btn" onClick={onSubscribe} disabled={opening}>
            {opening ? c.opening : isGroup ? c.group : isChoice ? c.choose(count) : c.buy(price)}
            {!opening && <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />}
          </button>
          <p>
            <Lock size={15} strokeWidth={2.4} aria-hidden="true" />
            {c.secure}
          </p>
        </div>
      </div>
    </article>
  );
}
