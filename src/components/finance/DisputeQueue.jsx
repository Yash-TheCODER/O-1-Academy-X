import { useState } from "react";
import toast from "react-hot-toast";
import { HiOutlineSparkles } from "react-icons/hi2";
import { DISPUTE_REASONS } from "../../../backend/shared/assistant.mjs";
import { useAction } from "../../hooks/useAction";
import { useRequest } from "../../hooks/useRequest";
import { api } from "../../services/apiconnector";
import { formatDate, formatPaise, fullName, plural } from "../../utils/format";
import AssistantNote from "../ui/AssistantNote";
import Button from "../ui/Button";
import Field from "../ui/Field";
import Modal from "../ui/Modal";
import { RequestState } from "../ui/States";

function Decision({ dispute, onClose, onDone }) {
  const [reply, setReply] = useState("");
  const [advice, setAdvice] = useState(null);
  const { facts } = dispute;
  const [draft, drafting] = useAction(async () => {
    const { data } = await api.post("/finance/disputes/draft", { disputeId: dispute._id });
    setAdvice(data);
    setReply(data.reply);
  });
  const [settle, settling] = useAction(async (decision) => {
    const { message } = await api.post("/finance/disputes/settle", { disputeId: dispute._id, decision, reply });
    toast.success(message);
    onDone();
  });
  const rows = [
    ["Bought", `${formatDate(dispute.order.paidAt)}, reported ${plural(facts.daysAfterPurchase, "day")} later`],
    ["Lessons finished", `${facts.lessonsDone} of ${facts.lessonsTotal}`],
    ["Other payments for it", facts.otherPayments || "None"],
  ];

  return (
    <Modal title={`${formatPaise(dispute.amount)} on hold`} onClose={onClose} width="max-w-xl">
      <p className="text-lg text-richblack-5">"{DISPUTE_REASONS[dispute.reason]}."</p>
      {dispute.message && <p className="mt-1">{dispute.message}</p>}
      <p className="mt-1 text-sm">{fullName(dispute.user)}, about {dispute.courseName}</p>
      <dl className="mt-4 grid gap-1.5 border-t border-richblack-600 pt-4 text-sm">
        {rows.map(([label, value]) => <div key={label} className="flex justify-between gap-4"><dt>{label}</dt><dd className="text-richblack-5">{value}</dd></div>)}
      </dl>
      <div className="mt-5 rounded-lg bg-richblack-700 p-4" aria-live="polite">
        {advice ? (
          <>
            <p className="text-richblack-5"><strong className="font-semibold">Suggestion: {advice.decision === "refund" ? "refund the student" : "reject"}.</strong> {advice.because}</p>
            <AssistantNote source={advice.source} />
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-xs text-sm">The assistant can compare these facts with our policy and draft a reply. You decide.</p>
            <Button size="sm" variant="secondary" busy={drafting} onClick={() => draft()}><HiOutlineSparkles className="text-yellow-50" /> {drafting ? "Writing" : "Draft a reply"}</Button>
          </div>
        )}
      </div>
      <div className="mt-5 grid gap-5">
        <Field label="Reply to the student" as="textarea" rows={5} value={reply} onChange={(event) => setReply(event.target.value)} />
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" busy={settling} disabled={!reply.trim()} onClick={() => settle("reject")}>Reject</Button>
          <Button busy={settling} disabled={!reply.trim()} onClick={() => settle("refund")}>Refund the student</Button>
        </div>
      </div>
    </Modal>
  );
}

const STATUS = { refunding: "Refund on its way", refunded: "Refunded", rejected: "Rejected" };

export default function DisputeQueue({ version, onDone }) {
  const request = useRequest(() => api.get("/finance/disputes"), [version]);
  const [selected, setSelected] = useState(null);
  return (
    <section className="panel p-6">
      <h2 className="text-2xl font-bold">Disputes</h2>
      <p className="mt-1">A student says that something is wrong with a purchase. The money stays on hold until you decide.</p>
      <RequestState request={request} skeleton={<div className="skeleton mt-4 h-16" />}>
        {({ data }) => data.length === 0 ? <p className="mt-4">Nobody has reported a problem.</p> : (
          <ul className="mt-3 divide-y divide-richblack-700">
            {data.map((dispute) => (
              <li key={dispute._id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <span className="min-w-52 flex-1"><span className="block font-medium text-richblack-5">{DISPUTE_REASONS[dispute.reason]}</span><span className="text-sm">{fullName(dispute.user)}, {dispute.courseName}</span></span>
                <span className="font-mono text-lg text-richblack-5">{formatPaise(dispute.amount)}</span>
                {dispute.status === "open" ? <Button size="sm" onClick={() => setSelected(dispute)}>Decide</Button> : <span className="text-sm">{STATUS[dispute.status]}</span>}
              </li>
            ))}
          </ul>
        )}
      </RequestState>
      {selected && <Decision dispute={selected} onClose={() => setSelected(null)} onDone={() => { setSelected(null); onDone(); }} />}
    </section>
  );
}
