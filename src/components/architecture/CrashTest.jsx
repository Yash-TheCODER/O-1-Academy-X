import { useState } from "react";
import { crashAt, STEPS } from "../../content/crashes";
import { useAction } from "../../hooks/useAction";
import Button from "../ui/Button";
import { PaymentStatus } from "../ui/Status";

function Step({ step, number }) {
  const [result, setResult] = useState(null);
  const [crash, busy] = useAction(async () => setResult(await crashAt(step.id)));
  return (
    <li className="grid gap-x-8 gap-y-3 p-5 sm:p-6 lg:grid-cols-[1fr_1.25fr]">
      <div className="flex gap-4">
        <span aria-hidden="true" className="number grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-soft text-sm text-ink">{number}</span>
        <div><h3 className="text-lg font-medium">{step.step}</h3><p className="text-sm">Saved now: {step.saved.charAt(0).toLowerCase() + step.saved.slice(1)}.</p></div>
      </div>
      <div>
        <Button size="sm" variant="secondary" busy={busy} onClick={() => crash()}>{result ? "Stop it again" : "Stop the server here"}</Button>
        <div aria-live="polite">
          {result && (
            <div key={result.status} className="mt-3 animate-rise">
              <p>{step.recovery}</p>
              <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
                <div><dt className="text-muted">Payment</dt><dd><PaymentStatus value={result.status} /></dd></div>
                <div><dt className="text-muted">Times charged</dt><dd className="number text-ink">{result.charges}</dd></div>
                <div><dt className="text-muted">Ledger</dt><dd className="text-ink">{result.balanced ? "Balanced" : "Does not balance"}</dd></div>
              </dl>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

export default function CrashTest() {
  return <ol className="panel divide-y divide-line">{STEPS.map((step, i) => <Step key={step.id} step={step} number={i + 1} />)}</ol>;
}
