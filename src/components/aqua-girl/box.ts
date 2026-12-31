// Her picture's frame, kept apart from the drawing so a page can hold her place before she arrives.
/** x, y, width, height, with her shoes standing on y = 0. */
export const BOX = [-168, -398, 362, 412] as const;
/** How much of that height is her, shoes to drop; the rest is room to hop and splash. */
export const TALL_SHARE = 0.8;
/** How much of that height is under her shoes. */
export const UNDER = 14 / 412;
