import { useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowDown,
  ArrowUp,
  FolderInput,
  Merge,
  MoreVertical,
  Pencil,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { EditTopicDialog, type EditSource } from "@/components/course/EditTopicDialog";
import { MergeSubjectDialog } from "@/components/course/MergeSubjectDialog";
import { MoveToCourseDialog, type MoveSource } from "@/components/course/MoveToCourseDialog";
import { useForgetStudy } from "@/components/study/room/data";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { coursePageKey, type CoursePageData, type CoursePageSubject } from "@/lib/course-page";
import { deleteQuestionsInSteps } from "@/lib/delete-in-steps";
import { reorderSections, reorderSubjects } from "@/lib/subjects.functions";

type Page = NonNullable<CoursePageData>;
type Kind = "section" | "topic";
type Doomed = { kind: Kind; id: string; name: string; topics: string[]; questions: number };

/** An admin's menu on a section or a topic of the course page. */
export type CourseTools = { menu: (kind: Kind, id: string) => ReactNode };

/** The list with one of its members a place up or down; null at either end. */
export function shifted<T extends { id: string }>(list: T[], id: string, by: -1 | 1): T[] | null {
  const from = list.findIndex((x) => x.id === id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= list.length) return null;
  const next = [...list];
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

const message = (e: unknown, other: string) => (e instanceof Error && e.message) || other;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = (name: string) => (supabase.from as any)(name);

function EditMenu({ name, children }: { name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger className="sr-more" aria-label={`Edit ${name}`} title="Edit">
        <MoreVertical size={20} aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="sr-edit-menu"
        onCloseAutoFocus={(e) => {
          // A row that changes its place makes the menu let go of the focus; that must not close it.
          if (open) e.preventDefault();
        }}
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Takes the questions away a few at a time, so the site keeps answering, then what held them. */
async function remove(x: Doomed, tell: (done: number, of: number) => void) {
  await deleteQuestionsInSteps(supabase, x.topics, tell);
  const gone = async (name: string, ids: string[]) => {
    if (!ids.length) return;
    const { data, error } = await table(name).delete().in("id", ids).select("id");
    if (error) throw new Error(error.message);
    if ((data ?? []).length !== ids.length) throw new Error("It was not deleted. Try again.");
  };
  await gone("subjects", x.topics);
  if (x.kind === "section") await gone("subject_groups", [x.id]);
}

/** Rename, put in order, merge, move and delete, for an admin. Only used when `page` is given. */
export function useCourseTools(
  courseId: string,
  userId: string | undefined,
  page: CoursePageData | undefined,
) {
  const client = useQueryClient();
  const forget = useForgetStudy(userId);
  const saveSections = useServerFn(reorderSections);
  const saveTopics = useServerFn(reorderSubjects);
  const [edit, setEdit] = useState<EditSource | null>(null);
  const [merging, setMerging] = useState<CoursePageSubject | null>(null);
  const [moving, setMoving] = useState<MoveSource | null>(null);
  const [doomed, setDoomed] = useState<Doomed | null>(null);
  const key = coursePageKey(courseId);

  const reload = () => {
    forget();
    return client.invalidateQueries({ queryKey: key });
  };

  // The new order shows at once. It is sent when the presses stop, one list after the other.
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const sending = useRef<Promise<unknown>>(Promise.resolve());
  const send = (list: string, save: () => Promise<unknown>) => {
    clearTimeout(timers.current.get(list));
    timers.current.set(
      list,
      setTimeout(() => {
        sending.current = sending.current.then(save).catch((e) => {
          toast.error(message(e, "The new order was not saved."));
          void reload();
        });
      }, 700),
    );
  };
  const shift = (kind: Kind, id: string, by: -1 | 1) => {
    const now = client.getQueryData<CoursePageData>(key);
    if (!now) return;
    if (kind === "section") {
      const groups = shifted(now.groups, id, by);
      if (!groups) return;
      client.setQueryData<Page>(key, { ...now, groups });
      send("sections", () =>
        saveSections({ data: { courseId, groupIds: groups.map((g) => g.id) } }),
      );
      return;
    }
    const groupId = now.subjects.find((s) => s.id === id)?.group_id;
    if (!groupId) return;
    const topics = shifted(
      now.subjects.filter((s) => s.group_id === groupId),
      id,
      by,
    );
    if (!topics) return;
    client.setQueryData<Page>(key, {
      ...now,
      subjects: [...now.subjects.filter((s) => s.group_id !== groupId), ...topics],
    });
    send(groupId, () => saveTopics({ data: { groupId, subjectIds: topics.map((s) => s.id) } }));
  };

  const menu = (kind: Kind, id: string) => {
    if (!page) return null;
    const topic = kind === "topic" ? page.subjects.find((s) => s.id === id) : undefined;
    const group = page.groups.find((g) => g.id === (topic?.group_id ?? id));
    if (!group || (kind === "topic" && !topic)) return null;
    const inside = page.subjects.filter((s) => s.group_id === group.id);
    const line: { id: string }[] = topic ? inside : page.groups;
    const at = line.findIndex((x) => x.id === id);
    const name = topic?.name ?? group.name;
    const held = topic ? [topic] : inside;
    const questions = held.reduce((n, s) => n + s.question_count, 0);
    const item = (
      Icon: LucideIcon,
      words: string,
      run: () => void,
      more: { off?: boolean; stay?: boolean; bad?: boolean } = {},
    ) => (
      <DropdownMenuItem
        disabled={more.off}
        data-bad={more.bad ? "" : undefined}
        onSelect={(e) => {
          // Going up or down keeps the menu open, to press it again.
          if (more.stay) e.preventDefault();
          run();
        }}
      >
        <Icon aria-hidden="true" />
        {words}
      </DropdownMenuItem>
    );
    return (
      <EditMenu name={name}>
        {item(Pencil, "Rename", () =>
          setEdit({ type: kind, id, name, specialLabel: topic?.special_label ?? null }),
        )}
        {item(ArrowUp, "Move up", () => shift(kind, id, -1), { off: at <= 0, stay: true })}
        {item(ArrowDown, "Move down", () => shift(kind, id, 1), {
          off: at === line.length - 1,
          stay: true,
        })}
        {topic && item(Merge, "Merge into another topic", () => setMerging(topic))}
        {item(
          FolderInput,
          topic ? "Move to another section or course" : "Move to another course",
          () =>
            setMoving({
              type: kind,
              id,
              name,
              sectionId: group.id,
              sectionName: group.name,
              topicCount: held.length,
              questionCount: questions,
            }),
        )}
        {item(
          Trash2,
          "Delete",
          () => setDoomed({ kind, id, name, topics: held.map((s) => s.id), questions }),
          { bad: true },
        )}
      </EditMenu>
    );
  };

  const dialogs = page ? (
    <>
      <EditTopicDialog source={edit} onClose={() => setEdit(null)} onSaved={() => void reload()} />
      <MergeSubjectDialog
        source={merging}
        groups={page.groups}
        subjects={page.subjects}
        onClose={() => setMerging(null)}
        onDone={() => void reload()}
      />
      <MoveToCourseDialog
        source={moving}
        courseId={courseId}
        onClose={() => setMoving(null)}
        onDone={(target) => {
          void reload();
          void client.invalidateQueries({ queryKey: coursePageKey(target) });
        }}
      />
      <DeleteDialog doomed={doomed} onClose={() => setDoomed(null)} onDone={reload} />
    </>
  ) : null;

  return { tools: page ? ({ menu } satisfies CourseTools) : undefined, dialogs };
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function DeleteDialog({
  doomed,
  onClose,
  onDone,
}: {
  doomed: Doomed | null;
  onClose: () => void;
  onDone: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const close = () => {
    setFailed(null);
    onClose();
  };
  const section = doomed?.kind === "section";
  return (
    <Dialog open={!!doomed} onOpenChange={(open) => !open && !busy && close()}>
      <DialogContent className="sr sr-dialog">
        <DialogTitle>{section ? "Delete this section?" : "Delete this topic?"}</DialogTitle>
        <DialogDescription>
          <b>{doomed?.name}</b>
          {doomed &&
            ` and its ${section ? `${count(doomed.topics.length, "topic")} and ` : ""}${count(doomed.questions, "question")} will be deleted for everyone, with the students' answers to them. This can't be undone.`}
        </DialogDescription>
        {failed && (
          <p role="alert" className="sr-say" data-bad="" style={{ marginTop: 16 }}>
            {failed}
          </p>
        )}
        <div className="sr-dialog-go">
          <button type="button" className="sr-btn sr-btn-quiet" disabled={!!busy} onClick={close}>
            Keep it
          </button>
          <button
            type="button"
            className="sr-btn sr-btn-bad"
            disabled={!!busy}
            onClick={async () => {
              if (!doomed) return;
              setBusy("Deleting…");
              setFailed(null);
              try {
                await remove(doomed, (n, of) => of > 0 && setBusy(`Deleting ${n} of ${of}`));
                toast.success(`"${doomed.name}" was deleted.`);
                close();
              } catch (e) {
                setFailed(
                  `${message(e, "It could not be deleted.")} What is left is still there; you can try again.`,
                );
              } finally {
                setBusy(null);
                void onDone();
              }
            }}
          >
            {busy ?? "Delete"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
