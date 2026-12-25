import { useState } from "react";
import { call } from "../../console/client";
import { useAction } from "../../hooks/useAction";
import { formatPaise } from "../../utils/format";
import Button from "../ui/Button";
import Field from "../ui/Field";
import Modal from "../ui/Modal";

export default function RefundDialog({ payment, onClose }) {
  const left = payment.amount - payment.refunded;
  const [rupees, setRupees] = useState(String(left / 100));
  const [reason, setReason] = useState("");
  const amount = Math.round(Number(rupees) * 100);
  const [refund, busy] = useAction(async () => {
    await call("refund", payment.id, { amount, reason });
    onClose();
  }, { success: "Refunded" });

  return (
    <Modal title="Refund this payment" onClose={onClose} width="max-w-md">
      <form onSubmit={(event) => { event.preventDefault(); refund(); }} className="grid gap-5">
        <Field label="Amount in rupees" type="number" step="0.01" min="0.01" max={left / 100} value={rupees} onChange={(event) => setRupees(event.target.value)} hint={`Up to ${formatPaise(left)}. The fee is not returned.`} error={amount > left ? "That is more than what is left of this payment" : undefined} />
        <Field label="Reason" optional value={reason} onChange={(event) => setReason(event.target.value)} />
        <Button type="submit" busy={busy} disabled={!(amount >= 1 && amount <= left)}>Refund {amount >= 1 ? formatPaise(amount) : ""}</Button>
      </form>
    </Modal>
  );
}
