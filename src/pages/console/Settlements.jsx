import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";
import PageHeading from "../../components/ui/PageHeading";
import { RequestState } from "../../components/ui/States";
import { call, useConsole } from "../../console/client";
import { BANKS } from "../../content/platform";
import { useAction } from "../../hooks/useAction";
import { usePageTitle } from "../../hooks/usePageTitle";
import { formatMoment, formatPaise, plural } from "../../utils/format";

function Statement({ data }) {
  const rows = [
    ["Collected from customers", data.collected], ["Fees", -data.fees], ["GST on fees", -data.tax], ["Refunds", -data.refunds],
    ["Held for open disputes", -data.disputesHeld], ["Lost disputes", -data.disputesLost], ["Dispute charges + GST", -data.disputeCharges], ["Already paid out", -data.paidOut],
  ].filter(([, amount]) => amount !== 0);
  const [settle, busy] = useAction(() => call("settle"), { success: "Settled" });
  return (
    <section className="panel grid gap-8 p-6 lg:grid-cols-[1fr_1.3fr]">
      <div>
        <h2 className="font-medium">Next settlement</h2>
        <p className="mt-2 text-4xl font-semibold tabular-nums tracking-tight text-ink">{formatPaise(data.due)}</p>
        <p className="mt-2 text-sm">{data.due < 0 ? "Refunds and disputes are larger than sales. The next payments cover it first." : "In production this runs every night. Here you decide when."}</p>
        <Button className="mt-5" busy={busy} disabled={data.due <= 0} onClick={() => settle()}>Run settlement</Button>
        <p className="mt-6 text-sm text-muted">Charges: UPI free, net banking {data.rates.netbanking}%, cards {data.rates.card}%, plus {data.gst}% GST on the fee.</p>
      </div>
      <dl className="grid content-start gap-2.5">
        {rows.map(([label, amount]) => <div key={label} className="flex justify-between gap-4"><dt>{label}</dt><dd className="number text-ink">{formatPaise(amount)}</dd></div>)}
        <div className="flex justify-between gap-4 border-t border-line pt-3 font-medium"><dt className="text-ink">Due to you</dt><dd className="number text-ink">{formatPaise(data.due)}</dd></div>
      </dl>
    </section>
  );
}

function Reconciliation() {
  const history = useConsole("listReconciliations");
  const [fresh, setFresh] = useState(null);
  const [run, busy] = useAction(async () => setFresh(await call("reconcile")));
  const report = fresh ?? history.data?.[0];
  const issues = report ? [...report.captured.map((row) => ({ ...row, result: "The bank had charged this customer. Now recorded as paid." })), ...report.failed.map((row) => ({ ...row, result: "The bank never charged it. Now marked as failed." })), ...report.mismatched.map((row) => ({ ...row, amount: row.ours, result: `Amounts differ: the bank has ${formatPaise(row.theirs)}.` }))] : [];
  return (
    <section className="panel p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl"><h2 className="font-medium">Reconciliation</h2><p className="mt-1 text-sm">Compares our records with the banks'. A payment whose answer was lost is either found and recorded, or closed as failed.</p></div>
        <Button variant="secondary" busy={busy} onClick={() => run()}>{busy ? "Asking the banks" : "Reconcile now"}</Button>
      </div>
      {report && (
        <div role="status" className="mt-5 border-t border-line pt-4">
          <p className="font-medium text-ink">{issues.length ? `${plural(issues.length, "difference")} found and settled.` : "No differences."} {plural(report.matched, "payment")} match.</p>
          <p className="text-sm text-muted">{formatMoment(report.at)}</p>
          {issues.length > 0 && (
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {issues.map((row) => <li key={row.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3 text-sm"><span><Link to={`/console/payments/${row.id}`} className="link number">{row.id}</Link>, {BANKS[row.processor]}<span className="block">{row.result}</span></span><span className="number text-ink">{formatPaise(row.amount)}</span></li>)}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

export default function Settlements() {
  usePageTitle("Settlements");
  const statement = useConsole("statement");
  const settlements = useConsole("listSettlements");
  return (
    <>
      <PageHeading title="Settlements" intro="What you are owed, what was taken off, and whether our records agree with the banks." />
      <div className="grid gap-5 *:min-w-0">
        <RequestState request={statement}>{(data) => <Statement data={data} />}</RequestState>
        <Reconciliation />
        <section>
          <h2 className="mb-3 mt-4 text-xl font-semibold">Past settlements</h2>
          <RequestState request={settlements}>
            {(rows) => rows.length ? (
              <ul className="panel divide-y divide-line">
                {rows.map((row) => <li key={row.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 px-5 py-3.5"><span><span className="number text-sm text-ink">{row.id}</span><span className="block text-sm">{formatMoment(row.at)}, {plural(row.payments, "payment")}</span></span><span className="number text-ink">{formatPaise(row.amount)}</span></li>)}
              </ul>
            ) : <p>None yet.</p>}
          </RequestState>
        </section>
      </div>
    </>
  );
}
