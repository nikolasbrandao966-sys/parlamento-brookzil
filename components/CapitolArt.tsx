const COLUMNS = [138, 170, 202, 234, 266, 298, 330, 362, 394];
const STARS: Array<[number, number, number]> = [
  [72, 86, 1.6],
  [128, 48, 1.2],
  [462, 64, 1.7],
  [512, 118, 1.2],
  [488, 152, 1.5],
  [58, 166, 1.1],
  [212, 34, 1.3],
  [386, 36, 1],
  [36, 248, 1.2],
  [526, 232, 1.4],
];

export function CapitolArt() {
  return (
    <svg
      viewBox="0 0 560 440"
      className="capitol-svg"
      role="img"
      aria-label="Ilustração do Palácio do Congresso de Brookhaven"
    >
      <defs>
        <radialGradient id="capGlow" cx="54%" cy="44%" r="58%">
          <stop offset="0%" stopColor="#e9c77b" stopOpacity="0.42" />
          <stop offset="60%" stopColor="#e9c77b" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#e9c77b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="capStone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fbf1da" stopOpacity="0.26" />
          <stop offset="100%" stopColor="#d8b36a" stopOpacity="0.06" />
        </linearGradient>
      </defs>

      <circle cx="300" cy="200" r="200" fill="url(#capGlow)" />
      <circle cx="300" cy="200" r="172" fill="none" stroke="#e8d3a3" strokeOpacity="0.16" />
      <circle
        cx="300"
        cy="200"
        r="196"
        fill="none"
        stroke="#e8d3a3"
        strokeOpacity="0.13"
        strokeDasharray="2 10"
      />
      {STARS.map(([cx, cy, r], index) => (
        <circle key={index} cx={cx} cy={cy} r={r} fill="#f3dfb4" opacity={0.75} />
      ))}

      <g stroke="#e6c47f" strokeWidth="1.4" fill="none" strokeLinejoin="round" strokeLinecap="round">
        {/* Domo e lanterninha */}
        <path d="M232 150 C232 86 368 86 368 150 Z" fill="url(#capStone)" />
        <path d="M280 150 C280 108 300 96 300 96 C300 96 320 108 320 150" opacity="0.45" />
        <rect x="246" y="100" width="108" height="9" rx="3" fill="rgba(230,196,127,.18)" />
        <rect x="262" y="76" width="76" height="24" rx="4" fill="url(#capStone)" />
        <rect x="288" y="56" width="24" height="20" rx="4" fill="rgba(230,196,127,.22)" />
        <path d="M300 56V28" />
        <path d="M300 30 C316 22 330 25 340 35 C326 38 314 42 300 46 Z" fill="#e6c47f" stroke="none" opacity="0.92" />
        <rect x="228" y="150" width="144" height="17" rx="2" fill="rgba(230,196,127,.16)" />
        <path d="M228 158 H372" opacity="0.4" />

        {/* Frontão */}
        <path d="M112 228 L280 160 L448 228 Z" fill="url(#capStone)" />
        <path d="M148 222 L280 172 L412 222" opacity="0.42" />
        <circle cx="280" cy="203" r="11" opacity="0.62" />
        <path d="M274 203 H286 M280 197 V209" opacity="0.6" />

        {/* Entablamento */}
        <rect x="118" y="228" width="324" height="10" rx="2" fill="rgba(230,196,127,.22)" />

        {/* Colunas */}
        {COLUMNS.map((x) => (
          <g key={x}>
            <rect x={x - 3} y="238" width="20" height="7" rx="1.5" fill="rgba(230,196,127,.26)" />
            <rect x={x} y="245" width="14" height="86" fill="url(#capStone)" />
            <path d={`M${x + 4} 249 V327 M${x + 10} 249 V327`} opacity="0.3" strokeWidth="0.9" />
            <rect x={x - 3} y="331" width="20" height="8" rx="1.5" fill="rgba(230,196,127,.26)" />
          </g>
        ))}

        {/* Escadaria */}
        <rect x="104" y="340" width="352" height="12" rx="2" fill="rgba(230,196,127,.14)" />
        <rect x="80" y="352" width="400" height="13" rx="2" fill="rgba(230,196,127,.11)" />
        <rect x="54" y="365" width="452" height="15" rx="2" fill="rgba(230,196,127,.09)" />
        <path d="M30 388 H530" opacity="0.25" />
      </g>

      {/* Reflexos de luz nas laterais */}
      <path d="M30 410 C120 392 190 398 280 410 C370 422 450 392 530 410" fill="none" stroke="#e6c47f" strokeOpacity="0.22" strokeWidth="1.2" />
    </svg>
  );
}
