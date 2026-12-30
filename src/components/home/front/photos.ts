/**
 * The photographs of the home page. Each one is a real place, and each needs its owner's permission
 * or a licence for a public site before it goes in here (files go in /public/photos).
 * A slot with no photograph still looks finished: the page shows its plain version.
 */
export type HomePhoto = {
  src: string;
  width: number;
  height: number;
  alt: { en: string; ar: string };
  /** Which part stays in view when the picture is cut to its place (CSS object-position). */
  focus?: string;
  /** Shown on the picture when the licence asks for it. */
  credit?: string;
};

/**
 * The opening screen: a wide picture whose upper right is clear sky. Its lowest part (from 1172 of
 * 1281 lines down) is cut off by front.css, so a mark that stands there needs `credit`. The sky goes on
 * above it in the colours of `.fp-open[data-photo]` in front.css, taken from its top edge.
 */
export const OPENING_PHOTO: HomePhoto | null = null;

/** One per university, by the slug in its address (/u/slug). */
export const UNIVERSITY_PHOTOS: Record<string, HomePhoto | undefined> = {};
