import assert from "node:assert/strict";
import { test } from "node:test";
import { driveNameFor, planRenames } from "./drive-names.ts";

test("a file is named after its title and keeps its ending", () => {
  assert.equal(driveNameFor("Cardiology Summary", "merged (3).pdf"), "Cardiology Summary.pdf");
  assert.equal(driveNameFor("Cardiology.PDF", "merged.pdf"), "Cardiology.pdf");
  assert.equal(driveNameFor(" Acid/base:  part 1 ", "x.pdf"), "Acid-base- part 1.pdf");
  assert.equal(driveNameFor("ملخص القلب", "merged"), "ملخص القلب.pdf");
  assert.equal(driveNameFor("Intro", "clip.MP4"), "Intro.mp4");
  assert.equal(driveNameFor("Dr. Ali 2.0", ""), "Dr. Ali 2.0.pdf");
  assert.ok(driveNameFor("x".repeat(400), "a.pdf").length <= 154);
});

test("only files with another name are renamed", () => {
  const plan = planRenames(
    [
      { drive_file_id: "a", title: "Heart" },
      { drive_file_id: "b", title: "Lungs" },
      { drive_file_id: "c", title: "First place" },
      { drive_file_id: "c", title: "Used twice" },
      { drive_file_id: "c", title: "Used twice" },
      { drive_file_id: "d", title: "One title" },
      { drive_file_id: "d", title: "Other title" },
      { drive_file_id: "e", title: "Someone else's" },
      { drive_file_id: "gone", title: "Not in Drive" },
      { drive_file_id: null, title: "No file" },
    ],
    [
      { id: "a", name: "merged.pdf", canRename: true },
      { id: "b", name: "Lungs.pdf", canRename: true },
      { id: "c", name: "merged (1).pdf", canRename: true },
      { id: "d", name: "Other title.pdf", canRename: true },
      { id: "e", name: "x.pdf", canRename: false },
      { id: "z", name: "not on the website.pdf", canRename: true },
    ],
  );
  assert.deepEqual(plan.renames, [
    { fileId: "a", from: "merged.pdf", to: "Heart.pdf" },
    { fileId: "c", from: "merged (1).pdf", to: "Used twice.pdf" },
  ]);
  assert.equal(plan.right, 2);
  assert.deepEqual(plan.blocked, ["Someone else's", "Not in Drive"]);
});
