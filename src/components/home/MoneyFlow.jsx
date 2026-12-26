import { useEffect, useRef, useState } from "react";
import { HiCheck } from "react-icons/hi2";
import { chargeEntries, disputeEntries, purchaseEntries, refundEntries, splitPayment } from "../../../backend/shared/money.mjs";
import { chargesFor, instructorBalance, trialBalance } from "../../demo/demoLedger";
import Button from "../ui/Button";

const PRICE = 50000; // paise
const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", trailingZeroDisplay: "stripIfInteger" });
const money = (paise) => rupees.format(paise / 100);
const TEACHER = "you";
const SALE = { price: PRICE, amount: PRICE, instructor: TEACHER };
const ACCOUNT_NAMES = {
  gateway: "Payment gateway", "instructor:you": "Instructor", platform_fees: "Platform fees",
  gateway_fees: "Gateway charge", gst_on_fees: "GST on the charge", disputes_on_hold: "On hold",
};
const TILES = ["gateway", "instructor:you", "platform_fees", "disputes_on_hold"];

// A small working ledger. It uses the same functions as the sandbox, so the maths is the real thing.
export default function MoneyFlow() {
  const [ledger, setLedger] = useState([]);
  const list = useRef(null);
  const { accounts, debits, credits } = trialBalance(ledger);
  const owed = instructorBalance(ledger, TEACHER).balance;
  const openSale = ledger.findLast(({ type, closed }) => type === "Sale" && !closed);
  const dispute = ledger.at(-1)?.type === "Dispute" ? ledger.at(-1) : null;

  useEffect(() => {
    list.current.scrollTop = list.current.scrollHeight;
  }, [ledger]);

  const entry = (type, entries) => ({ type, entries, reference: crypto.randomUUID() });
  const close = (type, entries) => setLedger([...ledger.map((row) => (row === openSale ? { ...row, closed: true } : row)), entry(type, entries)]);
  const sell = () => setLedger([...ledger, entry("Sale", purchaseEntries(SALE)), entry("Charge", chargeEntries(chargesFor(PRICE)))]);
  const refund = () => close("Refund", refundEntries(SALE));
  const report = () => close("Dispute", disputeEntries("opened", SALE));
  const decide = (step, type) => setLedger([...ledger, entry(type, disputeEntries(step, SALE))]);
  const pay = () => setLedger([...ledger, entry("Payout", [{ account: "instructor:you", side: "debit", amount: owed }, { account: "gateway", side: "credit", amount: owed }])]);
  const canReturn = openSale && owed >= splitPayment(PRICE).instructor;

  const rows = ledger.flatMap(({ type, entries, reference }) => entries.map((entry, i) => ({ ...entry, type: i === 0 ? type : "", key: `${reference}-${i}` })));

  return (
    <section className="border-y border-richblack-700 bg-richblack-800">
      <div className="page grid gap-10 py-20 lg:grid-cols-[1fr_1.15fr] lg:items-center lg:py-28">
        <div className="reveal">
          <h2 className="text-4xl font-extrabold leading-none tracking-tight sm:text-6xl">Follow every rupee.</h2>
          <p className="mt-5 max-w-md text-lg">
            Courses here run on a double-entry ledger, the way banks and wallets keep their books. Each sale is split, the gateway takes its charge plus GST, a dispute puts the money on hold, and the two columns always match. Try to break it.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            {dispute ? (
              <>
                <Button onClick={() => decide("refunded", "Refund")}>The student is right</Button>
                <Button variant="secondary" onClick={() => decide("rejected", "Closed")}>The student is wrong</Button>
              </>
            ) : (
              <>
                <Button onClick={sell}>Sell a ₹500 course</Button>
                <Button variant="secondary" onClick={refund} disabled={!canReturn}>Refund it</Button>
                <Button variant="secondary" onClick={report} disabled={!canReturn}>Dispute it</Button>
                <Button variant="secondary" onClick={pay} disabled={owed <= 0}>Pay the instructor</Button>
              </>
            )}
          </div>
          <p className="mt-6">
            Guest mode has the full version: disputes, payouts, reconciliation and a journal of every entry.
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
                    <td className="text-right text-caribbeangreen-100">{side === "debit" && money(amount)}</td>
                    <td className="text-right text-blue-50">{side === "credit" && money(amount)}</td>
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
            <span className="ml-auto text-caribbeangreen-100">{money(debits)}</span>
            <span className="text-blue-50">{money(credits)}</span>
          </div>
          <dl className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {TILES.map((account) => (
              <div key={account} className="flex flex-col-reverse justify-end rounded-lg bg-richblack-800 p-3">
                <dt className="text-richblack-200">{ACCOUNT_NAMES[account]}</dt>
                <dd className="font-mono text-lg font-semibold text-richblack-5 sm:text-xl">{money(accounts.find((row) => row.account === account)?.balance ?? 0)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
