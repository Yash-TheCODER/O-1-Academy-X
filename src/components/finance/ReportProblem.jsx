import { useState } from "react";
import toast from "react-hot-toast";
import { DISPUTE_REASONS } from "../../../backend/shared/assistant.mjs";
import { useAction } from "../../hooks/useAction";
import { api } from "../../services/apiconnector";
import Button from "../ui/Button";
import Field from "../ui/Field";
import Modal from "../ui/Modal";

export default function ReportProblem({ order, item, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [send, busy] = useAction(async () => {
    const result = await api.post("/payment/dispute", { orderId: order._id, courseId: item.course._id, reason, message });
    toast.success(result.message);
    onDone();
  });
  return (
    <Modal title="What went wrong?" onClose={onClose} width="max-w-md">
      <form className="grid gap-5" onSubmit={(event) => { event.preventDefault(); send(); }}>
        <p>{item.courseName}. We put the money on hold, look into it and write back to you.</p>
        <fieldset className="grid gap-1">
          <legend className="sr-only">Reason</legend>
          {Object.entries(DISPUTE_REASONS).map(([id, text]) => (
            <label key={id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-3 text-richblack-5 hover:bg-richblack-700 has-[:checked]:bg-richblack-700">
              <input type="radio" name="reason" checked={reason === id} onChange={() => setReason(id)} className="text-yellow-50 accent-current" />{text}
            </label>
          ))}
        </fieldset>
        <Field label="Tell us more" optional as="textarea" rows={3} maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} />
        <Button type="submit" busy={busy} disabled={!reason}>{busy ? "Sending" : "Report the problem"}</Button>
      </form>
    </Modal>
  );
}
