// Single-series charts. One hue each, values in text colours, and a real table for screen readers.

// Magnitude per item: long names stay readable because the bars are horizontal.
export function BarList({ title, rows }) {
  const max = Math.max(...rows.map(({ value }) => value), 1);
  return (
    <figure className="panel p-5">
      <figcaption className="mb-4 font-medium text-ink">{title}</figcaption>
      <ul className="grid gap-4">
        {rows.map(({ id, label, value }) => (
          <li key={id}>
            <div className="mb-1.5 flex justify-between gap-4 text-sm"><span className="truncate">{label}</span><span className="number text-ink">{value.toLocaleString("en-IN")}</span></div>
            <div className="h-3"><div className="h-full min-w-1 rounded-r bg-info" style={{ width: `${(value / max) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </figure>
  );
}

const niceCeiling = (max) => {
  const step = 10 ** Math.floor(Math.log10(Math.max(max, 1)));
  return [1, 2, 4, 5, 10].map((n) => n * step).find((n) => n >= max);
};

// Change over time. `format` turns a value into its label, `points` are evenly spaced.
export function ColumnChart({ title, points, format = (value) => value, unit = "", labelEvery = 1 }) {
  const top = Math.max(niceCeiling(Math.max(...points.map(({ value }) => value), 0)), 4);
  return (
    <figure className="panel flex flex-col p-5">
      <figcaption className="mb-4 font-medium text-ink">{title}</figcaption>
      <div aria-hidden="true" className="relative min-h-56 flex-1 pl-12">
        {[1, 0.5, 0].map((share) => (
          <div key={share} className="absolute inset-x-0 border-t border-line" style={{ bottom: `calc(1.75rem + (100% - 3.25rem) * ${share})` }}>
            <span className="absolute -top-2 left-0 bg-surface pr-2 text-xs tabular-nums text-muted">{format(top * share)}</span>
          </div>
        ))}
        <div className="absolute inset-0 left-12 flex items-stretch">
          {points.map(({ label, value }, i) => (
            <div key={`${label}-${i}`} className="group relative flex min-w-0 flex-1 flex-col items-center justify-end">
              <span className="pointer-events-none absolute bottom-full z-10 -mb-6 hidden whitespace-nowrap rounded bg-ink px-2 py-1 text-xs text-bg group-hover:block">{label}: {format(value)} {unit}</span>
              <div className="w-3/5 max-w-10 rounded-t bg-info transition-opacity group-hover:opacity-70" style={{ height: `calc((100% - 3.25rem) * ${value / top})` }} />
              <span className="flex h-7 items-end whitespace-nowrap text-xs text-muted">{i % labelEvery === 0 ? label : ""}</span>
            </div>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>{points.map(({ label, value }, i) => <tr key={`${label}-${i}`}><th scope="row">{label}</th><td>{format(value)} {unit}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
