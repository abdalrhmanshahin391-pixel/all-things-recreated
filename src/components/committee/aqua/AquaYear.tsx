import { Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { committeeSubjectQuery, committeeYearQuery } from "@/lib/committee-queries";
import { useCommitteeRole } from "@/hooks/useCommitteeRole";
import { AQUA_MIGRATION, aquaCountsQuery } from "@/lib/committee-aqua";
import { BackToYears } from "@/components/committee/BackToYears";
import { SubjectPicture } from "@/components/committee/SubjectPicture";
import { SubjectTag } from "@/components/committee/SubjectTag";
import {
  BookFace,
  CommitteeShell,
  count,
  listed,
  Note,
  ShelfFace,
  Tools,
  Waiting,
  Way,
  yearLine,
  YearTop,
} from "@/components/committee/parts";
import { AquaCard, AquaSetupNotice, OpenToggle } from "@/components/committee/aqua/AquaParts";
import { VersionSwitch } from "@/components/committee/aqua/VersionSwitch";
import { useAquaOpen } from "@/components/committee/aqua/useAquaOpen";

type YearRow = { id: string; display_name: string; year_number: number; icon_key: string };
type Semester = { id: string; year_id: string; name: string; number: number; sort_order: number };
type Module = {
  id: string;
  semester_id: string;
  name: string;
  icon_key: string;
  sort_order: number;
};
type Subject = {
  id: string;
  year_id: string;
  semester_id: string | null;
  module_id: string | null;
  name: string;
  icon_key: string;
  image_url: string | null;
  sort_order: number;
  tag_label?: string | null;
  tag_color?: string | null;
};

/** A year (with its semesters, modules and subjects) in the AQUA version. */
export function AquaYearPage({
  year,
  sem,
  mod,
  onSemester,
  onModule,
}: {
  year: string;
  sem?: string;
  mod?: string;
  onSemester: (id: string | undefined) => void;
  onModule: (id: string | undefined) => void;
}) {
  const { canManage, canManageMembers, isAdmin } = useCommitteeRole();
  const qc = useQueryClient();
  const aqua = useAquaOpen();
  const { data, isLoading } = useQuery({
    ...committeeYearQuery(year),
    placeholderData: keepPreviousData,
  });
  const { data: counts } = useQuery(aquaCountsQuery);

  const yearRow = data?.year as YearRow | null | undefined;
  const yearNumber = yearRow?.year_number ?? Number(year);
  const usesSemesters = yearNumber >= 1 && yearNumber <= 6;
  const semesters = (data?.semesters ?? []) as Semester[];
  const modules = (data?.modules ?? []) as Module[];
  const subjects = (data?.subjects ?? []) as Subject[];

  const activeSemester = usesSemesters ? (semesters.find((s) => s.id === sem) ?? null) : null;
  const showSemesterGrid = usesSemesters && !activeSemester;
  const semesterModules = modules.filter((m) => m.semester_id === activeSemester?.id);
  const activeModule = activeSemester ? (semesterModules.find((m) => m.id === mod) ?? null) : null;
  const semesterSubjects = subjects.filter((s) =>
    usesSemesters ? s.semester_id === activeSemester?.id : true,
  );
  const visibleSubjects = activeModule
    ? semesterSubjects.filter((s) => s.module_id === activeModule.id)
    : usesSemesters && activeSemester
      ? semesterSubjects.filter((s) => !s.module_id)
      : semesterSubjects;

  const yearOpen = yearRow ? aqua.isOpen("year", yearRow.id) : false;
  const semOpen = activeSemester ? aqua.isOpen("semester", activeSemester.id) : true;
  const modOpen = activeModule ? aqua.isOpen("module", activeModule.id) : true;
  // students cannot enter a closed year / semester / module, even by typing the address
  const blocked = !canManage && !(yearOpen && semOpen && modOpen);

  const ancestorsOfSemester = yearRow ? [{ type: "year" as const, id: yearRow.id }] : [];
  const ancestorsOfModule = [
    ...(activeSemester ? [{ type: "semester" as const, id: activeSemester.id }] : []),
    ...ancestorsOfSemester,
  ];

  const here = activeModule
    ? { type: "module" as const, id: activeModule.id, open: modOpen, ancestors: ancestorsOfModule }
    : activeSemester
      ? {
          type: "semester" as const,
          id: activeSemester.id,
          open: semOpen,
          ancestors: ancestorsOfSemester,
        }
      : yearRow
        ? { type: "year" as const, id: yearRow.id, open: yearOpen, ancestors: [] }
        : null;
  const canToggleHere = here ? (here.type === "year" ? canManageMembers : canManage) : false;

  const yearName = yearRow?.display_name ?? "";
  const top = activeModule
    ? {
        title: activeModule.name,
        text: listed(yearName, activeSemester?.name, count(visibleSubjects.length, "subject")),
      }
    : activeSemester
      ? {
          title: activeSemester.name,
          text: listed(yearName, count(semesterSubjects.length, "subject")),
        }
      : {
          title: yearName,
          text: listed(
            yearLine(yearNumber),
            showSemesterGrid
              ? count(semesters.length, "semester")
              : count(visibleSubjects.length, "subject"),
          ),
        };
  const lightsOf = (own: Subject[]) => own.map((x) => aqua.isOpen("subject", x.id));

  return (
    <CommitteeShell side="aqua">
      <Way end={<VersionSwitch />}>
        {activeModule ? (
          <button type="button" onClick={() => onModule(undefined)} className="cm-back">
            <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
            {activeSemester?.name ?? "Semester"}
          </button>
        ) : activeSemester ? (
          <button type="button" onClick={() => onSemester(undefined)} className="cm-back">
            <ArrowLeft size={19} strokeWidth={2.4} aria-hidden="true" />
            All semesters
          </button>
        ) : (
          <BackToYears />
        )}
      </Way>

      {yearRow && <YearTop number={yearNumber} title={top.title} text={top.text} />}

      {canManage && here && (
        <Tools>
          {canToggleHere && (
            <OpenToggle
              open={here.open}
              busy={aqua.busy(here.type, here.id)}
              onToggle={() =>
                aqua.toggle({ type: here.type, id: here.id }, here.ancestors, !here.open)
              }
            />
          )}
          {!here.open && (
            <p>
              This section is coming soon for students. Only the committee can see it until you open
              it.
            </p>
          )}
        </Tools>
      )}
      {aqua.state?.missingTable && canManage && <AquaSetupNotice migration={AQUA_MIGRATION} />}

      {blocked ? (
        <Note
          closed
          title="Coming soon"
          text="The AQUA summaries for this section are on the way."
        />
      ) : isLoading ? (
        <Waiting as="cm-shelf" n={5} />
      ) : showSemesterGrid ? (
        semesters.length === 0 ? (
          <Note title="No semesters in this year yet." />
        ) : (
          <ul className="cm-parts">
            {semesters.map((s) => {
              const own = subjects.filter((x) => x.semester_id === s.id);
              const open = aqua.isOpen("semester", s.id);
              const lights = lightsOf(own);
              return (
                <li key={s.id} data-off={!open || undefined}>
                  <AquaCard
                    open={open}
                    canManage={canManage}
                    onToggle={() =>
                      aqua.toggle({ type: "semester", id: s.id }, ancestorsOfSemester, !open)
                    }
                    toggling={aqua.busy("semester", s.id)}
                    link={(face) => (
                      <button type="button" onClick={() => onSemester(s.id)} className="cm-part">
                        {face}
                      </button>
                    )}
                  >
                    <ShelfFace
                      title={s.name}
                      text={listed(
                        count(own.length, "subject"),
                        open ? `${lights.filter(Boolean).length} open` : "coming soon",
                      )}
                      lights={lights.map((on) => on && open)}
                    />
                  </AquaCard>
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <>
          {activeSemester && !activeModule && semesterModules.length > 0 && (
            <section className="cm-sec" aria-labelledby="cm-modules">
              <h2 id="cm-modules">Modules</h2>
              <ul className="cm-parts">
                {semesterModules.map((m) => {
                  const own = semesterSubjects.filter((x) => x.module_id === m.id);
                  const open = aqua.isOpen("module", m.id);
                  return (
                    <li key={m.id} data-off={!open || undefined}>
                      <AquaCard
                        open={open}
                        canManage={canManage}
                        onToggle={() =>
                          aqua.toggle(
                            { type: "module", id: m.id },
                            [{ type: "semester", id: activeSemester.id }, ...ancestorsOfSemester],
                            !open,
                          )
                        }
                        toggling={aqua.busy("module", m.id)}
                        link={(face) => (
                          <button type="button" onClick={() => onModule(m.id)} className="cm-part">
                            {face}
                          </button>
                        )}
                      >
                        <ShelfFace
                          title={m.name}
                          text={listed(count(own.length, "subject"), !open && "coming soon")}
                          lights={lightsOf(own).map((on) => on && open)}
                        />
                      </AquaCard>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {visibleSubjects.length === 0 ? (
            // a semester whose subjects are all in its modules has nothing missing
            !(activeSemester && !activeModule && semesterSubjects.length > 0) && (
              <Note title="No subjects here yet." />
            )
          ) : (
            <section className="cm-sec" aria-label="Subjects">
              {activeSemester && !activeModule && semesterModules.length > 0 && <h2>Subjects</h2>}
              <ul className="cm-shelf">
                {visibleSubjects.map((s) => {
                  const open = aqua.isOpen("subject", s.id);
                  const n = counts?.[s.id] ?? 0;
                  const ancestors = [
                    s.module_id ? { type: "module" as const, id: s.module_id } : null,
                    s.semester_id ? { type: "semester" as const, id: s.semester_id } : null,
                    ...ancestorsOfSemester,
                  ];
                  return (
                    <li key={s.id} data-off={!open || undefined}>
                      <AquaCard
                        open={open}
                        canManage={canManage}
                        onToggle={() =>
                          aqua.toggle({ type: "subject", id: s.id }, ancestors, !open)
                        }
                        toggling={aqua.busy("subject", s.id)}
                        link={(face) => (
                          <Link
                            to="/committee/$year/$subject"
                            params={{ year, subject: s.id }}
                            onMouseEnter={() => qc.prefetchQuery(committeeSubjectQuery(s.id))}
                            preload="intent"
                            viewTransition
                            className="cm-book-link"
                          >
                            {face}
                          </Link>
                        )}
                      >
                        <BookFace
                          id={s.id}
                          name={s.name}
                          year={yearNumber}
                          image={s.image_url}
                          icon={s.icon_key}
                          light={open}
                        >
                          <small>{open ? count(n, "summary", "summaries") : "Coming soon"}</small>
                          <SubjectTag label={s.tag_label} color={s.tag_color} />
                        </BookFace>
                      </AquaCard>
                      {isAdmin && (
                        <div className="cm-over-tools">
                          <SubjectPicture id={s.id} name={s.name} image={s.image_url} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}
    </CommitteeShell>
  );
}
