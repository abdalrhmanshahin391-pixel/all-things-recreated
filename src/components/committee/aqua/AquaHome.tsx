import { Link } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { ArrowRight, History, Library, UsersRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCommitteeRole } from "@/hooks/useCommitteeRole";
import { AQUA_MIGRATION, aquaCountsQuery, aquaTreeQuery, firstClosed } from "@/lib/committee-aqua";
import { switchCommitteeVersion } from "@/lib/committee-version";
import { AquaCard, AquaSetupNotice } from "@/components/committee/aqua/AquaParts";
import { useAquaOpen } from "@/components/committee/aqua/useAquaOpen";
import { BackupButtons } from "@/components/committee/BackupButtons";
import {
  BackToUniversity,
  CommitteeShell,
  count,
  listed,
  Tools,
  Waiting,
  Way,
} from "@/components/committee/parts";
import { YearFace, YearsHead, yearsSpan } from "@/components/committee/Years";

const aquaYearsQuery = queryOptions({
  queryKey: ["committee-aqua-years"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("committee_years")
      .select("id, year_number, display_name, icon_key, sort_order")
      .order("sort_order");
    if (error) throw error;
    return (data ?? []) as {
      id: string;
      year_number: number;
      display_name: string;
      icon_key: string;
      sort_order: number;
    }[];
  },
  staleTime: 5 * 60_000,
  refetchOnWindowFocus: false,
});

/** The committee home in its AQUA version: same years, but only AQUA's own summaries live here. */
export function AquaHome() {
  const { canManage, canManageMembers, isCommittee, isAdmin } = useCommitteeRole();
  const { data: years, isLoading } = useQuery(aquaYearsQuery);
  const { data: tree } = useQuery(aquaTreeQuery);
  const { data: counts } = useQuery(aquaCountsQuery);
  const aqua = useAquaOpen();

  // how many subjects a student can reach in each year, and how many summaries they hold
  const perYear = useMemo(() => {
    const out = new Map<string, { open: number; total: number; summaries: number }>();
    for (const s of tree?.subjects ?? []) {
      const cur = out.get(s.year_id) ?? { open: 0, total: 0, summaries: 0 };
      cur.total += 1;
      const closed = firstClosed(aqua.state, [
        { type: "year", id: s.year_id },
        { type: "semester", id: s.semester_id },
        { type: "module", id: s.module_id },
        { type: "subject", id: s.id },
      ]);
      if (!closed) {
        cur.open += 1;
        cur.summaries += counts?.[s.id] ?? 0;
      }
      out.set(s.year_id, cur);
    }
    return out;
  }, [tree, aqua.state, counts]);

  return (
    <CommitteeShell night>
      <Way>
        <BackToUniversity />
      </Way>
      <YearsHead title="AQUA summaries">
        Clear, high-yield summaries written by the AQUA team. Where the lights are on, you can go in
        now.
      </YearsHead>

      {(isCommittee || isAdmin) && (
        <Tools>
          {canManageMembers && (
            <>
              <Link to="/committee/manage-team" className="cm-btn">
                <UsersRound size={17} aria-hidden="true" /> Manage team
              </Link>
              <Link to="/admin/committee-log" className="cm-btn">
                <History size={17} aria-hidden="true" /> Log
              </Link>
              <BackupButtons />
            </>
          )}
          {canManage && (
            <p>
              Every year, semester and subject starts as coming soon. The switch on a card opens it;
              opening a subject also opens the semester and year above it.
              {canManageMembers &&
                " One backup covers both the University resources and the AQUA summaries."}
            </p>
          )}
        </Tools>
      )}
      {aqua.state?.missingTable && canManage && <AquaSetupNotice migration={AQUA_MIGRATION} />}

      {isLoading ? (
        <Waiting as="cm-years" n={8} />
      ) : (
        <ul className="cm-years" style={yearsSpan(years?.length ?? 0)}>
          {(years ?? []).map((y) => {
            const stats = perYear.get(y.id);
            const open = aqua.isOpen("year", y.id);
            return (
              <li key={y.id} data-off={!open || undefined}>
                <AquaCard
                  open={open}
                  canManage={canManageMembers}
                  onToggle={() => aqua.toggle({ type: "year", id: y.id }, [], !open)}
                  toggling={aqua.busy("year", y.id)}
                  link={(face) => (
                    <Link
                      to="/committee/$year"
                      params={{ year: String(y.year_number) }}
                      search={{ sem: undefined, mod: undefined }}
                      viewTransition
                      className="cm-year"
                    >
                      {face}
                    </Link>
                  )}
                >
                  <YearFace
                    number={y.year_number}
                    name={y.display_name}
                    more={
                      open && stats
                        ? listed(
                            `${stats.open} of ${count(stats.total, "subject")} open`,
                            !!stats.summaries && count(stats.summaries, "summary", "summaries"),
                          )
                        : "Coming soon"
                    }
                  />
                </AquaCard>
              </li>
            );
          })}
          <li className="cm-years-end">
            <button
              type="button"
              className="cm-end-card"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                switchCommitteeVersion("university", {
                  x: r.left + r.width / 2,
                  y: r.top + r.height / 2,
                });
              }}
            >
              <Library size={30} strokeWidth={1.7} aria-hidden="true" />
              <b>University resources</b>
              <small>The university&apos;s own books and files stay there</small>
              <span className="cm-go">
                Open
                <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
              </span>
            </button>
          </li>
        </ul>
      )}
    </CommitteeShell>
  );
}
