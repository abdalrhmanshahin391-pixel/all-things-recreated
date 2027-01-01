import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCommitteeRole } from "@/hooks/useCommitteeRole";
import { useLang } from "@/components/LanguageProvider";
import { MemberCard } from "@/components/members/MemberCard";
import { MemberForm } from "@/components/members/MemberForm";
import { CommitteeShell, Note, Waiting, Way } from "@/components/committee/parts";
import { JoinTeamNote } from "@/components/committee/JoinTeamNote";
import {
  CommitteeRecruitmentCard,
  CommitteeVisibilityAdminToolbar,
} from "@/components/committee/CommitteeRecruitmentBanner";
import {
  getCommitteeRecruitmentSettings,
  DEFAULT_RECRUITMENT_SETTINGS,
  type CommitteeRecruitmentSettings,
} from "@/lib/committee-recruitment.functions";
import { membersQuery, type Member } from "@/lib/members";

export const Route = createFileRoute("/committee/team")({
  head: () => ({
    meta: [
      { title: "Staff Team — Medicine and Surgery Committee | AquaQBank" },
      {
        name: "description",
        content:
          "Meet the students behind the Medicine and Surgery Committee: the staff team that curates the free study library, year by year.",
      },
      { property: "og:title", content: "Staff Team — Medicine and Surgery Committee" },
      {
        property: "og:description",
        content: "The students who build and curate the free medical study library.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TeamPage,
});

function TeamPage() {
  const { canManageMembers: canManage } = useCommitteeRole();
  const { lang } = useLang();
  const ar = lang === "ar";
  const qc = useQueryClient();
  const { data: members, isLoading } = useQuery(membersQuery(false));
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);

  const { data: recruitmentData } = useQuery({
    queryKey: ["committee-recruitment-settings"],
    queryFn: () => getCommitteeRecruitmentSettings(),
    staleTime: 10 * 1000,
  });

  const [localSettings, setLocalSettings] = useState<CommitteeRecruitmentSettings | null>(null);
  const settings: CommitteeRecruitmentSettings =
    localSettings || recruitmentData || DEFAULT_RECRUITMENT_SETTINGS;

  const list = members ?? [];

  function refresh() {
    qc.invalidateQueries({ queryKey: ["committee-members"] });
    qc.invalidateQueries({ queryKey: ["committee-recruitment-settings"] });
  }

  async function del(m: Member) {
    if (!confirm(`Remove ${m.name_en || m.name_ar}?`)) return;
    const { error } = await (supabase.from as any)("committee_members").delete().eq("id", m.id);
    if (error) return toast.error(error.message);
    refresh();
  }

  async function move(m: Member, dir: -1 | 1) {
    const ids = list.map((x) => x.id);
    const from = ids.indexOf(m.id);
    const to = from + dir;
    if (to < 0 || to >= ids.length) return;
    ids.splice(to, 0, ids.splice(from, 1)[0]!);
    await Promise.all(
      ids.map((id, i) =>
        (supabase.from as any)("committee_members").update({ sort_order: i }).eq("id", id),
      ),
    );
    refresh();
  }

  const addButton = (
    <button type="button" onClick={() => setAdding(true)} className="cm-btn">
      <Plus size={17} aria-hidden="true" /> {ar ? "إضافة عضو" : "Add member"}
    </button>
  );
  const people = isLoading ? (
    <Waiting as="cm-shelf" n={5} />
  ) : list.length === 0 ? (
    <Note title={ar ? "لا يوجد أعضاء بعد." : "No members yet."} />
  ) : (
    <ul className="cm-people">
      {list.map((m) => (
        <li key={m.id}>
          <MemberCard
            member={m}
            ar={ar}
            canManage={canManage}
            onEdit={() => setEditing(m)}
            onDelete={() => del(m)}
            onMove={(d) => move(m, d)}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <CommitteeShell>
      <Way>
        <Link to="/committee" search={{ keep: true }} className="cm-back">
          <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
          {ar ? "لجنة الطب والجراحة" : "Medicine and Surgery Committee"}
        </Link>
      </Way>
      <header className="cm-head cm-head-plain">
        <div>
          <h1>{ar ? "فريق اللجنة" : "Staff team"}</h1>
          <p>
            {ar
              ? "الطلاب الذين يجمعون المصادر ويرتّبونها سنةً بعد سنة."
              : "The students who gather, check and organise the library, year after year."}
          </p>
        </div>
      </header>

      {canManage && (
        <CommitteeVisibilityAdminToolbar
          settings={settings}
          onUpdated={(newS) => {
            setLocalSettings(newS);
            qc.invalidateQueries({ queryKey: ["committee-recruitment-settings"] });
          }}
        />
      )}

      {settings.teamVisible ? (
        <>
          {canManage && <div className="cm-row">{addButton}</div>}
          {people}
          <JoinTeamNote />
        </>
      ) : (
        <>
          <CommitteeRecruitmentCard settings={settings} />
          {canManage && (
            <section className="cm-sec" aria-labelledby="cm-preview-title">
              <div className="cm-sec-top">
                <div>
                  <h2 id="cm-preview-title">
                    {ar ? "معاينة قائمة الأعضاء" : "Members list preview"}
                  </h2>
                  <p>
                    {ar
                      ? "خاصة بالمشرف ومخفية عن الطلاب. يمكنك الاستمرار في إضافة وتعديل وترتيب الأعضاء أثناء فترة الاختيار."
                      : "Only you see this, it is hidden from students. You can go on adding, editing and sorting members while the team is being chosen."}
                  </p>
                </div>
                {addButton}
              </div>
              {people}
            </section>
          )}
        </>
      )}

      {(adding || editing) && (
        <MemberForm
          member={editing}
          founder={false}
          nextSort={editing ? editing.sort_order : list.length}
          onClose={() => {
            setAdding(false);
            setEditing(null);
          }}
          onSaved={() => {
            setAdding(false);
            setEditing(null);
            refresh();
          }}
        />
      )}
    </CommitteeShell>
  );
}
