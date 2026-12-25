import { useEffect, useRef, useState } from "react";
import { HiCheck } from "react-icons/hi2";
import { instructorBalance, purchaseEntries, trialBalance } from "../../demo/demoLedger";
import { formatRupees } from "../../utils/format";
import Button from "../ui/Button";

const PRICE = 50000; // paise
const TEACHER = "you";
const ACCOUNT_NAMES = { gateway: "Payment gateway", "instructor:you": "Instructor", platform_fees: "Platform fees" };

const opposite = { debit: "credit", credit: "debit" };

// A small working ledger. It uses the same functions as the sandbox, so the maths is the real thing.
export default function MoneyFlow() {
  const [ledger, setLedger] = useState([]);
  const list = useRef(null);
  const { accounts, debits, credits } = trialBalance(ledger);
  const owed = instructorBalance(ledger, TEACHER).balance;
  const refundable = ledger.findLast(({ type, reference }) => type === "Sale" && !ledger.some((entry) => entry.reference === `${reference}-refund`));
  const canRefund = refundable && owed >= 40000;

  useEffect(() => {
    list.current.scrollTop = list.current.scrollHeight;
  }, [ledger]);

  const add = (type, entries, reference = `${ledger.length}`) => setLedger([...ledger, { type, entries, reference }]);
  const sell = () => add("Sale", purchaseEntries({ price: PRICE, instructor: TEACHER }));
  const refund = () => add("Refund", refundable.entries.map((entry) => ({ ...entry, side: opposite[entry.side] })), `${refundable.reference}-refund`);
  const pay = () => add("Payout", [{ account: "instructor:you", side: "debit", amount: owed }, { account: "gateway", side: "credit", amount: owed }]);

  const rows = ledger.flatMap(({ type, entries, reference }) => entries.map((entry, i) => ({ ...entry, type: i === 0 ? type : "", key: `${reference}-${i}` })));

  return (
    <section className="bg-caribbeangreen-100 text-richblack-900">
      <div className="page grid gap-10 py-20 lg:grid-cols-[1fr_1.15fr] lg:items-center lg:py-28">
        <div className="reveal">
          <h2 className="text-4xl font-extrabold leading-none tracking-tight text-richblack-900 sm:text-6xl">Follow every rupee.</h2>
          <p className="mt-5 max-w-md text-lg">
            Courses here run on a double-entry ledger, the way banks and wallets keep their books. Each sale is split, each refund is reversed, and the two columns always match. Try to break it.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button variant="dark" onClick={sell}>Sell a ₹500 course</Button>
            <Button variant="outlineDark" onClick={refund} disabled={!canRefund}>Refund it</Button>
            <Button variant="outlineDark" onClick={pay} disabled={owed === 0}>Pay the instructor</Button>
          </div>
          <p className="mt-6">
            Guest mode has the full version: payouts, reconciliation and a journal of every entry.
          </p>
        </div>

        <div className="rounded-xl bg-richblack-900 p-4 text-richblack-50 sm:p-6">
          <div ref={list} className="h-72 overflow-y-auto scroll-smooth" tabIndex={0} role="region" aria-label="Ledger entries">
            <table className="w-full font-mono text-sm sm:text-base">
              <thead className="sticky top-0 bg-richblack-900 text-left text-sm text-richblack-200">
                <tr><th className="py-2 font-medium">Event</th><th className="font-medium">Account</th><th className="text-right font-medium">Debit</th><th className="text-right font-medium">Credit</th></tr>
              </thead>
              <tbody>
                {rows.map(({ key, type, account, side, amount }) => (
                  <tr key={key} className={`animate-rise ${type ? "border-t border-richblack-700" : ""}`}>
                    <td className="py-1.5 pr-2 font-semibold text-richblack-5">{type}</td>
                    <td className="pr-2">{ACCOUNT_NAMES[account]}</td>
                    <td className="text-right text-caribbeangreen-100">{side === "debit" && formatRupees(amount / 100)}</td>
                    <td className="text-right text-blue-50">{side === "credit" && formatRupees(amount / 100)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <p className="grid h-48 place-items-center text-center text-richblack-200">Nothing sold yet. Press the first button.</p>}
          </div>
          <div className="mt-3 flex items-center gap-4 border-t-2 border-richblack-600 pt-4 font-mono">
            <span className="flex items-center gap-2 font-sans font-semibold text-richblack-5">
              <HiCheck className="rounded-full bg-caribbeangreen-100 p-0.5 text-xl text-richblack-900" /> Balanced
            </span>
            <span className="ml-auto text-caribbeangreen-100">{formatRupees(debits / 100)}</span>
            <span className="text-blue-50">{formatRupees(credits / 100)}</span>
          </div>
          <dl className="mt-5 grid grid-cols-3 gap-3 text-sm">
            {Object.entries(ACCOUNT_NAMES).map(([account, name]) => (
              <div key={account} className="flex flex-col-reverse justify-end rounded-lg bg-richblack-800 p-3">
                <dt className="text-richblack-200">{name}</dt>
                <dd className="font-mono text-lg font-semibold text-richblack-5 sm:text-xl">{formatRupees((accounts.find((row) => row.account === account)?.balance ?? 0) / 100)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
