import { useRef, useState } from "react";
import { call } from "../../console/client";
import { useAction } from "../../hooks/useAction";
import { api } from "../../services/apiconnector";
import { formatRupees } from "../../utils/format";
import Button from "../ui/Button";
import Modal from "../ui/Modal";

const WAYS = [
  ["ok", "UPI", "priya@nodal"],
  ["ok_card", "Card", "•••• 1111"],
  ["low_funds", "Card without enough money", "•••• 9995"],
  ["lost_reply", "UPI, and the bank's reply gets lost", "timeout@nodal"],
];

// The checkout of a shop that uses Nodal. The payment is made by the same engine as every
// other one, so it shows up in the console a moment later.
export default function SandboxCheckout({ order, courseIds, onPaid, onClose }) {
  const [way, setWay] = useState("ok");
  const [problem, setProblem] = useState(null);
  const attempt = useRef({ way, key: crypto.randomUUID() });

  const [pay, busy] = useAction(async () => {
    setProblem(null);
    // Sending the same choice again is a retry. Another way to pay is a new attempt.
    if (attempt.current.way !== way) attempt.current = { way, key: crypto.randomUUID() };
    const { payment } = await call(
      "createPayment",
      { amount: order.amount, instrument: { test: way }, customer: { name: "Sandbox Visitor", email: "visitor@example.com" }, description: order.description },
      attempt.current.key
    );
    if (payment.capturedAt) {
      await api.post("/payment/verifyPayment", { paymentId: payment.id, courses: courseIds });
      return onPaid();
    }
    const { headline, next } = await call("explain", payment.id);
    return setProblem({ headline, next, id: payment.id });
  });

  return (
    <Modal title="Pay with Nodal" onClose={onClose} width="max-w-md">
      <p className="text-sm">{order.description}</p>
      <p className="text-4xl font-semibold tabular-nums tracking-tight text-ink">{formatRupees(order.amount / 100)}</p>
      <form onSubmit={(event) => { event.preventDefault(); pay(); }} className="mt-5">
        <fieldset className="divide-y divide-line rounded-xl border border-line">
          <legend className="sr-only">How to pay</legend>
          {WAYS.map(([id, label, detail]) => (
            <label key={id} className="flex cursor-pointer items-center gap-3 px-3 py-3 has-[:checked]:bg-accent-soft">
              <input type="radio" name="way" checked={way === id} onChange={() => setWay(id)} className="text-accent accent-current" />
              <span className="flex-1 text-ink">{label}</span><span className="number text-sm text-muted">{detail}</span>
            </label>
          ))}
        </fieldset>
        {problem && <div role="alert" className="mt-4 rounded-xl bg-raised p-4"><p className="font-medium text-ink">{problem.headline}</p><p className="mt-1 text-sm">{problem.next}</p><a href={`/console/payments/${problem.id}`} className="link mt-2 inline-block text-sm">See what happened</a></div>}
        <Button type="submit" size="lg" busy={busy} className="mt-5 w-full">{busy ? "Paying" : `Pay ${formatRupees(order.amount / 100)}`}</Button>
        <p className="mt-3 text-center text-sm text-muted">Test mode. No real money moves.</p>
      </form>
    </Modal>
  );
}
