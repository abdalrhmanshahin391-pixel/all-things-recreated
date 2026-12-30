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
 * The opening screen: a wide picture whose right side is open sky. How it is cut, and the colours of
 * the sky that goes on above it, are in front.css under `.fp-open[data-photo]`; both belong to this
 * picture and change with it.
 */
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
