import { call } from "../../console/client";
import { REASONS } from "../../content/disputes";
import { useAction } from "../../hooks/useAction";
import Modal from "../ui/Modal";

export default function OpenDispute({ paymentId, onClose }) {
  const [open, busy] = useAction(async (reason) => {
    await call("openDispute", paymentId, reason);
    onClose();
  });
  return (
    <Modal title="Play the customer" onClose={onClose} width="max-w-md">
      <p>In real life this comes from the customer's bank. What does the customer say?</p>
      <div className="mt-4 divide-y divide-line rounded-xl border border-line">
        {Object.entries(REASONS).map(([id, { claim }]) => (
          <button key={id} type="button" disabled={busy} onClick={() => open(id)} className="block w-full px-4 py-3 text-left text-ink hover:bg-raised">"{claim}"</button>
        ))}
      </div>
    </Modal>
  );
}
