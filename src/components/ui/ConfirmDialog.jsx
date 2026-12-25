import Button from "./Button";
import Modal from "./Modal";

export default function ConfirmDialog({ title, children, confirmLabel, onConfirm, onClose, busy = false, danger = false }) {
  return (
    <Modal title={title} onClose={onClose} width="max-w-md">
      <div className="text-richblack-100">{children}</div>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} busy={busy}>{confirmLabel}</Button>
      </div>
    </Modal>
  );
}
