// Run with: bun test src/components/committee (no browser, database or package needed).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { subjectPhoto } from "./subject-photos";

const is = (name: string, year: number, file: string) =>
  assert.equal(subjectPhoto(name, year)?.src, `/photos/courses/${file}.webp`);

test("a subject has the picture of its own year's course", () => {
  is("Chemistry", 0, "chemistry");
  is("Human Anatomy", 1, "human-anatomy");
  is("Human Anatomy", 2, "human-anatomy-2");
  is("Surgery", 6, "surgery-6");
});

test("one name written in several ways is one subject", () => {
  is("OBS&GYN", 6, "obgyn");
  is("Urology and Andrology", 4, "urology");
  is("Infectious Disease II", 5, "communicable-diseases");
});

test("a year with no course of its own takes the same subject's picture from another", () => {
  is("Surgery", 4, "surgery-3");
  is("Physics", 1, "physics");
});

test("a subject with no course has the picture chosen for it", () => {
  is("Nursing (English)", 0, "nursing");
  is("Practical Skills", 1, "practical-skills");
  is("History Of Armenia", 1, "history-of-armenia");
  is("History Of Medicine", 1, "history-of-medicine");
  is("Clinical Sexology", 4, "clinical-sexology");
  is("Cardiology", 4, "cardiology");
  is("Pulmonology", 4, "pulmonology");
  is("Hematology", 4, "hematology");
  is("Hygiene", 4, "hygiene");
  is("Extra For Osce", 6, "extra-for-osce");
  is("Nephrology", 6, "nephrology");
  is("Git", 6, "git");
  is("Rheumatology", 5, "rheumatology");
  is("Dermatology", 5, "dermatology");
  is("Allergology And Clinical Immunology", 5, "allergology-and-clinical-immunology");
  is("Ent Diseases", 5, "ent-diseases");
  is("Ophthalmology", 5, "ophthalmology");
  is("Vascular Surgery", 5, "vascular-surgery");
  is("Cardiac Surgery", 5, "cardiac-surgery");
  is("Phthysiatry", 5, "phthysiatry");
  is("Public Health", 4, "public-health");
  is("Epidemiology", 4, "epidemiology");
  is("Medical Genetics", 4, "medical-genetics");
  is("Hygeiene", 4, "hygiene");
});

test("a subject with neither has none", () => {
  for (const name of ["Radiology", "Philosophy", "constructor", ""])
    assert.equal(subjectPhoto(name, 4), undefined);
});

test("every picture is in the site", () => {
  for (const name of [
    "Latin",
    "Surgery",
    "Internal Medicine",
    "Public Health",
    "Nursing (English)",
    "Practical Skills",
    "History of Armenia",
    "History of Medicine",
  ])
    for (let year = 0; year < 7; year++)
      assert.ok(existsSync(`public${subjectPhoto(name, year)?.src}`), `${name}, year ${year}`);
});
