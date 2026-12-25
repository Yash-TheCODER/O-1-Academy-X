import { useState } from "react";
import { HiChevronDown } from "react-icons/hi2";
import { Link } from "react-router-dom";
import JournalEntry from "../../components/console/JournalEntry";
import PageHeading from "../../components/ui/PageHeading";
import Pager from "../../components/ui/Pager";
import { EmptyState, RequestState } from "../../components/ui/States";
import Status from "../../components/ui/Status";
import { useConsole } from "../../console/client";
import { ACCOUNTS, JOURNAL } from "../../content/platform";
import { usePageTitle } from "../../hooks/usePageTitle";
import { formatMoment, formatPaise } from "../../utils/format";

const sizeOf = (entries) => entries.reduce((sum, { side, amount }) => (side === "debit" ? sum + amount : sum), 0);

export default function Ledger() {
  usePageTitle("Ledger");
  const [page, setPage] = useState(1);
  const request = useConsole("ledger", { page });
  return (
    <>
      <PageHeading title="Ledger" intro="Every rupee has two sides here. Entries are only ever added, and balances are added up from them each time." />
      <RequestState request={request}>
        {({ accounts, debits, credits, balanced, journal, totalPages }) => (
          <div className="grid gap-8 *:min-w-0">
            <section className="panel overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
                <h2 className="font-medium">Trial balance</h2>
                <Status tone={balanced ? "good" : "bad"}>{balanced ? "Both sides are equal" : `They differ by ${formatPaise(Math.abs(debits - credits))}`}</Status>
              </div>
              <table className="w-full min-w-[40rem] text-left">
                <thead className="text-sm text-muted"><tr><th className="px-5 py-3 font-medium">Account</th><th className="px-3 text-right font-medium">Debits</th><th className="px-3 text-right font-medium">Credits</th><th className="px-5 text-right font-medium">Balance</th></tr></thead>
                <tbody className="divide-y divide-line border-y border-line">
                  {accounts.map((row) => (
                    <tr key={row.account}>
                      <td className="px-5 py-2.5"><span className="text-ink">{ACCOUNTS[row.account]?.[0] ?? row.account}</span><span className="block text-sm text-muted">{ACCOUNTS[row.account]?.[1]}</span></td>
                      <td className="number px-3 text-right">{formatPaise(row.debits)}</td><td className="number px-3 text-right">{formatPaise(row.credits)}</td><td className="number px-5 text-right text-ink">{formatPaise(row.balance)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot><tr className="font-medium text-ink"><td className="px-5 py-3">Total</td><td className="number px-3 text-right">{formatPaise(debits)}</td><td className="number px-3 text-right">{formatPaise(credits)}</td><td /></tr></tfoot>
              </table>
            </section>
            <section>
              <h2 className="mb-3 text-xl font-semibold">Journal</h2>
              {journal.length === 0 ? <EmptyState title="No entries yet">The first payment writes one.</EmptyState> : (
                <div className="panel divide-y divide-line">
                  {journal.map((entry) => (
                    <details key={entry.reference} className="group">
                      <summary className="flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-raised">
                        <HiChevronDown aria-hidden="true" className="text-muted transition group-open:rotate-180" />
                        <span className="w-32 font-medium text-ink">{JOURNAL[entry.type]}</span><span className="min-w-0 flex-1 truncate">{entry.memo}</span>
                        <span className="text-sm text-muted">{formatMoment(entry.at)}</span><span className="number w-28 text-right text-ink">{formatPaise(sizeOf(entry.entries))}</span>
                      </summary>
                      <div className="bg-bg px-5 py-4"><JournalEntry entries={entry.entries} /><p className="number mt-3 break-all text-xs text-muted">{entry.reference}{entry.paymentId && <> <Link to={`/console/payments/${entry.paymentId}`} className="link font-sans">See the payment</Link></>}</p></div>
                    </details>
                  ))}
                </div>
              )}
              <Pager label="Journal pages" page={page} totalPages={totalPages} onChange={setPage} />
            </section>
          </div>
        )}
      </RequestState>
    </>
  );
}
