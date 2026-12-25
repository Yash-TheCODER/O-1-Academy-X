// A node on two lines: a payment in the middle, and the two sides of its ledger entry.
export default function Logo({ className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2 text-xl font-semibold tracking-tight text-ink ${className}`}>
      <svg viewBox="0 0 28 28" width="26" height="26" fill="none" strokeLinecap="round" strokeWidth="2.4" aria-hidden="true" className="stroke-accent">
        <path d="M2 11h7M19 11h7M2 17h7M19 17h7" />
        <circle cx="14" cy="14" r="5" />
      </svg>
      Nodal
    </span>
  );
}
