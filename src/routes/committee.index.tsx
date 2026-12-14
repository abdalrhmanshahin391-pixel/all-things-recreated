import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { committeeYearQuery } from "@/lib/committee-queries";
import { useEffect, useState } from "react";
import { ArrowRight, Plus, Pencil, Trash2, Map as MapIcon, Lock as LockIcon, LogIn, UserPlus, UsersRound, History } from "lucide-react";
import { toast } from "sonner";
// JSZip is loaded dynamically inside export/import handlers to keep it out of the main bundle.
import { SiteHeader } from "@/components/SiteHeader";
import { TelegramQrCard } from "@/components/committee/TelegramQrCard";
import { MadeByLaith } from "@/components/MadeByLaith";
import { supabase } from "@/integrations/supabase/client";
import { iconOf, ICON_KEYS } from "@/lib/committee-meta";
import { useCommitteeRole } from "@/hooks/useCommitteeRole";
import { useAuth } from "@/hooks/useAuth";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { CommitteeDialog, Field, inputCls, primaryBtn, primaryBtnStyle } from "@/components/committee/Dialog";
import { ClosedWrap, ClosedFields, closedDefaults, closedPayload, CLOSED_SELECT, type ClosedInfo } from "@/components/committee/ClosedState";
import { BackupButtons } from "@/components/committee/BackupButtons";
import { useCommitteeVersion } from "@/lib/committee-version";
import { VersionSwitch } from "@/components/committee/aqua/VersionSwitch";
import { AquaHome } from "@/components/committee/aqua/AquaHome";

export const Route = createFileRoute("/committee/")({
  head: () => ({
    meta: [
      { title: "لجنة الطب والجراحة — AquaQBank" },
      { name: "description", content: "Free study resources organized by year and subject." },
    ],
  }),
  // `keep`: arriving from a "Back to years" button inside the committee area, where the visitor must stay in the version they were in
  validateSearch: (search: Record<string, unknown>): { keep?: boolean } => ({
    keep: search["keep"] === true || search["keep"] === "true" || search["keep"] === "1" ? true : undefined,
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
  const { canManage, canManageMembers, isCommittee, isCommitteeHead, isAdmin } = useCommitteeRole();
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

  async function del(y: Year) {
    if (!confirm(`Delete ${y.display_name} and all its content?`)) return;
    const { error } = await supabase.from("committee_years").delete().eq("id", y.id);
    if (error) return toast.error(error.message);
    toast.success("Year deleted");
    qc.invalidateQueries({ queryKey: ["committee-years"] });
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />

      <main className="pt-16 pb-24 px-6 md:px-10 max-w-6xl mx-auto">
        <header className="pt-12 md:pt-16 mb-12 relative text-center">
          {settings.show_signature && (
            <MadeByLaith className="absolute left-0 top-0 hidden sm:block text-left" />
          )}
          {(isCommittee || isAdmin) && (
            <div className="absolute right-0 top-0 flex flex-col items-end gap-2">
              <span className="admin-chip rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest">
                {isAdmin ? "Admin" : isCommitteeHead ? "رئيس اللجنة" : "عضو في اللجنة"}
              </span>
              {canManageMembers && (
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to="/committee/manage-team"
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
                  >
                    <UsersRound size={13} /> Manage team
                  </Link>
                  <Link
                    to="/admin/committee-log"
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
                  >
                    <History size={13} /> Log
                  </Link>
                </div>
              )}
            </div>
          )}
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-[color:var(--gold-ink)]">
            <span className="h-px w-8 bg-[color:var(--gold)]" />
            Free Resources
            <span className="h-px w-8 bg-[color:var(--gold)]" />
          </span>
          <h1
            dir="rtl"
            lang="ar"
            className="mt-5 text-4xl font-extrabold leading-tight text-foreground md:text-6xl"
            style={{ fontFamily: "'Tajawal','Inter',system-ui,sans-serif", letterSpacing: 0 }}
          >
            لجنة الطب والجراحة
          </h1>
          <p className="mt-3 text-xl font-semibold text-primary sm:text-2xl md:text-3xl" style={{ fontFamily: "var(--font-heading)" }}>
            Medical and Surgical Committee
          </p>
          <p className="mt-3 text-base md:text-lg text-muted-foreground max-w-2xl mx-auto">
            Pick your year to explore subjects, books and resources curated by senior students.
          </p>
          <div className="mt-7 flex justify-center">
            <VersionSwitch variant="hero" />
          </div>
          {canManageYears && (
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={() => setAdding(true)}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
              >
                <Plus size={16} /> Add year
              </button>
              <BackupButtons />
            </div>
          )}

          <div className="mt-7 flex justify-center">
            <Link
              to="/committee/team"
              className="group inline-flex flex-col items-center rounded-2xl bg-[color:var(--primary-soft)]/60 px-7 py-3 leading-tight transition-all duration-300 hover:bg-primary hover:shadow-[0_22px_40px_-22px_rgba(15,27,61,0.65)]"
            >
              <span className="text-xs font-black uppercase tracking-[0.2em] text-primary transition-colors group-hover:text-[color:var(--gold)]">
                Staff Team
              </span>
              <span
                dir="rtl"
                lang="ar"
                className="mt-0.5 text-base font-bold text-foreground transition-colors group-hover:text-white"
                style={{ fontFamily: "'Tajawal','Inter',system-ui,sans-serif" }}
              >
                لجنة الطب والجراحة
              </span>
            </Link>
          </div>
        </header>


        <StudyPlanBanner canManage={canManage} />

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-28 rounded-xl bg-card animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {years?.map((y) => {
              return (
                <div key={y.id} className="relative group">
                  <ClosedWrap info={y} canManage={canManage}>
                  {guest ? (
                  <button
                    type="button"
                    onClick={() => setGateOpen(true)}
                    className="year-tile w-full text-left"
                  >
                    <YearTileBody y={y} />
                  </button>
                  ) : (
                  <Link
                    to="/committee/$year"
                    params={{ year: String(y.year_number) }}
                    search={{ sem: undefined, mod: undefined }}
                    onMouseEnter={() => qc.prefetchQuery(committeeYearQuery(y.year_number))}
                    onTouchStart={() => qc.prefetchQuery(committeeYearQuery(y.year_number))}
                    className="year-tile"
                  >
                    <YearTileBody y={y} />
                  </Link>
                  )}
                  </ClosedWrap>
                  {canManageYears && (
                    <div className="absolute top-2 right-2 flex gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity z-40">
                      <button
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setEditing(y); }}
                        className="grid place-items-center h-8 w-8 rounded-md border border-border bg-background text-muted-foreground hover:text-foreground hover:bg-muted"
                        aria-label="Edit year"
                        type="button"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); del(y); }}
                        className="grid place-items-center h-8 w-8 rounded-md border border-border bg-background text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        aria-label="Delete year"
                        type="button"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-12">
          <TelegramQrCard canManage={canManage} />
        </div>
      </main>


      {(adding || editing) && (
        <YearForm
          year={editing}
          existing={years ?? []}
          onClose={() => { setAdding(false); setEditing(null); }}
          onSaved={() => {
            setAdding(false);
            setEditing(null);
            qc.invalidateQueries({ queryKey: ["committee-years"] });
          }}
        />
      )}

      {gateOpen && <MembersOnlyDialog onClose={() => setGateOpen(false)} />}
    </div>
  );
}

function MembersOnlyDialog({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-border bg-card p-7 text-center shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
          <LockIcon size={24} />
        </div>
        <h2 className="text-xl font-black tracking-tight text-foreground">
          Friendly reminder
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          لجنة الطب والجراحة library is available for members only. Sign in to open this
          year and browse subjects, files and videos.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground hover:opacity-90"
          >
            <LogIn size={16} /> Log in
          </Link>
          <Link
            to="/register"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-border px-5 py-3 text-sm font-bold text-foreground hover:bg-muted"
          >
            <UserPlus size={16} /> Create account
          </Link>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="mt-4 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          Maybe later
        </button>
      </div>
    </div>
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
  const [num, setNum] = useState<number>(year?.year_number ?? (Math.max(-1, ...existing.map((e) => e.year_number)) + 1));
  const [icon, setIcon] = useState(year?.icon_key ?? "graduation-cap");
  const [saving, setSaving] = useState(false);
  const [closed, setClosed] = useState(closedDefaults(year));

  async function save() {
    if (!name.trim()) return toast.error("Name required");
    setSaving(true);
    const payload = { display_name: name.trim(), year_number: num, icon_key: icon, ...closedPayload(closed) };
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
      <Field label="Name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Year 1" /></Field>
      <Field label="Year number (0 = Preparation)"><input type="number" min={0} max={7} className={inputCls} value={num} onChange={(e) => setNum(Number(e.target.value))} /></Field>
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

function IconPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="grid grid-cols-7 gap-1.5 p-2 border border-slate-200 rounded-lg max-h-40 overflow-y-auto">
      {ICON_KEYS.map((k) => {
        const I = iconOf(k);
        const active = value === k;
        return (
          <button
            key={k}
            onClick={() => onChange(k)}
            type="button"
            className={`grid place-items-center h-10 w-10 rounded-lg transition-all ${active ? "text-white shadow-md" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}
            style={undefined}
            title={k}
          >
            <I size={16} />
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- Study plan banner ---------------- */

function StudyPlanBanner({ canManage: _canManage }: { canManage: boolean }) {
  return (
    <div className="relative mb-8">
      <Link
        to="/committee/study-plan"
        className="on-dark-panel group relative block overflow-hidden rounded-2xl p-6 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_28px_50px_-28px_rgba(11,27,54,0.8)] sm:p-7"
        style={{ background: "linear-gradient(135deg, var(--navy-deep) 0%, var(--navy) 100%)" }}
      >
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[color:var(--gold)] to-transparent" />
        <div className="flex items-center gap-5">
          <MapIcon size={30} strokeWidth={1.5} className="hidden shrink-0 text-[color:var(--gold)] sm:block" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xl font-semibold text-white sm:text-2xl" style={{ fontFamily: "var(--font-heading)" }}>
              Medicine study plan
            </div>
            <p className="mt-1 line-clamp-2 text-sm text-white/70">
              From Zero course to Sixth course — every subject, semester and exam type
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[color:var(--gold)] px-5 py-2.5 text-sm font-semibold text-[color:var(--gold-foreground)] transition-transform duration-300 group-hover:translate-x-0.5">
            Open plan
            <ArrowRight size={16} strokeWidth={2.2} />
          </span>
        </div>
      </Link>
    </div>
  );
}

/** One year: a large serif numeral does the work of the label, so the tile reads at a glance. */
function YearTileBody({ y }: { y: { year_number: number; display_name: string } }) {
  const prep = y.year_number === 0;
  return (
    <>
      <span
        aria-hidden="true"
        className="year-tile__num"
        style={{ fontFamily: "var(--font-heading)" }}
      >
        {y.year_number}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[17px] font-semibold text-foreground">{y.display_name}</span>
        <span className="mt-0.5 block text-xs text-muted-foreground">{prep ? "Preparation year" : `Year ${y.year_number}`}</span>
      </span>
      <ArrowRight size={18} strokeWidth={2} className="year-tile__arrow shrink-0" />
    </>
  );
}