/** Stop waiting for `work` after `ms`, so a server that never answers cannot freeze a Save button. */
export function withTimeLimit<T>(work: Promise<T>, ms = 12_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("No answer in time")), ms);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

export const PADDLE_PRICE_WARNING =
  "Course saved, but Paddle did not confirm the price. Checkout may still use the old price: open the course and press Auto-Generate.";