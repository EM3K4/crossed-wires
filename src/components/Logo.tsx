export default function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path
        d="M6 15 C 20 15, 28 33, 42 33"
        className="stroke-wire-blue"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M6 33 C 20 33, 28 15, 42 15"
        className="stroke-wire-red"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}
