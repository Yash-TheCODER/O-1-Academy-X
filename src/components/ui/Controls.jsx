// A choice between a few options, all visible.
export function Segmented({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="flex w-fit flex-wrap gap-0.5 rounded-2xl bg-raised p-1">
      {options.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
          className={`min-h-9 rounded-xl px-3 text-sm font-medium transition ${value === id ? "bg-surface text-ink shadow-sm" : "hover:text-ink"}`}>
          {text}
        </button>
      ))}
    </div>
  );
}

export function Switch({ label, checked, onChange, disabled }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50 ${checked ? "bg-accent" : "bg-line"}`}>
      <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-surface shadow transition ${checked ? "translate-x-5" : ""}`} />
    </button>
  );
}
