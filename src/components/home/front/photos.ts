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

/** Behind the opening screen. Best: a wide picture at dusk with room at the bottom. */
export const OPENING_PHOTO: HomePhoto | null = null;

/** Under the question bank. Best: a wide picture with a lot of clear sky, shown whole. */
export const BANK_PHOTO: HomePhoto | null = null;

/** One per university, by the slug in its address (/u/slug). */
export const UNIVERSITY_PHOTOS: Record<string, HomePhoto | undefined> = {};
