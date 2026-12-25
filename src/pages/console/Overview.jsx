import { Link } from "react-router-dom";
import Assistant from "../../components/console/Assistant";
import PaymentTable from "../../components/console/PaymentTable";
import Tour from "../../components/console/Tour";
import TrafficButton from "../../components/console/TrafficButton";
import { ColumnChart } from "../../components/ui/Charts";
import PageHeading from "../../components/ui/PageHeading";
import Stat from "../../components/ui/Stat";
import { EmptyState, RequestState } from "../../components/ui/States";
import Status from "../../components/ui/Status";
import { useConsole } from "../../console/client";
import { usePageTitle } from "../../hooks/usePageTitle";
import { formatPaise, formatRupees } from "../../utils/format";

const HOUR = 60 * 60 * 1000;
const compactRupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 });

// The engine only reports hours that had payments. The chart needs the quiet ones too.
const fillHours = ({ since, byHour }) => {
  const volumes = new Map(byHour.map(({ hour, volume }) => [hour, volume]));
  const start = Math.floor(new Date(since).getTime() / HOUR) * HOUR;
  return Array.from({ length: 25 }, (_, i) => {
    const time = new Date(start + i * HOUR);
    return { label: time.toLocaleTimeString("en-IN", { hour: "numeric" }), value: (volumes.get(time.toISOString().slice(0, 13)) ?? 0) / 100 };
  });
};

export default function Overview() {
  usePageTitle("Console");
  const request = useConsole("overview");
  return (
    <>
      <PageHeading title="Overview" intro="The last 24 hours of a payments platform. Every number comes from the same engine that the API uses."><TrafficButton className="md:hidden" /></PageHeading>
      <Tour />
      <RequestState request={request}>
        {(data) => {
          const finished = data.payments - data.pending;
          return (
            <div className="grid gap-5 *:min-w-0">
              <dl className="grid grid-cols-2 gap-5 xl:grid-cols-4">
                <Stat label="Collected" value={formatRupees(data.volume / 100)} note={`${data.captured} payments`} />
                <Stat label="Success rate" value={finished ? `${Math.round((data.captured / finished) * 1000) / 10}%` : "None yet"} note={`${data.failed} failed, ${data.blocked} blocked`} />
                <Stat label="Sent to another bank" value={data.rerouted} note="Would have failed otherwise" />
                <Stat label="Ledger difference" value={formatPaise(data.ledger.debits - data.ledger.credits)} note="Debits minus credits" />
              </dl>
              <div className="grid gap-5 *:min-w-0 xl:grid-cols-[1.8fr_1fr]">
                <ColumnChart title="Collected per hour" points={fillHours(data)} format={(value) => compactRupees.format(value)} labelEvery={4} />
                <section className="panel p-5">
                  <h2 className="flex items-center justify-between font-medium">Banks <Link to="/console/routing" className="link text-sm">Routing</Link></h2>
                  <ul className="mt-2 divide-y divide-line">
                    {data.processors.map((bank) => (
                      <li key={bank.id} className="py-3">
                        <div className="flex items-center justify-between gap-4"><span className="font-medium text-ink">{bank.name}</span><Status tone={!bank.up ? "bad" : bank.breaker === "closed" ? "good" : "warn"}>{!bank.up ? "Down" : bank.breaker === "closed" ? "Up" : "Recovering"}</Status></div>
                        <p className="mt-0.5 text-sm">{bank.attempts ? `Approved ${bank.approved} of ${bank.attempts}` : "No payments today"}</p>
                      </li>
                    ))}
                  </ul>
                  {data.pending > 0 && <p className="border-t border-line pt-3 text-sm">{data.pending} waiting for a bank's answer. <Link to="/console/settlements" className="link">Reconcile</Link></p>}
                </section>
              </div>
              <div id="ask" className="scroll-mt-24"><Assistant /></div>
              <section>
                <h2 className="mb-3 mt-4 flex items-baseline justify-between text-xl font-semibold">Latest payments <Link to="/console/payments" className="link text-sm">See all</Link></h2>
                {data.latest.length ? <PaymentTable payments={data.latest} /> : <EmptyState title="No payments yet">Start live traffic, or make a test payment.</EmptyState>}
              </section>
            </div>
          );
        }}
      </RequestState>
    </>
  );
}
