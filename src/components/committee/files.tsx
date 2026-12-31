import type { ReactNode } from "react";
import { FileText, Folder, FolderOpen, Link as LinkIcon, Video } from "lucide-react";

/** The kinds of things a section holds, said with one drawing and one word each. */
export const KINDS = {
  pdf: { icon: FileText, label: "PDF" },
  video: { icon: Video, label: "Video" },
  link: { icon: LinkIcon, label: "Link" },
  folder: { icon: Folder, label: "Folder" },
} as const;

export type Kind = keyof typeof KINDS;

export function KindIcon({ kind, open }: { kind: Kind; open?: boolean }) {
  const Icon = kind === "folder" && open ? FolderOpen : KINDS[kind].icon;
  return <Icon className="cm-kind" size={24} strokeWidth={1.7} aria-hidden="true" />;
}

/** The choice of kind at the top of the forms. */
export function KindPicker<K extends Kind>({
  kinds,
  value,
  onChange,
}: {
  kinds: readonly { k: K; hint?: string }[];
  value: K;
  onChange: (k: K) => void;
}) {
  return (
    <div className="cm-kinds">
      {kinds.map(({ k, hint }) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>
          <KindIcon kind={k} />
          <b>{KINDS[k].label}</b>
          {hint && <small>{hint}</small>}
        </button>
      ))}
    </div>
  );
}

/** One line of a list of files: what it is, its name, what can be done with it. */
export function FileLine({
  kind,
  open,
  title,
  text,
  onPress,
  children,
}: {
  kind: Kind;
  open?: boolean;
  title: string;
  text?: ReactNode;
  /** a folder opens where its name is pressed */
  onPress?: () => void;
  children?: ReactNode;
}) {
  const words = (
    <>
      <KindIcon kind={kind} open={open} />
      <span className="cm-file-words">
        <b>
          <bdi>{title}</bdi>
        </b>
        {text && <small>{text}</small>}
      </span>
    </>
  );
  return (
    <div className="cm-file">
      {onPress ? (
        <button type="button" className="cm-file-name" aria-expanded={open} onClick={onPress}>
          {words}
        </button>
      ) : (
        <div className="cm-file-name">{words}</div>
      )}
      <div className="cm-file-do">{children}</div>
    </div>
  );
}
