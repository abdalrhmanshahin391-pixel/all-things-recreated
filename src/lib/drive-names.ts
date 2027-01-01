/**
 * Google names a download after the file's name in Drive, so a file in Drive carries the title it has
 * on the website. Plain data in, plain data out (see drive-names.test.ts).
 */

/** The title as a file name, with the ending the file already has (.pdf when it has none). */
export function driveNameFor(title: string, currentName = ""): string {
  const ending = /\.[a-z0-9]{2,5}$/i.exec(currentName.trim())?.[0].toLowerCase() ?? ".pdf";
  let name = title
    // eslint-disable-next-line no-control-regex
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  if (name.toLowerCase().endsWith(ending)) name = name.slice(0, -ending.length).trim();
  name = [...name].slice(0, 150).join("").trim();
  return `${name || "Untitled"}${ending}`;
}

export type NamedRow = { drive_file_id: string | null; title: string };
export type DriveEntry = { id: string; name: string; canRename: boolean };
export type Rename = { fileId: string; from: string; to: string };
export type RenamePlan = {
  renames: Rename[];
  /** Already named as on the website. */
  right: number;
  /** Used on the website, but not in this Drive or not ours to rename. */
  blocked: string[];
};

/**
 * What has to be renamed. One file can be used in several places: any of its titles will do, and
 * when it has none of them it gets the one used most, or else the first.
 */
export function planRenames(rows: NamedRow[], files: DriveEntry[]): RenamePlan {
  const inDrive = new Map(files.map((f) => [f.id, f]));
  const titles = new Map<string, string[]>();
  for (const r of rows) {
    if (!r.drive_file_id || !r.title.trim()) continue;
    titles.set(r.drive_file_id, [...(titles.get(r.drive_file_id) ?? []), r.title.trim()]);
  }
  const plan: RenamePlan = { renames: [], right: 0, blocked: [] };
  for (const [fileId, all] of titles) {
    const file = inDrive.get(fileId);
    if (!file?.canRename) {
      plan.blocked.push(all[0]!);
      continue;
    }
    if (all.some((t) => driveNameFor(t, file.name) === file.name)) {
      plan.right++;
      continue;
    }
    const uses = (t: string) => all.filter((x) => x === t).length;
    const title = all.reduce((best, t) => (uses(t) > uses(best) ? t : best));
    plan.renames.push({ fileId, from: file.name, to: driveNameFor(title, file.name) });
  }
  return plan;
}
