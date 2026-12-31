import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { committeeYearQuery } from "@/lib/committee-queries";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, History, Pencil, Plus, Trash2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { aquaTreeQuery } from "@/lib/committee-aqua";
import { useCommitteeRole } from "@/hooks/useCommitteeRole";
import { useAuth } from "@/hooks/useAuth";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import {
  CommitteeDialog,
  Field,
  inputCls,
  primaryBtn,
  primaryBtnStyle,
} from "@/components/committee/Dialog";
import {
  ClosedWrap,
  ClosedFields,
  closedDefaults,
  closedPayload,
  CLOSED_SELECT,
  type ClosedInfo,
} from "@/components/committee/ClosedState";
import { BackupButtons } from "@/components/committee/BackupButtons";
import { IconPicker } from "@/components/committee/IconPicker";
import { MembersOnlyWords } from "@/components/committee/MembersOnly";
import {
  BackToUniversity,
  CommitteeShell,
  count,
  IconButton,
  Tools,
  Waiting,
  Way,
} from "@/components/committee/parts";
import { TelegramQrCard } from "@/components/committee/TelegramQrCard";
import { YearFace, YearsHead, yearsSpan } from "@/components/committee/Years";
import { useCommitteeVersion } from "@/lib/committee-version";
import { AquaHome } from "@/components/committee/aqua/AquaHome";

export const Route = createFileRoute("/committee/")({
  head: () => ({
    meta: [
      { title: "Medicine and Surgery Committee — AquaQBank" },
      { name: "description", content: "Free study resources organized by year and subject." },
    ],
  }),
  // `keep`: arriving from a "Back to years" button inside the committee area, where the visitor must stay in the version they were in
  validateSearch: (search: Record<string, unknown>): { keep?: boolean } => ({
    keep:
      search["keep"] === true || search["keep"] === "true" || search["keep"] === "1"
        ? true
        : undefined,
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(committeeYearsQuery),
  component: CommitteeHome,
});

/** The committee home: the university resources, or the AQUA version, depending on the switch. */
function CommitteeHome() {
  const { isAqua, setVersion } = useCommitteeVersion();
  const { keep } = Route.useSearch();
  // Opening the committee page from outside always starts on the University side (the switch still works while the page is open),
  // but coming back from a year page keeps the version the visitor was in.
  // This effect is declared after the one inside useCommitteeVersion, so it wins over the version remembered in the browser.
  useEffect(() => {
    if (!keep) setVersion("university");
  }, [setVersion, keep]);
  return isAqua ? <AquaHome /> : <CommitteePage />;
}

type Year = {
  id: string;
  year_number: number;
  display_name: string;
  icon_key: string;
  sort_order: number;
} & ClosedInfo;

const committeeYearsQuery = queryOptions({
  queryKey: ["committee-years"],
  queryFn: async (): Promise<Year[]> => {
    const { data, error } = await supabase
      .from("committee_years")
      .select(`id, year_number, display_name, icon_key, sort_order, ${CLOSED_SELECT}`)
      .order("sort_order");
    if (error) throw error;
    return (data ?? []) as Year[];
  },
  staleTime: 5 * 60_000,
  gcTime: 30 * 60_000,
  refetchOnMount: false,
});

function CommitteePage() {
  const { canManage, canManageMembers, isCommittee, isAdmin } = useCommitteeRole();
  // Years and backups are head/admin work; members only edit inside a year.
  const canManageYears = canManageMembers;
  const { user, loading: authLoading } = useAuth();
  const guest = !authLoading && !user;
  const [gateOpen, setGateOpen] = useState(false);
  const settings = useSiteSettings();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Year | null>(null);

  const { data: years, isLoading } = useQuery(committeeYearsQuery);
  const { data: tree } = useQuery({ ...aquaTreeQuery, enabled: !!user });
  const subjects = useMemo(() => {
    const out = new Map<string, number>();
    for (const s of tree?.subjects ?? []) out.set(s.year_id, (out.get(s.year_id) ?? 0) + 1);
    return out;
  }, [tree]);

  async function del(y: Year) {
    if (!confirm(`Delete ${y.display_name} and all its content?`)) return;
    const { error } = await supabase.from("committee_years").delete().eq("id", y.id);
    if (error) return toast.error(error.message);
    toast.success("Year deleted");
    qc.invalidateQueries({ queryKey: ["committee-years"] });
  }

  return (
    <CommitteeShell>
      <Way>
        <BackToUniversity />
      </Way>
      <YearsHead title="Medicine and Surgery Committee" note="Free">
        Pick your year to explore subjects, books and resources curated by senior students.
      </YearsHead>

      {(isCommittee || isAdmin) && (
        <Tools>
          {canManageYears && (
            <>
              <button type="button" onClick={() => setAdding(true)} className="cm-btn">
                <Plus size={17} aria-hidden="true" /> Add year
              </button>
              <Link to="/committee/manage-team" className="cm-btn">
                <UsersRound size={17} aria-hidden="true" /> Manage team
              </Link>
              <Link to="/admin/committee-log" className="cm-btn">
                <History size={17} aria-hidden="true" /> Log
              </Link>
              <BackupButtons />
            </>
          )}
        </Tools>
      )}

      {isLoading ? (
        <Waiting as="cm-years" n={8} />
      ) : (
        <ul className="cm-years" style={yearsSpan(years?.length ?? 0)}>
          {years?.map((y) => {
            const n = subjects.get(y.id) ?? 0;
            const face = (
              <YearFace
                number={y.year_number}
                name={y.display_name}
                more={n ? count(n, "subject") : null}
              />
            );
            return (
              <li key={y.id}>
                <ClosedWrap info={y} canManage={canManage}>
                  {guest ? (
                    <button type="button" onClick={() => setGateOpen(true)} className="cm-year">
                      {face}
                    </button>
                  ) : (
                    <Link
                      to="/committee/$year"
                      params={{ year: String(y.year_number) }}
                      search={{ sem: undefined, mod: undefined }}
                      viewTransition
                      onMouseEnter={() => qc.prefetchQuery(committeeYearQuery(y.year_number))}
                      onTouchStart={() => qc.prefetchQuery(committeeYearQuery(y.year_number))}
                      className="cm-year"
                    >
                      {face}
                    </Link>
                  )}
                </ClosedWrap>
                {canManageYears && (
                  <div className="cm-over-tools">
                    <IconButton icon={Pencil} label="Edit year" onClick={() => setEditing(y)} />
                    <IconButton icon={Trash2} label="Delete year" danger onClick={() => del(y)} />
                  </div>
                )}
              </li>
            );
          })}
          <li className="cm-years-end">
            <StudyPlanCard steps={years?.length ?? 0} />
          </li>
        </ul>
      )}

      <TelegramQrCard canManage={canManage} />
      {settings.show_signature && <p className="cm-small">Made by Laith Shahin</p>}

      {(adding || editing) && (
        <YearForm
          year={editing}
          existing={years ?? []}
          onClose={() => {
            setAdding(false);
            setEditing(null);
          }}
          onSaved={() => {
            setAdding(false);
            setEditing(null);
            qc.invalidateQueries({ queryKey: ["committee-years"] });
          }}
        />
      )}

      {gateOpen && (
        <CommitteeDialog title="Members only" onClose={() => setGateOpen(false)}>
          <MembersOnlyWords />
        </CommitteeDialog>
      )}
    </CommitteeShell>
  );
}

function YearForm({
  year,
  existing,
  onClose,
  onSaved,
}: {
  year: Year | null;
  existing: Year[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(year?.display_name ?? "");
  const [num, setNum] = useState<number>(
    year?.year_number ?? Math.max(-1, ...existing.map((e) => e.year_number)) + 1,
  );
  const [icon, setIcon] = useState(year?.icon_key ?? "graduation-cap");
  const [saving, setSaving] = useState(false);
  const [closed, setClosed] = useState(closedDefaults(year));

  async function save() {
    if (!name.trim()) return toast.error("Name required");
    setSaving(true);
    const payload = {
      display_name: name.trim(),
      year_number: num,
      icon_key: icon,
      ...closedPayload(closed),
    };
    let op;
    if (year) {
      op = supabase.from("committee_years").update(payload).eq("id", year.id);
    } else {
      // New year: attach to the first (default) university
      const { data: uni } = await supabase
        .from("universities")
        .select("id")
        .eq("is_active", true)
        .order("sort_order")
        .limit(1)
        .maybeSingle();
      if (!uni) {
        setSaving(false);
        return toast.error("No university found. Create one in Admin → Universities first.");
      }
      op = supabase.from("committee_years").insert({
        ...payload,
        sort_order: num,
        color_key: "indigo",
        shape_key: "squircle",
        university_id: uni.id,
      });
    }
    const { error } = await op;
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success(year ? "Year updated" : "Year added");
    onSaved();
  }

  return (
    <CommitteeDialog title={year ? `Edit ${year.display_name}` : "Add year"} onClose={onClose}>
      <Field label="Name">
        <input
          className={inputCls}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Year 1"
        />
      </Field>
      <Field label="Year number (0 = Preparation)">
        <input
          type="number"
          min={0}
          max={7}
          className={inputCls}
          value={num}
          onChange={(e) => setNum(Number(e.target.value))}
        />
      </Field>
      <Field label="Icon">
        <IconPicker value={icon} onChange={setIcon} />
      </Field>
      <ClosedFields value={closed} onChange={setClosed} />
      <button onClick={save} disabled={saving} className={primaryBtn} style={primaryBtnStyle}>
        {saving ? "Saving..." : "Save"}
      </button>
    </CommitteeDialog>
  );
}

/** The last place after the years, for the plan that runs through all of them: one step for each. */
function StudyPlanCard({ steps }: { steps: number }) {
  return (
    <Link to="/committee/study-plan" className="cm-end-card">
      <span className="cm-steps" aria-hidden="true">
        {Array.from({ length: Math.min(steps, 9) }, (_, i) => (
          <i key={i} />
        ))}
      </span>
      <b>Medicine study plan</b>
      <small>Every subject, semester and exam type, from Zero course to Sixth</small>
      <span className="cm-go">
        Open plan
        <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
      </span>
    </Link>
  );
}
