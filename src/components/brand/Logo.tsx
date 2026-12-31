/**
 * The AquaQBank mark: a Q made of the two circles every student knows from an answer sheet. The open
 * one is the bowl of the letter, the filled one is its tail. The same blue dot draws the heart on the
 * home page, where each dot is a question.
 * The ring takes the colour of the text around it: ink on white, white on a photograph or the night.
 * The icons and the share picture in /public are drawn from the same shape.
 */
export function LogoMark({
  size = "1.36em",
  dot = "#2b6df0",
}: {
  size?: number | string;
  /** The colour of the filled circle, for a ground that is blue itself. */
  dot?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      style={{ flex: "none" }}
    >
      <path d={RING} fill="currentColor" />
      <circle cx="51" cy="51" r="11" fill={dot} />
    </svg>
  );
}
const RING =
  "M55.09 35.95A27 27 0 1 0 35.95 55.09A15.6 15.6 0 0 1 37.54 43.12A16.5 16.5 0 1 1 43.12 37.54A15.6 15.6 0 0 1 55.09 35.95Z";

/** The mark and the name. Everything follows the size of its text, and the colour is the text's. */
export function Logo({
  size,
  color,
  name = "AquaQBank",
  mark = true,
  className = "",
}: {
  size?: number;
  color?: string;
  name?: string;
  mark?: boolean;
  className?: string;
}) {
  return (
    <span
      dir="ltr"
      className={`inline-flex select-none items-center ${className}`}
      style={{
        gap: "0.36em",
        paddingInlineEnd: "0.06em", // room for the last letter, which the tight spacing pulls in
        color,
        fontFamily: '"Inter", system-ui, sans-serif',
        fontSize: size,
        fontWeight: 700,
        lineHeight: 1,
        letterSpacing: "-0.045em",
        whiteSpace: "nowrap",
      }}
    >
      {mark && <LogoMark />}
      {name}
    </span>
  );
}
