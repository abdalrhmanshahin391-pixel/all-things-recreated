/**
 * The photographs of the home page, in /public/photos. The repository and the site are public, so a
 * picture goes in here only when the team may use it.
 * A slot with no photograph still looks finished: the page shows its plain version.
 */
export type HomePhoto = {
  src: string;
  srcSet?: string;
  width: number;
  height: number;
  alt: { en: string; ar: string };
  /** Which part stays in view when the picture is cut to its place (CSS object-position). */
  focus?: string;
  /** Shown on the picture when its owner asks for it. */
  credit?: string;
};

/**
 * The home page's first screen: a night of studying above a city, taken by a friend of the team and
 * given to it (31 Dec 2026). Only darkened and toned; `phone` is its left side, for a tall screen.
 */
export const NIGHT_PHOTO: HomePhoto & { phone: string } = {
  src: "/photos/night-desk-2000.webp",
  srcSet: "/photos/night-desk-1200.webp 1200w, /photos/night-desk-2000.webp 2000w",
  phone: "/photos/night-desk-phone.webp",
  width: 2000,
  height: 1116,
  alt: { en: "", ar: "" },
};

/** An operating room, behind the words about who writes the questions. Chosen by the team (1 Jan 2027). */
export const MAKERS_PHOTO: HomePhoto = {
  src: "/photos/operating-room.webp",
  width: 1860,
  height: 1233,
  alt: { en: "", ar: "" },
};

/** One per university, by the slug in its address (/u/slug). */
export const UNIVERSITY_PHOTOS: Record<string, HomePhoto | undefined> = {
  ysmu: {
    src: "/photos/ysmu.webp",
    width: 1400,
    height: 933,
    alt: { en: "", ar: "" },
    focus: "30% 50%",
  },
};

/**
 * A picture for a university's card and the top of its page, used in place of the one set in the
 * admin. Take a line out to go back to the admin's. YSMU: Republic Square, Yerevan, chosen by the
 * team (1 Jan 2027); its street and sky are trimmed. JUST: the university from one of its windows,
 * chosen by the team the same day and enlarged to twice its size.
 */
export const UNIVERSITY_COVERS: Record<string, string | undefined> = {
  ysmu: "/photos/yerevan-republic-square.webp",
  "just-university": "/photos/just.webp",
};

/**
 * A picture for a course, used in place of the cover set in the admin. It goes by the cover it
 * replaces (its file in course-images), so a new cover set in the admin shows at once. All were
 * chosen by the team (1 Jan 2027). `focus` matters on a phone, where the picture is tall and narrow.
 */
export const COURSE_PHOTOS: Record<string, { src: string; focus: string } | undefined> = {
  // Zero Course: Biology, Physics, Chemistry
  "813bb658-3c06-45e3-9e5d-0e9e7f59b6fd/1793138583283.webp": {
    src: "/photos/courses/biology.webp",
    focus: "44% 50%",
  },
  "f0425230-5bce-4134-acb3-b9e139d68ea3/1793138521178.webp": {
    src: "/photos/courses/physics.webp",
    focus: "60% 40%",
  },
  "7ceae314-7b1b-46fe-aef6-694f0fa7955c/1793138645433.webp": {
    src: "/photos/courses/chemistry.webp",
    focus: "47% 60%",
  },
  // Year 1: Latin, Human Anatomy, Medical Biology, Medical Chemistry
  "71870201-9d44-4a61-b018-ccb8323bc772/1793138711243.webp": {
    src: "/photos/courses/latin.webp",
    focus: "100% 76%",
  },
  "bbb9cc34-8202-4a82-abf4-09ebd46f355b/1793138383993.webp": {
    src: "/photos/courses/human-anatomy.webp",
    focus: "55% 66%",
  },
  "7633b575-656a-449a-8e11-8d057f22b46a/1793138799633.webp": {
    src: "/photos/courses/medical-biology.webp",
    focus: "45% 50%",
  },
  "b0d78551-2b2a-4ca3-bab2-5b97c84fa2ee/1793134504344.webp": {
    src: "/photos/courses/medical-chemistry.webp",
    focus: "73% 60%",
  },
  // Year 2: Human Anatomy, Clinical Anatomy, Physiology-1, Histology, Biochemistry, Psychology
  "b499b1b7-ac3f-488b-9a20-907aaca5cbde/1793394025772.webp": {
    src: "/photos/courses/human-anatomy-2.webp",
    focus: "24% 90%",
  },
  "4126c71c-ef14-43d9-b501-ed6215fa93d4/1794651158243.webp": {
    src: "/photos/courses/clinical-anatomy.webp",
    focus: "50% 30%",
  },
  "c9183108-9512-4f34-a71f-13ce197443e1/1793394004525.webp": {
    src: "/photos/courses/physiology-1.webp",
    focus: "63% 90%",
  },
  "9e87d03e-afbb-4403-a233-e9a5b0b3ca53/1793393994954.webp": {
    src: "/photos/courses/histology.webp",
    focus: "50% 50%",
  },
  "15c313a1-fd0c-44e3-a5c7-c42b06a86640/1793394063029.webp": {
    src: "/photos/courses/biochemistry.webp",
    focus: "66% 60%",
  },
  "24e022ef-12a8-4feb-9d57-d0ef3399421f/1794650587191.webp": {
    src: "/photos/courses/psychology.webp",
    focus: "47% 30%",
  },
  // Year 3
  "b1bb50d0-5a44-418d-9c6d-2646cc5883dc/1793138438586.webp": {
    src: "/photos/courses/pathophysiology.webp",
    focus: "6% 50%",
  },
  "175d9ad3-655f-47e9-af08-d5ea7b2b553c/1793394993810.webp": {
    src: "/photos/courses/pharmacology.webp",
    focus: "50% 17%",
  },
  "ef1eb867-1c00-4a00-aca2-7649f4b15eff/1793395187481.webp": {
    src: "/photos/courses/surgery-3.webp",
    focus: "90% 50%",
  },
  "7ce7fffa-b467-46e5-9f87-b0365db7a736/1793394764823.webp": {
    src: "/photos/courses/microbiology.webp",
    focus: "100% 28%",
  },
  "60e91ee1-ca7c-4bc3-9702-b8eda698eba2/1793395101290.webp": {
    src: "/photos/courses/internal-medicine-3.webp",
    focus: "92% 10%",
  },
  "c01b7f7f-c232-4517-b1fe-3ac24db0f78c/1793394134920.webp": {
    src: "/photos/courses/pathoanatomy.webp",
    focus: "62% 50%",
  },
  "009ce609-1c4b-4bbb-8988-e6d6f3587003/1797974726714.webp": {
    src: "/photos/courses/medical-law.webp",
    focus: "50% 50%",
  },
  // Year 4
  "8ecae548-74d0-4f53-9a82-f74180196d21/1794215485458.webp": {
    src: "/photos/courses/pediatrics.webp",
    focus: "58% 30%",
  },
  "0c033ebf-3883-4540-aeb0-d91479b63b07/1794215552947.webp": {
    src: "/photos/courses/epidemiology.webp",
    focus: "16% 50%",
  },
  "8ad9a128-b1ac-4432-93a8-6cbf90624f3b/1793235036637.webp": {
    src: "/photos/courses/obstetrics.webp",
    focus: "73% 20%",
  },
  "7c6a8b33-a892-485d-b86b-96a9bec89122/1794818569491.webp": {
    src: "/photos/courses/internal-medicine-4.webp",
    focus: "53% 25%",
  },
  "a5f0bf59-89d1-402c-aac7-69f15a9597f0/1794993912002.webp": {
    src: "/photos/courses/urology.webp",
    focus: "61% 50%",
  },
  // Year 5
  "00dfb7e5-fab5-4346-a375-88a8f526b985/1794820639335.webp": {
    src: "/photos/courses/communicable-diseases.webp",
    focus: "94% 10%",
  },
  "580567a0-bba5-4f28-90bf-4a4d569470b6/1793214978737.webp": {
    src: "/photos/courses/head-and-neck.webp",
    focus: "50% 60%",
  },
  "0cdb633b-9d4c-4140-929c-bc66205860c8/1793549330346.webp": {
    src: "/photos/courses/internal-medicine-5.webp",
    focus: "54% 40%",
  },
  "7031fb22-b20a-4b32-af8c-af9250277b6c/1795126854504.webp": {
    src: "/photos/courses/psychiatry.webp",
    focus: "78% 40%",
  },
  "1cb9325e-1c0f-4b49-975d-53015083f3b1/1795949039810.webp": {
    src: "/photos/courses/surgery-5.webp",
    focus: "50% 34%",
  },
  // Year 6
  "7b246b07-3566-47f3-a140-20ca8f132dcc/1793395355463.webp": {
    src: "/photos/courses/internal-medicine-6.webp",
    focus: "83% 60%",
  },
  "d336ee3b-c641-4a26-b5b3-c9d0f48fec98/1793395368963.webp": {
    src: "/photos/courses/surgery-6.webp",
    focus: "50% 62%",
  },
  "71699a8b-074b-44de-ad56-ce53524851ba/1793395454166.webp": {
    src: "/photos/courses/obgyn.webp",
    focus: "58% 50%",
  },
};

/** The team's picture for a course cover, which is a path in course-images or its full address. */
export const coursePhoto = (cover: string | null | undefined) =>
  COURSE_PHOTOS[cover?.split("/course-images/").pop() ?? ""];

/**
 * One per year of study, by the year's number, "zero" or "all": what that year puts in front of a
 * student. All seven were chosen by the team on 1 Jan 2027 and cut to one shape; where they come from
 * is not noted here, so ask before using them anywhere else.
 */
const yearPhoto = (name: string, width: number, height: number): HomePhoto => ({
  src: `/photos/years/${name}.webp`,
  width,
  height,
  alt: { en: "", ar: "" },
});
export const YEAR_PHOTOS: Record<string | number, HomePhoto | undefined> = {
  zero: yearPhoto("zero-elements", 1100, 1000),
  1: yearPhoto("1-spine", 1100, 1000),
  2: yearPhoto("2-neuron", 1100, 1000),
  3: yearPhoto("3-scan", 1100, 1000),
  4: yearPhoto("4-doctor", 1100, 1000),
  5: yearPhoto("5-monitor", 1100, 1000),
  6: yearPhoto("6-surgeon", 1100, 1000),
};
