// Her picture's frame, kept apart from the drawing so a page can hold her place before she arrives.
/** x, y, width, height, with her shoes standing on y = 0. */
export const BOX = [-168, -398, 362, 412] as const;
/** The frame of night.ts: her, her window and her desk, whose top is at y = -100. */
export const NIGHT_BOX = [-202, -394, 468, 336] as const;
/** How much of that height is her, shoes to drop; the rest is room to hop and splash. */
export const TALL_SHARE = 0.8;
/** How much of that height is under her shoes. */
export const UNDER = 14 / 412;
/** The frames of write.ts: the words of a title on the wall, or a heart, and her beside them. */
export const WRITE_BOX = {
  faq: [-8, -372, 500, 388],
  aqua: [-8, -372, 606, 388],
  heart: [-30, -372, 444, 388],
} as const;
/** The frame of juggle.ts: her, and the balls over her head. */
export const JUGGLE_BOX = [-176, -484, 352, 500] as const;
