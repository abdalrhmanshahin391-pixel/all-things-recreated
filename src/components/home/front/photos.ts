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

/** The city at dusk behind the study room's first card. The home page opened with it until 31 Dec 2026. */
export const OPENING_PHOTO: HomePhoto | null = {
  src: "/photos/mother-armenia-2000.webp",
  srcSet: "/photos/mother-armenia-1000.webp 1000w, /photos/mother-armenia-2000.webp 2000w",
  width: 2000,
  height: 1333,
  alt: {
    en: "The Mother Armenia statue above Yerevan at dusk, with Mount Ararat on the horizon",
    ar: "تمثال أم أرمينيا فوق يريفان عند الغروب، وجبل أرارات في الأفق",
  },
};

/** The same city without the statue, behind the words about who writes the questions. */
export const CITY_PHOTO: HomePhoto = {
  src: "/photos/yerevan-dusk.webp",
  width: 1546,
  height: 1261,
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
 * One per year of study, by the year's number, "zero" or "all": what that year puts in front of a
 * student. All seven are free of rights (CC0 or public domain), so no credit is owed. Sources:
 * zero: test tubes, Sgt. Aaron Ellerman, U.S. Army. 1: normal chest X-ray, Mikael Haggstrom.
 * 2: skin under the microscope, Kilbad. 3: immunostained tissue, CMMI (scikit-image sample).
 * 4: stethoscope, Darko Stojanovic. 5: retina, scikit-image sample from Wikimedia.
 * 6: operating room, Stephane Belcher, U.S. Navy.
 */
const yearPhoto = (name: string, width: number, height: number): HomePhoto => ({
  src: `/photos/years/${name}.webp`,
  width,
  height,
  alt: { en: "", ar: "" },
});
export const YEAR_PHOTOS: Record<string | number, HomePhoto | undefined> = {
  zero: yearPhoto("zero", 840, 764),
  1: yearPhoto("1", 804, 731),
  2: yearPhoto("2", 840, 764),
  3: yearPhoto("3", 512, 465),
  4: yearPhoto("4", 790, 718),
  5: yearPhoto("5", 840, 764),
  6: yearPhoto("6", 840, 764),
};
