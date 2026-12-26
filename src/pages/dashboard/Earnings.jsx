import Button from "../../components/ui/Button";
import PageHeading from "../../components/ui/PageHeading";
import Stat from "../../components/ui/Stat";
import { EmptyState, RequestState } from "../../components/ui/States";
import { useAction } from "../../hooks/useAction";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useRequest } from "../../hooks/useRequest";
import { api } from "../../services/apiconnector";
import { formatDate, formatPaise } from "../../utils/format";

const MIN_PAYOUT = 10000; // paise
const EVENTS = { purchase: "Sale", refund: "Refund", payout_request: "Payout", payout_rejected: "Payout returned", dispute_opened: "Dispute, on hold", dispute_rejected: "Dispute closed" };
const PAYOUT_STATUS = { requested: "Waiting for approval", paid: "Sent", rejected: "Returned to your balance" };

export default function Earnings() {
  usePageTitle("Earnings");
  const request = useRequest(() => api.get("/finance/earnings"));
  const [withdraw, busy] = useAction(
    async () => {
      await api.post("/finance/payouts");
      request.reload();
    },
    { success: "Payout requested" }
  );

  return (
    <>
      <PageHeading title="Earnings" />
      <RequestState request={request}>
        {({ data: { available, onHold, payouts, statement } }) => {
          const waiting = payouts.find(({ status }) => status === "requested");
          return (
            <div className="grid gap-10 *:min-w-0">
              <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr_1fr]">
                <div className="rounded-lg border border-caribbeangreen-100/30 bg-caribbeangreen-100/10 p-6">
                  <p className="font-medium">Available to withdraw</p>
                  <p className="font-display text-5xl font-extrabold tabular-nums tracking-tight text-caribbeangreen-100">{formatPaise(available)}</p>
                  <Button className="mt-5" busy={busy} disabled={available < MIN_PAYOUT || Boolean(waiting)} onClick={() => withdraw()}>Request a payout</Button>
                  <p className="mt-2 text-sm">{waiting ? "Your last request is waiting for approval." : available < MIN_PAYOUT ? `You can withdraw from ${formatPaise(MIN_PAYOUT)}.` : "Sent to your bank once the finance team approves it."}</p>
                </div>
                <dl className="contents">
                  <Stat label="On hold" value={formatPaise(onHold)} note="Unlocks 30 days after each sale, when it can no longer be refunded" />
                  <Stat label="Paid out" value={formatPaise(payouts.filter(({ status }) => status === "paid").reduce((sum, { amount }) => sum + amount, 0))} />
                </dl>
              </div>

              {payouts.length > 0 && (
                <section>
                  <h2 className="mb-3 text-2xl font-bold">Payouts</h2>
                  <ul className="divide-y divide-richblack-700 border-y border-richblack-700">
                    {payouts.map((payout) => (
                      <li key={payout._id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-3">
                        <span>{formatDate(payout.createdAt)}</span>
                        <span className="text-richblack-5">{PAYOUT_STATUS[payout.status]} {payout.bankReference && <span className="font-mono text-sm text-richblack-200">{payout.bankReference}</span>}</span>
                        <span className="font-mono text-richblack-5">{formatPaise(payout.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section>
                <h2 className="text-2xl font-bold">Statement</h2>
                <p className="mb-3">You keep 80% of each sale. The amounts below are your share.</p>
                {statement.length === 0 ? (
                  <EmptyState title="No sales yet">Your first sale will show up here within seconds.</EmptyState>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[32rem] text-left">
                      <thead className="border-b border-richblack-600 text-sm text-richblack-200"><tr><th className="py-2 font-medium">Date</th><th className="font-medium">Event</th><th className="font-medium">Details</th><th className="text-right font-medium">Amount</th></tr></thead>
                      <tbody className="divide-y divide-richblack-700">
                        {statement.map((row) => (
                          <tr key={row._id}>
                            <td className="py-3 pr-4">{formatDate(row.createdAt)}</td>
                            <td className="pr-4 text-richblack-5">{EVENTS[row.type]}</td>
                            <td className="pr-4">{row.type.startsWith("payout") ? "" : row.memo}</td>
                            <td className={`text-right font-mono tabular-nums ${row.amount > 0 ? "text-caribbeangreen-100" : "text-richblack-5"}`}>{row.amount > 0 ? "+" : ""}{formatPaise(row.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          );
        }}
      </RequestState>
    </>
  );
}
