// Illustration only: two answers start apart, cross, and end as one agreed brief.
export default function HeroWires() {
  return (
    <svg
      viewBox="0 0 400 240"
      role="img"
      aria-label="Two answers, one blue and one red, start apart, cross in the middle, and end at one agreed brief."
      className="h-auto w-full"
    >
      <g fill="none" strokeWidth="5">
        <path
          className="wire stroke-wire-blue"
          pathLength={1}
          d="M30 60 C 160 60 190 180 345 120"
        />
        <path
          className="wire stroke-wire-red"
          pathLength={1}
          d="M30 180 C 160 180 190 60 345 120"
        />
        <path className="stroke-ink" d="M345 120 L370 120" />
      </g>

      <circle cx="30" cy="60" r="7" strokeWidth="3" className="fill-white stroke-ink" />
      <circle cx="30" cy="180" r="7" strokeWidth="3" className="fill-white stroke-ink" />
      <circle cx="370" cy="120" r="9" className="fill-ink" />

      <text x="30" y="38" fontSize="14" className="fill-ink-soft font-sans">
        Ship by Friday
      </text>
      <text x="30" y="214" fontSize="14" className="fill-ink-soft font-sans">
        Polish it first
      </text>
      <text x="370" y="96" fontSize="14" textAnchor="end" className="fill-ink-soft font-sans">
        One agreed brief
      </text>

      <g className="pop">
        <rect x="147" y="107" width="92" height="26" rx="13" className="fill-ink" />
        <text
          x="193"
          y="125"
          fontSize="13"
          fontWeight="600"
          textAnchor="middle"
          className="fill-white font-sans"
        >
          Crossed
        </text>
      </g>
    </svg>
  );
}
