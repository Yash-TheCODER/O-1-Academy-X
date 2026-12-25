import { useState } from "react";
import { HiOutlineSparkles } from "react-icons/hi2";
import { Link } from "react-router-dom";
import { AssistantSource } from "../../components/console/Assistant";
import Button from "../../components/ui/Button";
import Field from "../../components/ui/Field";
import PageHeading from "../../components/ui/PageHeading";
import { EmptyState, RequestState } from "../../components/ui/States";
import { DisputeStatus } from "../../components/ui/Status";
import { call, useConsole } from "../../console/client";
import { EVIDENCE, listEvidence, REASONS } from "../../content/disputes";
import { useAction } from "../../hooks/useAction";
import { usePageTitle } from "../../hooks/usePageTitle";
import { formatDate, formatPaise } from "../../utils/format";

function Answer({ payment }) {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState("");
  const [draft, setDraft] = useState(null);
  const [writeDraft, drafting] = useAction(async () => {
    const result = await call("draftEvidence", payment.id);
    setDraft(result);
    setItems(result.items);
    setSummary(result.summary);
  });
  const [send, sending] = useAction(() => call("answerDispute", payment.id, { items, summary }), { success: "Sent to the bank" });
  const toggle = (item) => setItems(items.includes(item) ? items.filter((other) => other !== item) : [...items, item]);

  return (
    <form onSubmit={(event) => { event.preventDefault(); send(); }} className="mt-5 grid gap-5 border-t border-line pt-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-info-soft p-4">
        <p className="max-w-md">The assistant can match your records to this claim and write a first draft. You read it, change it and send it.</p>
        <Button variant="secondary" busy={drafting} onClick={() => writeDraft()}><HiOutlineSparkles className="text-info" /> {drafting ? "Writing" : draft ? "Write again" : "Draft my answer"}</Button>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">Evidence to attach</legend>
        <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {Object.entries(EVIDENCE).map(([id, label]) => (
            <label key={id} className="flex min-h-10 cursor-pointer items-start gap-3 py-1.5"><input type="checkbox" checked={items.includes(id)} onChange={() => toggle(id)} className="mt-1.5 text-accent accent-current" /><span className="text-sm">{label}</span></label>
          ))}
        </div>
        {draft?.missing.length > 0 && <p className="mt-2 text-sm text-warn">We have no record of: {listEvidence(draft.missing)}. Tick it only if you can attach it yourself.</p>}
      </fieldset>
      <div>
        <Field label="Your answer to the bank" as="textarea" rows={5} value={summary} onChange={(event) => setSummary(event.target.value)} />
        {draft && <AssistantSource source={draft.source} />}
      </div>
      <Button type="submit" busy={sending} disabled={!items.length || !summary.trim()} className="justify-self-start">Send to the bank</Button>
    </form>
  );
}

function Dispute({ payment }) {
  const { dispute } = payment;
  const { claim, needs } = REASONS[dispute.reason];
  const [decide, deciding] = useAction(() => call("decideDispute", payment.id));
  return (
    <li className="panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-lg font-medium text-ink">"{claim}"</p>
          <p className="mt-1 text-sm">{payment.customer.name}, {payment.description}. <Link to={`/console/payments/${payment.id}`} className="link">See the payment</Link></p>
        </div>
        <div className="text-right"><p className="number text-lg text-ink">{formatPaise(dispute.amount)}</p><DisputeStatus value={dispute.status} /></div>
      </div>
      {dispute.status === "open" && <><p className="mt-4 text-sm">Answer by {formatDate(dispute.respondBy)}. For this claim a bank looks for: {listEvidence(needs)}.</p><Answer payment={payment} /></>}
      {dispute.status === "under_review" && <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4"><p className="text-sm">A real bank takes weeks. Here you can ask for the decision now.</p><Button variant="secondary" busy={deciding} onClick={() => decide()}>Ask for the decision</Button></div>}
      {["won", "lost"].includes(dispute.status) && <p className="mt-4 border-t border-line pt-4 text-sm">{dispute.note}. {dispute.status === "lost" ? `Charged ${formatPaise(dispute.fee + dispute.tax)} for the dispute, GST included.` : "The money is back in your balance."}</p>}
    </li>
  );
}

export default function Disputes() {
  usePageTitle("Disputes");
  const request = useConsole("listDisputes");
  return (
    <>
      <PageHeading title="Disputes" intro="A customer told their bank that a payment was wrong. The money is on hold until you answer and the bank decides." />
      <RequestState request={request}>
        {(payments) =>
          payments.length ? (
            <ul className="grid gap-5">{[...payments].sort((a, b) => (b.dispute.status === "open") - (a.dispute.status === "open")).map((payment) => <Dispute key={payment.id} payment={payment} />)}</ul>
          ) : (
            <EmptyState title="No disputes" action={<Button to="/console/payments?status=captured">Pick a payment</Button>}>Open a paid payment and choose "Simulate a dispute" to see how one works.</EmptyState>
          )
        }
      </RequestState>
    </>
  );
}
