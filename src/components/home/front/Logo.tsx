/**
 * The AquaQBank mark: a drop of water laid on its side, whose point is the tail of a Q.
 * One colour, taken from the text around it.
 */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
      <path
        fillRule="evenodd"
        d="M16 1a15 15 0 0 1 15 15v12.5a2.5 2.5 0 0 1-2.5 2.5H16a15 15 0 0 1 0-30Zm0 8a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="fp-logo" dir="ltr">
      <LogoMark />
      AquaQBank
    </span>
  );
}
