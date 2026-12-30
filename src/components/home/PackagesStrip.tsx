import { Link } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowRight, Package as PackageIcon, Users, User, Check, Flame } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Package = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  original_price?: number | null;
  badge_text?: string | null;
  image_url?: string | null;
  currency: string;
  package_type: string;
  group_size: number;
};

const SYMBOL: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", JOD: "JD ", SAR: "SAR " };

export const homePackagesQuery = queryOptions({
  queryKey: ["home-packages-strip"],
  staleTime: 5 * 60_000,
  gcTime: 30 * 60_000,
  refetchOnMount: false,
  queryFn: async (): Promise<{ packages: Package[]; courseCounts: Record<string, number> }> => {
    const { data } = await supabase
      .from("packages")
      .select(
        "id, name, description, price, original_price, badge_text, image_url, currency, package_type, group_size",
      )
      .eq("published", true)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });
    const packages = (data ?? []) as unknown as Package[];
    const courseCounts: Record<string, number> = {};
    if (packages.length > 0) {
      const { data: rows } = await supabase
        .from("package_courses")
        .select("package_id")
        .in(
          "package_id",
          packages.map((p) => p.id),
        );
      for (const r of (rows ?? []) as Array<{ package_id: string }>) {
        courseCounts[r.package_id] = (courseCounts[r.package_id] ?? 0) + 1;
      }
    }
    return { packages, courseCounts };
  },
});

export function PackagesStrip() {
  const { t, i18n } = useTranslation();
  const isAr = (i18n.language || "").startsWith("ar");
  const { data } = useQuery(homePackagesQuery);
  const packages = data?.packages ?? [];
  const courseCounts = data?.courseCounts ?? {};

  if (packages.length === 0) return null;

  // Highlight cheapest per-course package as BEST DEAL
  let bestId: string | null = null;
  let bestRatio = Infinity;
  for (const p of packages) {
    const n = courseCounts[p.id] ?? 0;
    if (n > 0) {
      const r = Number(p.price) / n;
      if (r < bestRatio) {
        bestRatio = r;
        bestId = p.id;
      }
    }
  }

  return (
    <section className="aq-sec aq-sec-grey">
      <div className="aq-wrap">
        <div className="aq-head">
          <p className="aq-label first-letter:uppercase">
            {t("cms.home.packages.badge", "Packages · الباقات")}
          </p>
          <h2 className="aq-h2 first-letter:uppercase">
            {t("cms.home.packages.title", "Study Packages & Bundles")}
          </h2>
          <p className="aq-lead first-letter:uppercase">
            {t(
              "cms.home.packages.subtitle",
              "Save big by bundling your subjects and lecture courses.",
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-[13px] sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {packages.map((p) => {
            const isGroup = p.package_type === "group" || p.group_size > 1;
            const sym = SYMBOL[p.currency] ?? `${p.currency} `;
            const n = courseCounts[p.id] ?? 0;
            const isBest = bestId === p.id;
            const perStudent = isGroup && p.group_size > 0 ? Number(p.price) / p.group_size : null;
            const hasDiscount = p.original_price && Number(p.original_price) > Number(p.price);
            const discountPct = hasDiscount
              ? Math.round(
                  ((Number(p.original_price) - Number(p.price)) / Number(p.original_price)) * 100,
                )
              : 0;

            return (
              <Link
                key={p.id}
                to="/packages"
                className={`group relative flex flex-col overflow-hidden rounded-3xl border bg-card transition-all hover:-translate-y-1 hover:shadow-[0_28px_54px_-30px_rgba(18,17,23,0.5)] ${
                  isBest
                    ? "border-[color:var(--aq-blue-deep)] shadow-[0_0_0_1px_var(--aq-blue-deep)]"
                    : "border-border"
                }`}
              >
                {/* Floating Badges */}
                {p.badge_text ? (
                  <div
                    className="absolute end-0 top-0 z-10 flex items-center gap-1.5 rounded-es-2xl px-4 py-2 text-sm font-bold text-white"
                    style={{ background: "var(--primary)" }}
                  >
                    <Flame size={12} /> {p.badge_text}
                  </div>
                ) : isBest ? (
                  <div
                    className="absolute end-0 top-0 z-10 rounded-es-2xl px-4 py-2 text-sm font-bold text-white"
                    style={{ background: "var(--aq-blue-deep)" }}
                  >
                    {t("cms.home.packages.bestDeal", "Best Deal")}
                  </div>
                ) : null}

                {/* Optional Cover image */}
                {p.image_url && (
                  <div className="h-32 w-full overflow-hidden bg-muted/40 border-b border-border/60">
                    <img
                      src={p.image_url}
                      alt={p.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                )}

                <div className="flex flex-1 flex-col items-center p-6 text-center">
                  <div className="flex items-center justify-center gap-3 mb-5">
                    <span
                      className="on-dark-panel grid h-14 w-14 shrink-0 place-items-center rounded-xl"
                      style={{ background: "var(--aq-ink)", color: "#ffffff" }}
                    >
                      <PackageIcon size={24} strokeWidth={1.8} />
                    </span>
                    {isGroup ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold"
                        style={{ background: "var(--primary-soft)", color: "var(--primary-deep)" }}
                      >
                        <Users size={14} strokeWidth={2.4} />
                        {t("cms.home.packages.group")} · {p.group_size}
                      </span>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold"
                        style={{ background: "var(--primary-soft)", color: "var(--primary-deep)" }}
                      >
                        <User size={14} strokeWidth={2.4} />
                        {t("cms.home.packages.individual")}
                      </span>
                    )}
                  </div>

                  <h3 className="aq-uni-name first-letter:uppercase">{p.name}</h3>

                  {p.description && (
                    <p className="mt-2 text-base text-muted-foreground line-clamp-2">
                      {p.description}
                    </p>
                  )}

                  {n > 0 && (
                    <div className="mb-6 mt-4 space-y-1.5 inline-flex flex-col items-center">
                      <div className="flex items-center gap-2 text-base font-medium text-foreground">
                        <Check size={16} strokeWidth={3} style={{ color: "var(--primary)" }} />
                        {n === 1
                          ? t("cms.home.packages.includesOne")
                          : t("cms.home.packages.includes", { count: n })}
                      </div>
                      <div className="flex items-center gap-2 text-base font-medium text-foreground">
                        <Check size={16} strokeWidth={3} style={{ color: "var(--primary)" }} />
                        {t("cms.home.packages.lifetime")}
                      </div>
                      {isGroup && (
                        <div className="flex items-center gap-2 text-base font-medium text-foreground">
                          <Check size={16} strokeWidth={3} style={{ color: "var(--primary)" }} />
                          {t("cms.home.packages.shareWith", { count: p.group_size })}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mt-auto w-full border-t border-border pt-5">
                    <p className="text-sm font-medium text-muted-foreground first-letter:uppercase">
                      {isGroup
                        ? t("cms.home.packages.groupPrice", { count: p.group_size })
                        : t("cms.home.packages.totalInvestment", {
                            defaultValue: isAr ? "السعر الإجمالي" : "Total investment",
                          })}
                    </p>
                    <div className="flex items-baseline justify-center gap-2 mt-1">
                      <span className="text-[42px] font-bold leading-none tracking-[-0.045em] text-foreground">
                        {sym}
                        {Number(p.price).toFixed(0)}
                      </span>
                      {hasDiscount && (
                        <span className="text-base text-muted-foreground line-through">
                          {sym}
                          {Number(p.original_price).toFixed(0)}
                        </span>
                      )}
                      {hasDiscount && (
                        <span className="rounded-full bg-[color:var(--aq-wash)] px-2.5 py-1 text-sm font-bold text-[color:var(--aq-blue-text)]">
                          Save {discountPct}%
                        </span>
                      )}
                    </div>
                    {perStudent !== null && (
                      <p className="mt-1 text-sm font-medium text-muted-foreground">
                        ≈ {sym}
                        {perStudent.toFixed(0)} {t("cms.home.packages.perStudent")}
                      </p>
                    )}
                  </div>

                  <span className="aq-btn w-full!">
                    {t("cms.home.packages.viewPackage", {
                      defaultValue: isAr ? "عرض الباقة" : "View package",
                    })}
                    <ArrowRight size={18} strokeWidth={2.4} />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
