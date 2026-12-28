/* Dot — original character design (v3).
   A soft mochi-orb companion: pearl-lavender blob body, leaf fins, a glowing
   antenna "dot", glossy eyes that blink and wander, rosy cheeks, tiny arms.
   States are driven by the agent stage: idle / thinking / working /
   composing / done / sleeping. Pure SVG + CSS, respects reduced motion. */

export type DotState = 'idle' | 'thinking' | 'working' | 'composing' | 'done' | 'sleeping';

export default function DotCharacter({ state = 'idle', size = 160 }: { state?: DotState; size?: number }) {
  return (
    <div className={`dot-char state-${state}`} style={{ width: size, height: size }} role="img"
      aria-label={`Dot is ${state}`}>
      <span className="char-halo" aria-hidden />
      <svg viewBox="0 0 200 200" width={size} height={size} aria-hidden>
        <defs>
          <radialGradient id="dotBody" cx="38%" cy="30%" r="85%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="42%" stopColor="#eef0ff" />
            <stop offset="78%" stopColor="#c9d4ff" />
            <stop offset="100%" stopColor="#a5b4fc" />
          </radialGradient>
          <linearGradient id="dotFin" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#c084fc" />
          </linearGradient>
          <radialGradient id="dotOrb" cx="35%" cy="32%" r="80%">
            <stop offset="0%" stopColor="#fff7d6" />
            <stop offset="45%" stopColor="#fcd34d" />
            <stop offset="100%" stopColor="#f472b6" />
          </radialGradient>
          <radialGradient id="dotCheek" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fda4af" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#fda4af" stopOpacity="0" />
          </radialGradient>
        </defs>

        <ellipse className="char-shadow" cx="100" cy="182" rx="46" ry="8" fill="rgba(10,12,30,.45)" />

        <g className="char-body">
          {/* leaf fins */}
          <path className="fin fin-l" d="M40 92 C16 84 8 62 14 44 C32 50 44 66 46 84 Z" fill="url(#dotFin)" opacity=".92" />
          <path className="fin fin-r" d="M160 92 C184 84 192 62 186 44 C168 50 156 66 154 84 Z" fill="url(#dotFin)" opacity=".92" />

          {/* antenna with the glowing dot */}
          <path d="M100 34 C100 22 106 16 114 12" fill="none" stroke="#a5b4fc" strokeWidth="5" strokeLinecap="round" />
          <circle className="antenna-halo" cx="118" cy="11" r="13" fill="url(#dotOrb)" opacity=".35" />
          <circle className="antenna-orb" cx="118" cy="11" r="7.5" fill="url(#dotOrb)" />

          {/* body */}
          <path d="M100 30 C142 30 166 60 165 102 C164 144 138 172 100 172 C62 172 36 144 35 102 C34 60 58 30 100 30 Z"
            fill="url(#dotBody)" />
          <ellipse cx="72" cy="62" rx="30" ry="18" fill="#ffffff" opacity=".65" transform="rotate(-18 72 62)" />
          <ellipse cx="100" cy="140" rx="34" ry="24" fill="#ffffff" opacity=".38" />

          {/* arms (wrapped so CSS animation doesn't override placement) */}
          <g transform="rotate(24 36 124)"><ellipse className="arm arm-l" cx="36" cy="124" rx="10" ry="16" fill="#b9c6fd" /></g>
          <g transform="rotate(-24 164 124)"><ellipse className="arm arm-r" cx="164" cy="124" rx="10" ry="16" fill="#b9c6fd" /></g>
          {/* feet */}
          <ellipse cx="76" cy="172" rx="14" ry="6" fill="#a5b4fc" />
          <ellipse cx="124" cy="172" rx="14" ry="6" fill="#a5b4fc" />

          {/* cheeks */}
          <ellipse cx="58" cy="118" rx="15" ry="9" fill="url(#dotCheek)" />
          <ellipse cx="142" cy="118" rx="15" ry="9" fill="url(#dotCheek)" />

          {/* eyes: open (default) */}
          <g className="eyes-open">
            <g className="eye eye-l">
              <ellipse cx="76" cy="102" rx="9.5" ry="13" fill="#23263d" />
              <circle className="pupil-hl" cx="79" cy="96" r="3.6" fill="#fff" />
              <circle cx="72.5" cy="108" r="1.8" fill="#fff" opacity=".8" />
            </g>
            <g className="eye eye-r">
              <ellipse cx="124" cy="102" rx="9.5" ry="13" fill="#23263d" />
              <circle className="pupil-hl" cx="127" cy="96" r="3.6" fill="#fff" />
              <circle cx="120.5" cy="108" r="1.8" fill="#fff" opacity=".8" />
            </g>
          </g>
          {/* eyes: happy arcs (done) / closed (sleeping) */}
          <g className="eyes-happy" fill="none" stroke="#23263d" strokeWidth="5" strokeLinecap="round">
            <path d="M64 104 Q76 90 88 104" />
            <path d="M112 104 Q124 90 136 104" />
          </g>
          <g className="eyes-closed" fill="none" stroke="#23263d" strokeWidth="4.5" strokeLinecap="round">
            <path d="M65 102 Q76 109 87 102" />
            <path d="M113 102 Q124 109 135 102" />
          </g>

          {/* mouths */}
          <path className="mouth mouth-smile" d="M90 122 Q100 131 110 122" fill="none"
            stroke="#4b4365" strokeWidth="4" strokeLinecap="round" />
          <ellipse className="mouth mouth-o" cx="100" cy="125" rx="5.5" ry="7" fill="#4b4365" />
          <path className="mouth mouth-open" d="M88 120 Q100 140 112 120 Q100 127 88 120 Z" fill="#7c3f58" />
        </g>

        {/* sparkles */}
        <g className="sparkles" fill="#fde68a">
          <path className="spark s1" d="M28 52 l2.6 7 7 2.6 -7 2.6 -2.6 7 -2.6 -7 -7 -2.6 7 -2.6 Z" />
          <path className="spark s2" d="M170 130 l2 5.4 5.4 2 -5.4 2 -2 5.4 -2 -5.4 -5.4 -2 5.4 -2 Z" fill="#a5f3fc" />
          <path className="spark s3" d="M158 34 l1.7 4.6 4.6 1.7 -4.6 1.7 -1.7 4.6 -1.7 -4.6 -4.6 -1.7 4.6 -1.7 Z" fill="#fbcfe8" />
        </g>

        {/* thinking bubbles */}
        <g className="thought" fill="#e0e7ff">
          <circle className="tb tb1" cx="146" cy="52" r="4" opacity=".75" />
          <circle className="tb tb2" cx="158" cy="38" r="6" opacity=".85" />
          <circle className="tb tb3" cx="172" cy="22" r="8.5" opacity=".95" />
        </g>
        <text className="zzz" x="150" y="46" fontSize="17" fontWeight="700" fill="#a5b4fc">z</text>
        <text className="zzz z2" x="163" y="32" fontSize="22" fontWeight="700" fill="#c7d2fe">z</text>
      </svg>
    </div>
  );
}
