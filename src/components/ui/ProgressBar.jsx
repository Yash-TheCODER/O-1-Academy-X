export default function ProgressBar({ value, label }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-raised">
      <div className={`h-full rounded-full transition-[width] duration-700 ease-out ${value === 100 ? "bg-good" : "bg-accent"}`} style={{ width: `${value}%` }} />
    </div>
  );
}
