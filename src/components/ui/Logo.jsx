// The mark is a complexity chart: the grey curve grows, the blue line is O(1).
export default function Logo({ className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap font-display text-lg font-bold tracking-tight text-ink ${className}`}>
      <svg viewBox="0 0 28 28" width="28" height="28" fill="none" strokeLinecap="round" aria-hidden="true">
        <path d="M4 3v21h21" className="stroke-muted" strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M5 22c9-.5 13-6 15-17" className="stroke-muted" strokeWidth="2.5" />
        <path d="M5 17h20" className="stroke-accent" strokeWidth="3.5" />
      </svg>
      <span>O(1) Academy <span className="text-accent">X</span></span>
    </span>
  );
}
