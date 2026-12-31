import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, History, Loader2, Search, UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { CommitteeShell, Note, Way } from "@/components/committee/parts";
import { useCommitteeRole } from "@/hooks/useCommitteeRole";
import { guardRedirect } from "@/lib/guard-redirect";
import { supabase } from "@/integrations/supabase/client";
import { CommitteeVisibilityAdminToolbar } from "@/components/committee/CommitteeRecruitmentBanner";
import {
  getCommitteeRecruitmentSettings,
  DEFAULT_RECRUITMENT_SETTINGS,
  type CommitteeRecruitmentSettings,
} from "@/lib/committee-recruitment.functions";

export const Route = createFileRoute("/committee/manage-team")({
  head: () => ({
    meta: [
      { title: "Committee team — AquaQBank" },
      {
        name: "description",
        content: "Add or remove members of the Medicine and Surgery Committee.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ManageTeamPage,
});

type Row = {
  user_id: string;
  username: string | null;
  full_name: string | null;
  email: string | null;
  is_head: boolean;
};
type Hit = { id: string; username: string; full_name: string; email: string };

function ManageTeamPage() {
  const { canManageMembers, isAdmin, loading } = useCommitteeRole();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const debounceRef = useRef<number | null>(null);

  const { data: recruitmentData } = useQuery({
    queryKey: ["committee-recruitment-settings"],
    queryFn: () => getCommitteeRecruitmentSettings(),
    staleTime: 10 * 1000,
  });
  const [localSettings, setLocalSettings] = useState<CommitteeRecruitmentSettings | null>(null);
  const settings: CommitteeRecruitmentSettings =
    localSettings || recruitmentData || DEFAULT_RECRUITMENT_SETTINGS;

  useEffect(() => {
    // Only decide access once roles are actually known, otherwise a head is
    // sent home during the first render.
    if (!loading && !canManageMembers) guardRedirect(navigate);
  }, [loading, canManageMembers, navigate]);

  const {
    data: members,
    error: listError,
    isLoading: listLoading,
  } = useQuery({
    enabled: canManageMembers,
    queryKey: ["committee-team"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("committee_team_list");
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  // Live user search — typing two letters lists everyone who matches.
  useEffect(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    const q = query.trim();
    if (q.length < 2) {
      setHits([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    debounceRef.current = window.setTimeout(async () => {
      const { data, error } = await (supabase.rpc as any)("head_search_users", { _query: q });
      setSearching(false);
      if (error) {
        setHits([]);
        return;
      }
      const already = new Set((members ?? []).map((m) => m.user_id));
      setHits(((data ?? []) as Hit[]).filter((h) => !already.has(h.id)));
    }, 220);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [query, members]);

  if (loading || !canManageMembers) return <CommitteeShell>{null}</CommitteeShell>;

  async function add(hit: Hit) {
    setBusy(true);
    const { error } = await (supabase.rpc as any)("head_set_committee_role", {
      _user_id: hit.id,
      _grant: true,
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    setQuery("");
    setHits([]);
    setOpen(false);
    qc.invalidateQueries({ queryKey: ["committee-team"] });
    toast.success(`${hit.username || hit.full_name} added to the committee`);
  }

  async function remove(row: Row) {
    if (!confirm(`Remove ${row.username || row.full_name} from the committee?`)) return;
    const { error } = await (supabase.rpc as any)("committee_team_remove", {
      _user_id: row.user_id,
    });
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["committee-team"] });
    toast.success("Removed");
  }

  return (
    <CommitteeShell>
      <Way
        end={
          <Link to="/admin/committee-log" className="cm-btn">
            <History size={17} aria-hidden="true" /> Committee change log
          </Link>
        }
      >
        <Link to="/committee" search={{ keep: true }} className="cm-back">
          <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
          All years
        </Link>
      </Way>
      <header className="cm-head cm-head-plain">
        <div>
          <h1>Committee team</h1>
          <p>
            Add or remove members of the Medicine and Surgery Committee, and choose whether students
            see the team.
          </p>
        </div>
      </header>

      <CommitteeVisibilityAdminToolbar
        settings={settings}
        onUpdated={(newS) => {
          setLocalSettings(newS);
          qc.invalidateQueries({ queryKey: ["committee-recruitment-settings"] });
        }}
      />

      <div className="cm-find">
        <div className="cm-search">
          <Search size={19} strokeWidth={2} aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="Search by username, full name or email"
            aria-label="Search by username, full name or email"
          />
          {(searching || busy) && <Loader2 size={19} className="animate-spin" aria-hidden="true" />}
        </div>
        <p className="cm-small">Type at least 2 letters, then pick a student to add them.</p>

        {open && hits.length > 0 && (
          <div className="cm-hits">
            {hits.map((h) => (
              <button key={h.id} type="button" disabled={busy} onClick={() => add(h)}>
                <span>
                  <b>{h.username || h.full_name || h.email}</b>
                  <small>{[h.full_name, h.email].filter(Boolean).join(", ")}</small>
                </span>
                <UserPlus size={20} aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
        {open && query.trim().length >= 2 && !searching && hits.length === 0 && (
          <p className="cm-hits">No users matched.</p>
        )}
      </div>

      {listError && (
        <p className="cm-error">Could not load the team: {(listError as Error).message}</p>
      )}

      {!listLoading && !listError && (members ?? []).length === 0 ? (
        <Note title="No committee members yet." />
      ) : (
        <ul className="cm-plan">
          {(members ?? []).map((m) => (
            <li key={m.user_id}>
              <div>
                <b>{m.full_name || m.username}</b>
                <small>{[m.username, m.email].filter(Boolean).join(", ")}</small>
              </div>
              {m.is_head && <span className="cm-tag">Head</span>}
              {(!m.is_head || isAdmin) && (
                <button type="button" onClick={() => remove(m)} className="cm-btn">
                  <UserMinus size={17} aria-hidden="true" /> Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </CommitteeShell>
  );
}
