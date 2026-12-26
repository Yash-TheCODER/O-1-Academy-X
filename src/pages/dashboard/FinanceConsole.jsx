import { useState } from "react";
import toast from "react-hot-toast";
import { HiCheck, HiChevronDown, HiExclamationTriangle } from "react-icons/hi2";
import { useDispatch } from "react-redux";
import DisputeQueue from "../../components/finance/DisputeQueue";
import Button from "../../components/ui/Button";
import Field from "../../components/ui/Field";
import Modal from "../../components/ui/Modal";
import PageHeading from "../../components/ui/PageHeading";
import { EmptyState, RequestState } from "../../components/ui/States";
import { useAction } from "../../hooks/useAction";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useRequest } from "../../hooks/useRequest";
import { api } from "../../services/apiconnector";
import { completeTask } from "../../slices/guestSlice";
import { formatDate, formatPaise as money, fullName, plural } from "../../utils/format";

const ACCOUNTS = {
  gateway: "Payment gateway", platform_fees: "Platform fees", payouts_pending: "Payouts on their way",
  gateway_fees: "Gateway charges", gst_on_fees: "GST on charges", disputes_on_hold: "Disputes on hold",
};
const EVENTS = {
  purchase: "Sale", refund: "Refund", payout_request: "Payout requested", payout_paid: "Payout sent", payout_rejected: "Payout returned",
  charge: "Gateway charge", dispute_opened: "Dispute opened", dispute_refunded: "Dispute refunded", dispute_rejected: "Dispute rejected",
};
const accountName = (account, names) => ACCOUNTS[account] ?? (names[account] ? `Owed to ${names[account]}` : "Owed to a former instructor");

function TrialBalance({ data: { accounts, debits, credits, balanced, names } }) {
  return (
    <section>
      <div className={`flex flex-wrap items-center gap-4 rounded-t-lg border p-6 ${balanced ? "border-caribbeangreen-100/30 bg-caribbeangreen-100/10" : "border-pink-50/40 bg-pink-50/10"}`}>
        {balanced ? <HiCheck className="text-4xl text-caribbeangreen-100" /> : <HiExclamationTriangle className="text-4xl text-pink-50" />}
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight">{balanced ? "The books balance" : "The books do not balance"}</h2>
          <p>{balanced ? `${money(debits)} in debits, ${money(credits)} in credits.` : `Debits and credits differ by ${money(Math.abs(debits - credits))}.`}</p>
        </div>
      </div>
      <div className="panel overflow-x-auto rounded-t-none border-t-0">
        <table className="w-full min-w-[34rem] text-left">
          <thead className="text-sm text-richblack-200"><tr><th className="px-5 py-3 font-medium">Account</th><th className="text-right font-medium">Debits</th><th className="text-right font-medium">Credits</th><th className="px-5 text-right font-medium">Balance</th></tr></thead>
          <tbody className="divide-y divide-richblack-700 border-t border-richblack-700">
            {accounts.map(({ account, debits: debit, credits: credit, balance }) => (
              <tr key={account} className="font-mono tabular-nums">
                <td className="px-5 py-3 font-sans text-richblack-5">{accountName(account, names)}</td>
                <td className="pl-4 text-right">{money(debit)}</td>
                <td className="pl-4 text-right">{money(credit)}</td>
                <td className="px-5 text-right font-semibold text-richblack-5">{money(balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Reconciliation({ onDone }) {
  const [report, setReport] = useState(null);
  const [run, busy] = useAction(async () => {
    const { data } = await api.post("/finance/reconcile");
    setReport(data);
    onDone();
  });
  return (
    <section className="panel p-6">
      <h2 className="text-2xl font-bold">Reconciliation</h2>
      <p className="mt-1">Compares our records with the payment gateway and adds anything that is missing.</p>
      <Button onClick={() => run()} busy={busy} className="mt-4">{busy ? "Comparing" : "Run reconciliation"}</Button>
      {report && (
        <div role="status" className="mt-5 animate-rise border-t border-richblack-700 pt-4">
          <p className="text-lg font-semibold text-richblack-5">
            {report.orders.recovered + report.ledger.repaired > 0
              ? `Found ${plural(report.orders.recovered, "missing payment")}${report.ledger.repaired ? ` and ${plural(report.ledger.repaired, "missing entry").replace("entrys", "entries")}` : ""}. Now recorded.`
              : "Nothing missing. Both sides agree."}
          </p>
          <p className="mt-1 text-sm">Checked {plural(report.orders.checked, "unfinished order")} and {plural(report.ledger.events, "ledger event")}.</p>
          {report.orders.error && <p className="mt-1 text-sm text-pink-50">The gateway could not be checked: {report.orders.error}</p>}
        </div>
      )}
    </section>
  );
}

function PayoutQueue({ payouts, onDone }) {
  const [selected, setSelected] = useState(null);
  const [reference, setReference] = useState("");
  const [settle, busy] = useAction(async (decision) => {
    const { message } = await api.post("/finance/payouts/settle", { payoutId: selected._id, decision, ...(decision === "paid" && { bankReference: reference }) });
    toast.success(message);
    setSelected(null);
    setReference("");
    onDone();
  });
  const waiting = payouts.filter(({ status }) => status === "requested");

  return (
    <section className="panel p-6">
      <h2 className="text-2xl font-bold">Payouts to approve</h2>
      {waiting.length === 0 ? (
        <p className="mt-1">Nobody is waiting.</p>
      ) : (
        <ul className="mt-3 divide-y divide-richblack-700">
          {waiting.map((payout) => (
            <li key={payout._id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <span className="flex-1"><span className="block font-medium text-richblack-5">{fullName(payout.instructor)}</span><span className="text-sm">Asked on {formatDate(payout.createdAt)}</span></span>
              <span className="font-mono text-lg text-richblack-5">{money(payout.amount)}</span>
              <Button size="sm" onClick={() => setSelected(payout)}>Review</Button>
            </li>
          ))}
        </ul>
      )}
      {selected && (
        <Modal title={`Pay ${fullName(selected.instructor)}`} onClose={() => setSelected(null)} width="max-w-md">
          <p className="font-mono text-4xl font-bold text-richblack-5">{money(selected.amount)}</p>
          <p className="mt-2">Send the bank transfer, then record its reference number here.</p>
          <form className="mt-5 grid gap-5" onSubmit={(event) => { event.preventDefault(); settle("paid"); }}>
            <Field label="Bank reference (UTR)" value={reference} onChange={(event) => setReference(event.target.value)} placeholder="UTR40281734" />
            <div className="flex flex-wrap justify-end gap-3">
              <Button variant="secondary" busy={busy} onClick={() => settle("rejected")}>Return to balance</Button>
              <Button type="submit" busy={busy} disabled={!reference.trim()}>Mark as paid</Button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}

function Journal({ version }) {
  const [page, setPage] = useState(1);
  const dispatch = useDispatch();
  const request = useRequest(() => api.get("/finance/journal", { page }), [page, version]);
  return (
    <section>
      <h2 className="text-2xl font-bold">Journal</h2>
      <p className="mb-4">Every movement of money, newest first. Open one to see both sides of it.</p>
      <RequestState request={request}>
        {({ data, names, pagination }) =>
          data.length === 0 ? (
            <EmptyState title="No entries yet">The first sale will create one.</EmptyState>
          ) : (
            <>
              <div className="panel divide-y divide-richblack-700">
                {data.map((entry) => (
                  <details key={entry._id} className="group" onToggle={(event) => event.currentTarget.open && dispatch(completeTask("journal"))}>
                    <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-richblack-700">
                      <HiChevronDown className="transition group-open:rotate-180" />
                      <span className="w-36 font-medium text-richblack-5">{EVENTS[entry.type]}</span>
                      <span className="min-w-0 flex-1 truncate">{entry.memo}</span>
                      <span className="text-sm text-richblack-200">{formatDate(entry.createdAt)}</span>
                      <span className="w-28 text-right font-mono text-richblack-5">{money(entry.entries.filter(({ side }) => side === "debit").reduce((sum, { amount }) => sum + amount, 0))}</span>
                    </summary>
                    <div className="overflow-x-auto bg-richblack-900 px-5 py-4">
                      <table className="w-full font-mono text-sm">
                        <thead className="text-left text-richblack-200"><tr><th className="pb-2 font-medium">Account</th><th className="pb-2 text-right font-medium">Debit</th><th className="pb-2 text-right font-medium">Credit</th></tr></thead>
                        <tbody>
                          {entry.entries.map(({ account, side, amount }) => (
                            <tr key={account}>
                              <td className="py-1">{accountName(account, names)}</td>
                              <td className="text-right text-caribbeangreen-100">{side === "debit" && money(amount)}</td>
                              <td className="text-right text-blue-50">{side === "credit" && money(amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="mt-3 break-all font-mono text-xs text-richblack-300">{entry.reference}</p>
                    </div>
                  </details>
                ))}
              </div>
              {pagination.totalPages > 1 && (
                <nav aria-label="Journal pages" className="mt-5 flex items-center justify-center gap-4 text-sm">
                  <Button size="sm" variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</Button>
                  Page {page} of {pagination.totalPages}
                  <Button size="sm" variant="secondary" disabled={page === pagination.totalPages} onClick={() => setPage(page + 1)}>Older</Button>
                </nav>
              )}
            </>
          )
        }
      </RequestState>
    </section>
  );
}

export default function FinanceConsole() {
  usePageTitle("Finance");
  const [version, setVersion] = useState(0);
  const overview = useRequest(() => api.get("/finance/overview"), [version]);
  const refresh = () => setVersion(version + 1);

  return (
    <>
      <PageHeading title="Finance" />
      <RequestState request={overview}>
        {({ data }) => (
          <div className="grid gap-10 *:min-w-0">
            <TrialBalance data={data} />
            <div className="grid items-start gap-5 xl:grid-cols-2">
              <Reconciliation onDone={refresh} />
              <PayoutQueue payouts={data.payouts} onDone={refresh} />
            </div>
            <DisputeQueue version={version} onDone={refresh} />
            <Journal version={version} />
          </div>
        )}
      </RequestState>
    </>
  );
}
