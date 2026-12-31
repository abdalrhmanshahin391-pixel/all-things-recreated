import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useSiteSettings } from "@/hooks/useSiteSettings";

/**
 * The Santa season: the site keeps its normal design and gets snow and Santa on top.
 * - Snow falls in front of the page in three depths (far, middle, near) and sways as it falls, with a few ice
 *   crystals turning slowly. It never takes clicks, and shows on both the light and dark pages.
 * - A soft snowbank lies along the bottom of the screen.
 * - Santa flies across the top in his sleigh every so often; Santa peeks up from the bottom-left corner and waves.
 *
 * It is on when an admin picks "Santa" in Admin → Theme. To look at it without switching the live site, open any page
 * with ?season=santa (and ?season=off to stop the preview); the preview stays for that browser tab only.
 */
const PREVIEW_KEY = "aqua-season-preview";

export function SantaSeason() {
  const { theme } = useSiteSettings();
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    try {
      const fromUrl = new URLSearchParams(window.location.search).get("season");
      if (fromUrl === "off") sessionStorage.removeItem(PREVIEW_KEY);
      else if (fromUrl) sessionStorage.setItem(PREVIEW_KEY, fromUrl);
      setPreview(sessionStorage.getItem(PREVIEW_KEY));
    } catch {
      /* ignore */
    }
  }, []);

  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // No snow while solving questions (study, session and exam modes, challenges and lecture quizzes): it would
  // distract from the question and sit over the answers.
  const solving = /^\/(courses|german|lectures)\/[^/]+\/(.+\/)?(run|challenge|exam|quiz)(\/|$)/.test(pathname);
  const on = (theme === "santa" || preview === "santa") && !solving;

  // Lets CSS outside this layer join in (the snow on the logo).
  useEffect(() => {
    document.documentElement.classList.toggle("santa-season", on);
    return () => document.documentElement.classList.remove("santa-season");
  }, [on]);

  return on ? <SantaDecor /> : null;
}

type Flake = {
  left: string;
  size: number;
  fall: string;
  delay: string;
  sway: string;
  swayTime: string;
  opacity: number;
  kind: "far" | "mid" | "near" | "crystal";
  phone: boolean;
};

/** Deterministic pseudo-random numbers, so the server and the browser draw the same snow. */
function makeFlakes(count: number, seed: number, kind: Flake["kind"]): Flake[] {
  return Array.from({ length: count }, (_, i) => {
    const rnd = (n: number) => (Math.sin((i + 1) * 12.9898 + seed * 4.1 + n * 78.233) * 43758.5453) % 1;
    const r = (n: number) => Math.abs(rnd(n));
    const spec = {
      far: { size: [2, 3.5], fall: [16, 24], sway: [8, 18], opacity: [0.55, 0.8] },
      mid: { size: [4, 6.5], fall: [11, 16], sway: [18, 34], opacity: [0.8, 0.95] },
      near: { size: [8, 12], fall: [7, 10], sway: [30, 60], opacity: [0.85, 1] },
      crystal: { size: [16, 26], fall: [12, 17], sway: [24, 46], opacity: [0.9, 1] },
    }[kind];
    const pick = ([a, b]: number[], n: number) => a + r(n) * (b - a);
    const fall = pick(spec.fall, 3);
    return {
      left: `${(r(1) * 100).toFixed(2)}%`,
      size: Math.round(pick(spec.size, 2) * 10) / 10,
      fall: `${fall.toFixed(2)}s`,
      delay: `${(-r(4) * fall).toFixed(2)}s`,
      sway: `${Math.round(pick(spec.sway, 5))}px`,
      swayTime: `${(2.5 + r(6) * 3).toFixed(2)}s`,
      opacity: Math.round(pick(spec.opacity, 7) * 100) / 100,
      kind,
      phone: kind === "far" ? i % 2 === 0 : kind === "mid" ? i % 3 !== 0 : true,
    };
  });
}

const FLAKES: Flake[] = [
  ...makeFlakes(55, 1, "far"),
  ...makeFlakes(36, 2, "mid"),
  ...makeFlakes(12, 3, "near"),
  ...makeFlakes(7, 4, "crystal"),
];

function SantaDecor() {
  return (
    <div className="santa-layer" aria-hidden="true">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className={`santa-flake ${f.phone ? "" : "santa-phone-hide"}`}
          style={
            {
              left: f.left,
              animationDuration: f.fall,
              animationDelay: f.delay,
              opacity: f.opacity,
            } as React.CSSProperties
          }
        >
          <span
            className="santa-sway"
            style={{ "--santa-sway": f.sway, animationDuration: f.swayTime } as React.CSSProperties}
          >
            {f.kind === "crystal" ? (
              <span className="santa-crystal" style={{ animationDuration: `${Number.parseFloat(f.fall) * 1.4}s` }}>
                <IceCrystal size={f.size} />
              </span>
            ) : (
              <span className={`santa-dot santa-dot-${f.kind}`} style={{ width: f.size, height: f.size }} />
            )}
          </span>
        </span>
      ))}

      <div className="santa-sleigh">
        <div className="santa-sleigh-bob">
          <SleighWithSanta />
        </div>
      </div>

      <div className="santa-peek">
        <PeekingSanta />
      </div>

      <svg className="santa-snowbank" viewBox="0 0 1440 60" preserveAspectRatio="none">
        <defs>
          <linearGradient id="santa-bank" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="70%" stopColor="#eef4fb" />
            <stop offset="100%" stopColor="#dbe7f4" />
          </linearGradient>
        </defs>
        <path
          d="M0 34 C80 18 150 26 230 22 C320 18 380 36 470 30 C560 24 610 12 710 18 C800 24 860 36 960 30 C1050 24 1110 14 1200 20 C1290 26 1360 34 1440 26 L1440 60 L0 60Z"
          fill="url(#santa-bank)"
        />
        <path
          d="M0 34 C80 18 150 26 230 22 C320 18 380 36 470 30 C560 24 610 12 710 18 C800 24 860 36 960 30 C1050 24 1110 14 1200 20 C1290 26 1360 34 1440 26"
          stroke="#c7d8ea"
          strokeWidth="1.2"
          fill="none"
        />
      </svg>
    </div>
  );
}

/** A branched six-armed ice crystal, white with an icy blue edge. */
function IceCrystal({ size }: { size: number }) {
  const arm = "M24 24 V3 M24 10 L18 5 M24 10 L30 5 M24 16 L19 12 M24 16 L29 12";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <g key={a} transform={`rotate(${a} 24 24)`}>
          <path d={arm} stroke="#9cc3ea" strokeWidth="4" opacity="0.8" />
          <path d={arm} stroke="#ffffff" strokeWidth="2" />
        </g>
      ))}
      <circle cx="24" cy="24" r="3.4" fill="#fff" stroke="#9cc3ea" strokeWidth="1.2" />
    </svg>
  );
}

/** Santa's head and shoulders, waving one glove. Shaded with gradients. */
function PeekingSanta() {
  return (
    <svg viewBox="0 0 170 160" width="100%" height="100%">
      <defs>
        <radialGradient id="sp-red" cx="35%" cy="28%" r="80%">
          <stop offset="0%" stopColor="#f05252" />
          <stop offset="55%" stopColor="#c81e1e" />
          <stop offset="100%" stopColor="#7f1414" />
        </radialGradient>
        <linearGradient id="sp-fur" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#dfe6ee" />
        </linearGradient>
        <radialGradient id="sp-skin" cx="45%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#ffe6d3" />
          <stop offset="100%" stopColor="#efb08a" />
        </radialGradient>
        <radialGradient id="sp-beard" cx="50%" cy="25%" r="85%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="75%" stopColor="#eef2f7" />
          <stop offset="100%" stopColor="#cfd8e3" />
        </radialGradient>
        <radialGradient id="sp-cheek" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#f47c7c" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#f47c7c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sp-nose" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#ffb4a6" />
          <stop offset="100%" stopColor="#d9564a" />
        </radialGradient>
      </defs>

      {/* coat and shoulders */}
      <path d="M6 160 C8 122 40 106 85 104 C130 106 162 122 164 160Z" fill="url(#sp-red)" />
      <path d="M74 106 h22 v54 h-22z" fill="url(#sp-fur)" />
      <circle cx="85" cy="122" r="2.8" fill="#1f2937" />
      <circle cx="85" cy="140" r="2.8" fill="#1f2937" />

      {/* waving arm */}
      <g className="santa-wave">
        <path d="M138 128 C146 112 152 96 152 80" stroke="url(#sp-red)" strokeWidth="19" strokeLinecap="round" fill="none" />
        <ellipse cx="152" cy="78" rx="13" ry="7" fill="url(#sp-fur)" />
        <ellipse cx="153" cy="62" rx="11" ry="13" fill="url(#sp-fur)" stroke="#cfd8e3" strokeWidth="1" />
        <ellipse cx="141" cy="66" rx="4.5" ry="7" fill="url(#sp-fur)" stroke="#cfd8e3" strokeWidth="1" transform="rotate(-30 141 66)" />
      </g>

      {/* ears and face */}
      <ellipse cx="55" cy="70" rx="6" ry="9" fill="url(#sp-skin)" />
      <ellipse cx="115" cy="70" rx="6" ry="9" fill="url(#sp-skin)" />
      <circle cx="85" cy="68" r="30" fill="url(#sp-skin)" />
      <circle cx="68" cy="78" r="9" fill="url(#sp-cheek)" />
      <circle cx="102" cy="78" r="9" fill="url(#sp-cheek)" />

      {/* eyes and brows */}
      <ellipse cx="74" cy="64" rx="3.4" ry="4.2" fill="#1f2937" />
      <ellipse cx="96" cy="64" rx="3.4" ry="4.2" fill="#1f2937" />
      <circle cx="75.2" cy="62.6" r="1.1" fill="#fff" />
      <circle cx="97.2" cy="62.6" r="1.1" fill="#fff" />
      <path d="M64 56 C68 50 76 50 80 54 C76 54 70 55 64 58Z" fill="url(#sp-fur)" stroke="#cfd8e3" strokeWidth="0.8" />
      <path d="M106 56 C102 50 94 50 90 54 C94 54 100 55 106 58Z" fill="url(#sp-fur)" stroke="#cfd8e3" strokeWidth="0.8" />

      {/* beard with curls */}
      <path
        d="M52 70 C52 96 60 120 72 130 C76 136 80 138 85 142 C90 138 94 136 98 130 C110 120 118 96 118 70 C112 84 102 88 85 88 C68 88 58 84 52 70Z"
        fill="url(#sp-beard)"
      />
      <g stroke="#cdd6e1" strokeWidth="1.3" fill="none" strokeLinecap="round">
        <path d="M62 98 q4 6 0 12" />
        <path d="M74 106 q5 7 0 14" />
        <path d="M96 106 q-5 7 0 14" />
        <path d="M108 98 q-4 6 0 12" />
        <path d="M85 112 q4 8 0 16" />
      </g>
      {/* smile and moustache */}
      <path d="M78 92 q7 6 14 0" stroke="#8a3b34" strokeWidth="2" fill="#b4473e" strokeLinecap="round" />
      <path d="M85 82 C78 78 68 80 62 88 C70 90 78 90 85 86Z" fill="url(#sp-beard)" stroke="#cdd6e1" strokeWidth="0.9" />
      <path d="M85 82 C92 78 102 80 108 88 C100 90 92 90 85 86Z" fill="url(#sp-beard)" stroke="#cdd6e1" strokeWidth="0.9" />
      <ellipse cx="85" cy="77" rx="6.5" ry="5.5" fill="url(#sp-nose)" />

      {/* floppy hat */}
      <path
        d="M54 46 C56 16 82 4 106 10 C130 16 146 40 150 70 C142 66 136 58 132 50 C124 38 114 34 104 36 L114 46Z"
        fill="url(#sp-red)"
      />
      <path d="M104 36 C114 34 124 38 132 50" stroke="#7f1414" strokeWidth="1.4" fill="none" opacity="0.6" />
      <rect x="48" y="38" width="76" height="17" rx="8.5" fill="url(#sp-fur)" />
      <g fill="url(#sp-fur)">
        <circle cx="56" cy="40" r="5" />
        <circle cx="70" cy="38" r="5" />
        <circle cx="86" cy="38" r="5" />
        <circle cx="102" cy="38" r="5" />
        <circle cx="116" cy="40" r="5" />
      </g>
      <circle cx="150" cy="72" r="11" fill="url(#sp-fur)" stroke="#dfe6ee" strokeWidth="1" />
    </svg>
  );
}

/** One galloping reindeer, facing right; the front and back legs swing in turn. */
function Reindeer({ x, rudolph }: { x: number; rudolph?: boolean }) {
  return (
    <g transform={`translate(${x} 34)`}>
      {/* back legs */}
      <g className="santa-leg-back">
        <path d="M18 34 L8 46 L4 54" stroke="#5e3a1c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M24 34 L16 48 L14 56" stroke="#6f4522" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </g>
      {/* front legs */}
      <g className="santa-leg-front">
        <path d="M52 34 L64 42 L70 50" stroke="#5e3a1c" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M56 33 L66 40 L74 44" stroke="#6f4522" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </g>
      {/* body */}
      <path d="M10 28 C10 17 24 14 38 15 C50 16 58 16 62 21 L64 30 C62 38 50 40 36 40 C22 40 11 37 10 28Z" fill="url(#rd-body)" />
      <path d="M22 36 C32 40 46 40 56 36" stroke="#f1e3cf" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      {/* tail */}
      <path d="M11 22 C6 18 5 14 8 12 C10 16 12 18 14 20Z" fill="#f5ecdf" />
      {/* neck and head */}
      <path d="M56 22 C60 14 62 8 66 5 C72 2 80 4 83 9 C84 13 80 15 75 14 C71 16 68 21 63 29Z" fill="url(#rd-body)" />
      <ellipse cx="66" cy="6" rx="3" ry="5" fill="#7a4d24" transform="rotate(-30 66 6)" />
      <circle cx="73" cy="7" r="1.5" fill="#111827" />
      {/* antlers */}
      <g stroke="#a9865b" strokeWidth="2.2" strokeLinecap="round" fill="none">
        <path d="M68 3 C66 -6 62 -10 58 -12 M64 -5 L60 -4 M66 -9 L66 -14" />
        <path d="M71 2 C72 -7 76 -11 80 -13 M74 -6 L78 -4 M75 -10 L73 -15" />
      </g>
      {/* harness */}
      <path d="M46 17 C48 24 48 32 46 39" stroke="#b91c1c" strokeWidth="3" fill="none" />
      <circle cx="47" cy="28" r="2.6" fill="#f4c542" />
      {/* nose */}
      {rudolph ? (
        <>
          <circle cx="83" cy="11" r="8" fill="url(#rd-glow)" className="santa-rudolph" />
          <circle cx="83" cy="11" r="3.2" fill="#ff2a2a" />
        </>
      ) : (
        <circle cx="83" cy="11" r="2.6" fill="#3b2412" />
      )}
    </g>
  );
}

/** Santa in his sleigh with a sack of presents, pulled by three reindeer (Rudolph leads). */
function SleighWithSanta() {
  return (
    <svg viewBox="-110 -40 430 150" width="100%" height="100%">
      <defs>
        <linearGradient id="rd-body" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#a36b3a" />
          <stop offset="100%" stopColor="#6b4220" />
        </linearGradient>
        <radialGradient id="rd-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ff4d4d" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ff4d4d" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sl-red" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e53935" />
          <stop offset="100%" stopColor="#8e1616" />
        </linearGradient>
        <linearGradient id="sl-gold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#b8860b" />
          <stop offset="50%" stopColor="#ffe08a" />
          <stop offset="100%" stopColor="#b8860b" />
        </linearGradient>
        <radialGradient id="sl-skin" cx="45%" cy="40%" r="65%">
          <stop offset="0%" stopColor="#ffe6d3" />
          <stop offset="100%" stopColor="#efb08a" />
        </radialGradient>
      </defs>

      {/* sparkle trail */}
      <g className="santa-trail" fill="#ffd76a">
        <circle cx="-86" cy="84" r="2.4" />
        <circle cx="-98" cy="76" r="1.8" opacity="0.8" />
        <circle cx="-106" cy="88" r="1.4" opacity="0.6" />
        <circle cx="-94" cy="94" r="1.2" opacity="0.5" />
      </g>

      {/* reins, from the sleigh to the lead reindeer */}
      <path d="M44 52 Q150 34 266 48" stroke="#8b5a2b" strokeWidth="1.4" fill="none" />

      <Reindeer x={80} />
      <Reindeer x={150} />
      <Reindeer x={220} rudolph />

      {/* sleigh, with Santa and his sack */}
      <g transform="translate(-70 46)">
        {/* sack, behind Santa */}
        <path d="M-2 8 C-8 -14 8 -28 22 -22 C36 -16 34 2 28 12Z" fill="#7a5a2e" />
        <rect x="2" y="-30" width="11" height="11" rx="1.5" fill="#2e7d32" transform="rotate(-12 7 -24)" />
        <rect x="14" y="-34" width="10" height="10" rx="1.5" fill="#1e88e5" transform="rotate(14 19 -29)" />
        <path d="M5 -30 v11 M2 -25 h11" stroke="#f4c542" strokeWidth="1.6" transform="rotate(-12 7 -24)" />
        {/* Santa: body, face, beard, hat */}
        <path d="M18 14 C18 -6 28 -14 40 -14 C52 -14 60 -6 60 14Z" fill="url(#sl-red)" />
        <path d="M34 -12 h11 v26 h-11z" fill="#f8fafc" />
        <path d="M58 0 C66 2 70 8 70 14" stroke="url(#sl-red)" strokeWidth="8" strokeLinecap="round" fill="none" />
        <circle cx="70" cy="15" r="4" fill="#f8fafc" />
        <circle cx="40" cy="-24" r="11" fill="url(#sl-skin)" />
        <path d="M29 -24 C29 -12 34 -2 40 2 C46 -2 51 -12 51 -24 C47 -18 44 -17 40 -17 C36 -17 33 -18 29 -24Z" fill="#f8fafc" />
        <circle cx="36" cy="-27" r="1.5" fill="#1f2937" />
        <circle cx="44" cy="-27" r="1.5" fill="#1f2937" />
        <circle cx="40" cy="-22" r="2.4" fill="#e8857a" />
        <path d="M28 -32 C30 -44 42 -48 52 -44 C58 -41 62 -36 63 -30 C58 -32 55 -35 52 -36 L54 -31Z" fill="url(#sl-red)" />
        <rect x="27" y="-35" width="28" height="7" rx="3.5" fill="#f8fafc" />
        <circle cx="63" cy="-29" r="4" fill="#f8fafc" />
        {/* body of the sleigh */}
        <path d="M-2 34 C-4 14 8 4 28 4 L88 4 C82 26 70 38 50 40 L10 40 C4 40 -1 38 -2 34Z" fill="url(#sl-red)" />
        <path d="M84 4 C96 -12 116 -14 124 -4 C112 -4 102 6 96 22Z" fill="#a51b1b" />
        <path d="M6 14 C30 10 60 10 84 12" stroke="url(#sl-gold)" strokeWidth="3" fill="none" strokeLinecap="round" />
        <path d="M14 26 C20 20 28 20 32 26 C28 30 20 30 14 26Z" fill="none" stroke="url(#sl-gold)" strokeWidth="2" />
        {/* runners */}
        <path d="M-10 52 L96 52 C110 52 118 44 116 34" stroke="url(#sl-gold)" strokeWidth="4.5" fill="none" strokeLinecap="round" />
        <path d="M16 40 v12 M64 40 v12" stroke="url(#sl-gold)" strokeWidth="3.5" />
      </g>
    </svg>
  );
}
