/**
 * Deletes the questions of the given topics a few at a time. One delete for a whole section keeps the database busy for
 * so long that the site stops answering for everyone; small steps let other requests through in between.
 * Stops at the first problem, so what is left can be deleted by trying again.
 */
export async function deleteQuestionsInSteps(
  db: any,
  subjectIds: string[],
  onProgress?: (deleted: number, total: number) => void,
  step = 20,
): Promise<number> {
  if (!subjectIds.length) return 0;
  const { count, error: countErr } = await db
    .from("questions")
    .select("id", { count: "exact", head: true })
    .in("subject_id", subjectIds);
  if (countErr) throw new Error(countErr.message);
  const total = count ?? 0;
  let deleted = 0;
  onProgress?.(0, total);
  for (;;) {
    const { data: next, error } = await db
      .from("questions")
      .select("id")
      .in("subject_id", subjectIds)
      .limit(step);
    if (error) throw new Error(error.message);
    if (!next?.length) return deleted;
    const { data: gone, error: delErr } = await db
      .from("questions")
      .delete()
      .in(
        "id",
        next.map((q: any) => q.id),
      )
      .select("id");
    if (delErr) throw new Error(delErr.message);
    // a blocked delete raises no error, it just removes nothing: stop instead of looping forever
    if (!gone?.length) throw new Error("Nothing was deleted: you may not have permission.");
    deleted += gone.length;
    onProgress?.(deleted, Math.max(total, deleted));
  }
}
