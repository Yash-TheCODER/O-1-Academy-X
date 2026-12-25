// Two single-series charts. One hue each, values in text colours, and a real table for screen readers.

// Magnitude per item: long names stay readable because the bars are horizontal.
export function BarList({ title, rows }) {
  const max = Math.max(...rows.map(({ value }) => value), 1);
  return (
    <figure className="panel p-5">
      <figcaption className="mb-4 font-semibold text-richblack-5">{title}</figcaption>
      <ul className="grid gap-4">
        {rows.map(({ id, label, value }) => (
          <li key={id}>
            <div className="mb-1.5 flex justify-between gap-4 text-sm">
              <span className="truncate">{label}</span>
              <span className="font-mono tabular-nums text-richblack-5">{value.toLocaleString("en-IN")}</span>
            </div>
            <div className="h-3">
              <div className="h-full min-w-1 rounded-r bg-blue-50" style={{ width: `${(value / max) * 100}%` }} />
            </div>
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

// Change over time in a handful of months.
export function ColumnChart({ title, unit, points }) {
  const top = Math.max(niceCeiling(Math.max(...points.map(({ value }) => value))), 4);
  const ticks = [top, top / 2, 0];
  return (
    <figure className="panel flex flex-col p-5">
      <figcaption className="mb-4 font-semibold text-richblack-5">{title}</figcaption>
      <div aria-hidden="true" className="relative min-h-56 flex-1 pl-9">
        {ticks.map((tick) => (
          <div key={tick} className="absolute inset-x-0 border-t border-richblack-700" style={{ bottom: `calc(1.75rem + (100% - 2.75rem) * ${tick / top})` }}>
            <span className="absolute -top-2 left-0 bg-richblack-800 pr-2 text-xs tabular-nums text-richblack-200">{tick}</span>
          </div>
        ))}
        <div className="absolute inset-0 left-9 flex items-stretch">
          {points.map(({ label, value }, i) => (
            <div key={label} className="group flex flex-1 flex-col items-center justify-end">
              <span className={`mb-1 font-mono text-sm text-richblack-5 transition-opacity ${i === points.length - 1 ? "" : "opacity-0 group-hover:opacity-100"}`}>{value}</span>
              <div className="w-3/5 max-w-10 rounded-t bg-blue-50 transition-colors group-hover:bg-blue-25" style={{ height: `calc((100% - 2.75rem) * ${value / top})` }} />
              <span className="flex h-7 items-end text-xs text-richblack-100">{label}</span>
            </div>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>{points.map(({ label, value }) => <tr key={label}><th scope="row">{label}</th><td>{value} {unit}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
