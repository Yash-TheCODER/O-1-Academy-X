export default function Stat({ label, value, note }) {
  return (
    <div className="panel flex flex-col-reverse justify-end p-5">
      <dt className="mt-1 text-sm">{label}{note && <span className="block text-muted">{note}</span>}</dt>
      <dd className="text-2xl font-semibold tabular-nums tracking-tight text-ink sm:text-3xl">{value}</dd>
    </div>
  );
}
