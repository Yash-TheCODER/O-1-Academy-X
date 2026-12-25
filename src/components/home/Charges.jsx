import { useState } from "react";
import { feesFor, FEE_PERCENT } from "../../../backend/core/money.mjs";
import { journalFor } from "../../../backend/core/ledger.mjs";
import { METHODS } from "../../content/platform";
import { formatPaise } from "../../utils/format";
import JournalEntry from "../console/JournalEntry";
import { Segmented } from "../ui/Controls";

const PARTS = [["net", "The merchant keeps", "bg-accent"], ["fee", "Fee", "bg-info"], ["tax", "GST on the fee", "bg-muted"]];

export default function Charges() {
  const [method, setMethod] = useState("card");
  const [rupees, setRupees] = useState(1499);
  const amount = rupees * 100;
  const split = feesFor(method, amount);
  const { entries } = journalFor({ type: "captured", data: { processor: "banyan", ...split } }, { id: "example", amount });

  return (
    <section className="border-y border-line bg-surface">
      <div className="page grid gap-12 py-20 lg:grid-cols-2 lg:items-center lg:py-28">
        <div>
          <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">Where does the money go?</h2>
          <p className="mt-4 max-w-lg text-lg">The fee depends on how the customer pays. GST is charged on the fee, not on the payment. Try your own numbers.</p>
          <label className="mt-8 block">
            <span className="flex items-baseline justify-between font-medium text-ink">Payment <span className="number text-2xl">{formatPaise(amount)}</span></span>
            <input type="range" min="100" max="20000" step="1" value={rupees} onChange={(event) => setRupees(Number(event.target.value))} className="mt-3 w-full text-accent accent-current" />
          </label>
          <div className="mt-6"><Segmented label="Paid with" options={Object.entries(METHODS).map(([id, name]) => [id, `${name}, ${FEE_PERCENT[id]}%`])} value={method} onChange={setMethod} /></div>
        </div>
        <div className="panel bg-bg p-6">
          <div aria-hidden="true" className="flex h-3 gap-0.5 overflow-hidden rounded-full">
            {PARTS.map(([key, , color]) => split[key] > 0 && <span key={key} className={`${color} min-w-1.5 transition-[flex-grow]`} style={{ flexGrow: split[key] }} />)}
          </div>
          <dl className="mt-5 grid gap-2.5">
            {PARTS.map(([key, label, color]) => (
              <div key={key} className="flex items-center gap-3"><span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${color}`} /><dt>{label}</dt><dd className="number ml-auto text-ink">{formatPaise(split[key])}</dd></div>
            ))}
          </dl>
          <h3 className="mb-3 mt-8 font-medium">The same payment in the ledger</h3>
          <JournalEntry entries={entries} />
        </div>
      </div>
    </section>
  );
}
