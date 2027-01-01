import { COURSE_PHOTOS } from "@/components/home/front/photos";

/*
 * The picture of a subject in the library is the one of its course in the question bank, on the AQUA
 * side and the University side alike. Subjects are found by name, since a subject is not tied to a
 * course in the database. A new picture: put the file in /public/photos/courses and add its name here.
 */

/** The subject's name, and its file for every year or for each year it differs in (0 is the Zero Course). */
const FILES: Record<string, string | Record<number, string> | undefined> = {
  __proto__: null as never,
  biology: "biology",
  physics: "physics",
  chemistry: "chemistry",
  nursing: "nursing",
  "nursing english": "nursing",
  "practical skills": "practical-skills",
  "history of armenia": "history-of-armenia",
  "history of medicine": "history-of-medicine",
  "clinical sexology": "clinical-sexology",
  cardiology: "cardiology",
  pulmonology: "pulmonology",
  hematology: "hematology",
  "medical genetics": "medical-genetics",
  phthysiatry: "phthysiatry",
  "cardiac surgery": "cardiac-surgery",
  "vascular surgery": "vascular-surgery",
  ophthalmology: "ophthalmology",
  "ent diseases": "ent-diseases",
  "allergology and clinical immunology": "allergology-and-clinical-immunology",
  dermatology: "dermatology",
  rheumatology: "rheumatology",
  git: "git",
  nephrology: "nephrology",
  "extra for osce": "extra-for-osce",
  hygiene: "hygiene",
  // as one of the two is written in the library
  hygeiene: "hygiene",
  latin: "latin",
  "human anatomy": { 1: "human-anatomy", 2: "human-anatomy-2" },
  "medical biology": "medical-biology",
  "medical chemistry": "medical-chemistry",
  "clinical anatomy": "clinical-anatomy",
  physiology: "physiology-1",
  histology: "histology",
  biochemistry: "biochemistry",
  psychology: "psychology",
  pathophysiology: "pathophysiology",
  pathoanatomy: "pathoanatomy",
  pharmacology: "pharmacology",
  microbiology: "microbiology",
  "medical law": "medical-law",
  surgery: { 3: "surgery-3", 5: "surgery-5", 6: "surgery-6" },
  "internal medicine": {
    3: "internal-medicine-3",
    4: "internal-medicine-4",
    5: "internal-medicine-5",
    6: "internal-medicine-6",
  },
  pediatrics: "pediatrics",
  "public health": "public-health",
  epidemiology: "epidemiology",
  "public health and epidemiology": "epidemiology",
  obstetrics: "obstetrics",
  "urology and andrology": "urology",
  psychiatry: "psychiatry",
  "infectious disease": "communicable-diseases",
  "infectious diseases": "communicable-diseases",
  "communicable diseases": "communicable-diseases",
  "head and neck diseases": "head-and-neck",
  "head and neck surgery": "head-and-neck",
  "obs and gyn": "obgyn",
  "obg and gyn": "obgyn",
};

const FOCUS = new Map(
  Object.values(COURSE_PHOTOS).map((photo) => [photo?.src ?? "", photo?.focus ?? "50% 50%"]),
);
// Subjects with no course in the question bank; their pictures were chosen by the team (1 Jan 2027).
FOCUS.set("/photos/courses/nursing.webp", "50% 0%");
FOCUS.set("/photos/courses/practical-skills.webp", "14% 50%");
FOCUS.set("/photos/courses/history-of-armenia.webp", "50% 38%");
FOCUS.set("/photos/courses/history-of-medicine.webp", "16% 50%");
FOCUS.set("/photos/courses/clinical-sexology.webp", "50% 60%");
FOCUS.set("/photos/courses/cardiology.webp", "50% 38%");
FOCUS.set("/photos/courses/pulmonology.webp", "4% 50%");
FOCUS.set("/photos/courses/hematology.webp", "55% 50%");
FOCUS.set("/photos/courses/hygiene.webp", "22% 50%");
FOCUS.set("/photos/courses/extra-for-osce.webp", "50% 60%");
FOCUS.set("/photos/courses/nephrology.webp", "50% 55%");
FOCUS.set("/photos/courses/git.webp", "50% 60%");
FOCUS.set("/photos/courses/rheumatology.webp", "50% 50%");
FOCUS.set("/photos/courses/dermatology.webp", "38% 50%");
FOCUS.set("/photos/courses/allergology-and-clinical-immunology.webp", "50% 80%");
FOCUS.set("/photos/courses/ent-diseases.webp", "50% 37%");
FOCUS.set("/photos/courses/ophthalmology.webp", "3% 50%");
FOCUS.set("/photos/courses/vascular-surgery.webp", "50% 50%");
FOCUS.set("/photos/courses/cardiac-surgery.webp", "50% 45%");
FOCUS.set("/photos/courses/phthysiatry.webp", "12% 50%");
FOCUS.set("/photos/courses/public-health.webp", "37% 50%");
FOCUS.set("/photos/courses/medical-genetics.webp", "50% 60%");

/** "OBS&GYN" and "Obs & Gyn" are one name, and so are "Infectious Disease II" and "Infectious Disease". */
const plain = (name: string) =>
  name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/ (i|ii|iii)$/, "");

export function subjectPhoto(
  name: string,
  year: number,
): { src: string; focus: string } | undefined {
  const found = FILES[plain(name)];
  const file =
    typeof found === "string"
      ? found
      : found && (found[year] ?? found[Number(Object.keys(found)[0])]);
  if (!file) return undefined;
  const src = `/photos/courses/${file}.webp`;
  return { src, focus: FOCUS.get(src) ?? "50% 50%" };
}
