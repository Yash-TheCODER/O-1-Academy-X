export default function Stat({ label, value, note }) {
  return (
    <div className="panel flex flex-col-reverse justify-end p-5">
      <dt className="mt-1 text-sm">{label}{note && <span className="block text-richblack-200">{note}</span>}</dt>
      <dd className="font-display text-3xl font-bold tabular-nums text-richblack-5">{value}</dd>
    </div>
  );
}
