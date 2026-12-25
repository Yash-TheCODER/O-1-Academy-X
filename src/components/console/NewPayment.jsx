import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { call } from "../../console/client";
import { useAction } from "../../hooks/useAction";
import Button from "../ui/Button";
import Field from "../ui/Field";
import Modal from "../ui/Modal";

// The same instruments as in backend/core/processors.mjs, described for people.
const INSTRUMENTS = [
  ["ok", "priya@nodal", "UPI. Succeeds."],
  ["ok_card", "4111 1111 1111 1111", "Card. Succeeds, with a fee."],
  ["low_funds", "4000 0000 0000 9995", "Card. The bank says there is not enough money."],
  ["lost_reply", "timeout@nodal", "UPI. The customer is charged, but the bank's reply is lost."],
  ["stolen", "4000 0000 0000 0069", "Card. Reported stolen."],
];

export default function NewPayment({ initial = "ok", onClose }) {
  const [instrument, setInstrument] = useState(INSTRUMENTS.some(([id]) => id === initial) ? initial : "ok");
  const [rupees, setRupees] = useState("1499");
  const key = useRef(crypto.randomUUID()); // one key for this form, however often it is sent
  const navigate = useNavigate();
  const [pay, busy] = useAction(async () => {
    const { payment } = await call(
      "createPayment",
      { amount: Math.round(Number(rupees) * 100), instrument: { test: instrument }, customer: { name: "Priya Sharma", email: `priya+${key.current.slice(0, 6)}@example.com` }, description: "Test payment" },
      key.current
    );
    navigate(`/console/payments/${payment.id}`);
  });

  return (
    <Modal title="New test payment" onClose={onClose}>
      <form onSubmit={(event) => { event.preventDefault(); pay(); }} className="grid gap-5">
        <Field label="Amount in rupees" type="number" min="1" step="0.01" inputMode="decimal" value={rupees} onChange={(event) => setRupees(event.target.value)} />
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">Pay with</legend>
          <div className="divide-y divide-line rounded-xl border border-line">
            {INSTRUMENTS.map(([id, label, about]) => (
              <label key={id} className="relative flex cursor-pointer items-start gap-3 px-3 py-2.5 has-[:checked]:bg-accent-soft">
                <input type="radio" name="instrument" value={id} checked={instrument === id} onChange={() => setInstrument(id)} className="mt-1.5 accent-current text-accent" />
                <span><span className="number block text-sm text-ink">{label}</span><span className="text-sm">{about}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <Button type="submit" busy={busy} disabled={!(Number(rupees) >= 1)}>{busy ? "Paying" : "Pay"}</Button>
      </form>
    </Modal>
  );
}
