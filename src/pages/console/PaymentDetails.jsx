import { useState } from "react";
import { HiArrowLeft, HiOutlineSparkles } from "react-icons/hi2";
import { Link, useParams } from "react-router-dom";
import { AssistantSource } from "../../components/console/Assistant";
import JournalEntry from "../../components/console/JournalEntry";
import OpenDispute from "../../components/console/OpenDispute";
import RefundDialog from "../../components/console/RefundDialog";
import Timeline from "../../components/console/Timeline";
import Button from "../../components/ui/Button";
import { RequestState } from "../../components/ui/States";
import { DeliveryStatus, DisputeStatus, PaymentStatus } from "../../components/ui/Status";
import { useConsole } from "../../console/client";
import { JOURNAL, METHODS } from "../../content/platform";
import { usePageTitle } from "../../hooks/usePageTitle";
import { formatPaise } from "../../utils/format";

function Explanation({ id }) {
  const { data } = useConsole("explain", id);
  return (
    <section className="rounded-2xl bg-info-soft p-5" aria-live="polite">
      {data ? (
        <>
          <h2 className="flex items-start gap-2 text-lg font-semibold"><HiOutlineSparkles aria-hidden="true" className="mt-1 shrink-0 text-info" /> {data.headline}</h2>
          <p className="mt-1">{data.detail}</p>
          <p className="mt-2 font-medium text-ink">{data.next}</p>
          <AssistantSource source={data.source} />
        </>
      ) : (
        <div className="skeleton h-24" />
      )}
    </section>
  );
}

function Charges({ payment }) {
  const rows = [["Customer paid", payment.amount], ["Fee", -payment.fee], ["GST on the fee, 18%", -payment.tax], ...(payment.refunded ? [["Refunded", -payment.refunded]] : [])];
  if (payment.dispute?.status === "lost") rows.push(["Lost dispute", -payment.dispute.amount], ["Dispute charge + GST", -(payment.dispute.fee + payment.dispute.tax)]);
  return (
    <section className="panel p-5">
      <h2 className="font-medium">Charges</h2>
      <dl className="mt-3 grid gap-2 text-sm">
        {rows.map(([label, amount]) => <div key={label} className="flex justify-between gap-4"><dt>{label}</dt><dd className="number text-ink">{formatPaise(amount)}</dd></div>)}
        <div className="flex justify-between gap-4 border-t border-line pt-2 text-base font-medium"><dt className="text-ink">You keep</dt><dd className="number text-ink">{formatPaise(rows.reduce((sum, [, amount]) => sum + amount, 0))}</dd></div>
      </dl>
    </section>
  );
}

export default function PaymentDetails() {
  const { id } = useParams();
  const request = useConsole("getPayment", id);
  const [dialog, setDialog] = useState(null);
  usePageTitle("Payment");

  return (
    <>
      <Link to="/console/payments" className="mb-5 inline-flex min-h-10 items-center gap-2 text-sm hover:text-ink"><HiArrowLeft /> Payments</Link>
      <RequestState request={request}>
        {({ payment, events, journal, deliveries }) => {
          const captured = Boolean(payment.capturedAt);
          const disputeActive = ["open", "under_review"].includes(payment.dispute?.status);
          return (
            <>
              <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
                <div>
                  <h1 className="text-4xl font-semibold tabular-nums tracking-tight">{formatPaise(payment.amount)}</h1>
                  <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1"><PaymentStatus value={payment.status} />{payment.dispute && <DisputeStatus value={payment.dispute.status} />}<span className="number break-all text-sm text-muted">{payment.id}</span></p>
                </div>
                {captured && (
                  <div className="flex flex-wrap gap-3">
                    {!payment.dispute && payment.status !== "refunded" && <Button variant="secondary" onClick={() => setDialog("dispute")}>Simulate a dispute</Button>}
                    {payment.dispute?.status === "open" && <Button to="/console/disputes">Answer the dispute</Button>}
                    {payment.refunded < payment.amount && payment.dispute?.status !== "lost" && <Button variant="secondary" disabled={disputeActive} title={disputeActive ? "Not while the payment is in dispute" : undefined} onClick={() => setDialog("refund")}>Refund</Button>}
                  </div>
                )}
              </div>

              <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
                <div className="grid gap-5 *:min-w-0">
                  <Explanation id={id} />
                  <section className="panel p-5"><h2 className="mb-5 font-medium">What happened</h2><Timeline events={events} /></section>
                  {journal.length > 0 && (
                    <section className="panel p-5">
                      <h2 className="font-medium">In the ledger</h2>
                      <div className="mt-4 grid gap-7">{journal.map((entry) => <div key={entry.reference}><h3 className="mb-2 text-sm font-medium">{JOURNAL[entry.type]}</h3><JournalEntry entries={entry.entries} /></div>)}</div>
                    </section>
                  )}
                </div>
                <div className="grid gap-5 *:min-w-0">
                  {captured && <Charges payment={payment} />}
                  <section className="panel p-5">
                    <h2 className="font-medium">Details</h2>
                    <dl className="mt-3 grid gap-3 text-sm">
                      {[["Customer", payment.customer.name], ["Email", payment.customer.email], ["Paid with", `${METHODS[payment.method]}, ${payment.instrument.label}`], ["For", payment.description], ["Risk score", `${payment.risk?.score ?? 0} of 100`]].map(([label, value]) => (
                        <div key={label}><dt className="text-muted">{label}</dt><dd className="break-words text-ink">{value}</dd></div>
                      ))}
                    </dl>
                  </section>
                  {deliveries.length > 0 && (
                    <section className="panel p-5">
                      <h2 className="flex justify-between font-medium">Webhooks <Link to="/console/webhooks" className="link text-sm">All</Link></h2>
                      <ul className="mt-3 grid gap-2 text-sm">{deliveries.map((delivery) => <li key={delivery.id} className="flex flex-wrap justify-between gap-x-4"><span className="number">{delivery.event}</span><DeliveryStatus value={delivery.status} /></li>)}</ul>
                    </section>
                  )}
                </div>
              </div>
              {dialog === "refund" && <RefundDialog payment={payment} onClose={() => setDialog(null)} />}
              {dialog === "dispute" && <OpenDispute paymentId={id} onClose={() => setDialog(null)} />}
            </>
          );
        }}
      </RequestState>
    </>
  );
}
