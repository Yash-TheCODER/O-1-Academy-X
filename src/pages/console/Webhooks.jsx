import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import { Switch } from "../../components/ui/Controls";
import PageHeading from "../../components/ui/PageHeading";
import Pager from "../../components/ui/Pager";
import { EmptyState, RequestState } from "../../components/ui/States";
import { DeliveryStatus } from "../../components/ui/Status";
import { call, useConsole } from "../../console/client";
import { useAction } from "../../hooks/useAction";
import { usePageTitle } from "../../hooks/usePageTitle";
import { formatMoment, plural } from "../../utils/format";

// What the shop's server would receive, so that the signature can be checked by hand.
function SignedRequest({ id, onClose }) {
  const request = useConsole("signedRequest", id);
  return (
    <Modal title="The signed request" onClose={onClose} width="max-w-2xl">
      <RequestState request={request}>
        {({ secret, header, body }) => (
          <div className="grid gap-4 *:min-w-0">
            <pre tabIndex={0} className="number overflow-x-auto rounded-2xl bg-bg p-4 text-sm leading-relaxed text-ink">{`POST /webhooks/nodal\nContent-Type: application/json\nNodal-Signature: ${header}\n\n${body}`}</pre>
            <p className="text-sm">The signature is an HMAC-SHA256 of the time and the body, made with a secret that only you and Nodal know. Yours is <span className="number break-all text-ink">{secret}</span></p>
          </div>
        )}
      </RequestState>
    </Modal>
  );
}

export default function Webhooks() {
  usePageTitle("Webhooks");
  const [page, setPage] = useState(1);
  const [shown, setShown] = useState(null);
  const settings = useConsole("settings");
  const request = useConsole("listDeliveries", { page });
  const [update, busy] = useAction((endpointUp) => call("updateSettings", { endpointUp }));
  const [replay, replaying] = useAction((id) => call("replayDelivery", id));
  const up = settings.data?.endpointUp ?? true;
  return (
    <>
      <PageHeading title="Webhooks" intro="How the merchant's own server hears about payments. Each message is stored first, then sent, and sent again if it fails." />
      <section className="panel mb-8 flex flex-wrap items-center justify-between gap-5 p-5">
        <div className="max-w-xl"><h2 className="font-medium">The merchant's server</h2><p className="mt-1 text-sm">{up ? "It is answering. Switch it off, make a payment, and watch the retries." : "It is down. Messages are tried again after 5 seconds, 15 seconds, 45 seconds and 2 minutes."}</p></div>
        <Switch label="The merchant's server is working" checked={up} disabled={busy || !settings.data} onChange={update} />
      </section>
      <RequestState request={request}>
        {({ deliveries, totalPages }) => deliveries.length === 0 ? <EmptyState title="No messages yet">The first finished payment sends one.</EmptyState> : (
          <>
            <ul className="panel divide-y divide-line">
              {deliveries.map((delivery) => (
                <li key={delivery.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3">
                  <span className="min-w-52 flex-1"><Link to={`/console/payments/${delivery.paymentId}`} className="number text-sm text-ink hover:underline">{delivery.event}</Link><span className="block text-sm">{formatMoment(delivery.createdAt)}, {plural(delivery.attempts.length, "attempt")}</span></span>
                  <span className="flex gap-1" aria-hidden="true">{delivery.attempts.slice(-6).map((attempt, i) => <span key={i} className={`number rounded px-1.5 py-0.5 text-xs ${attempt.status === 200 ? "bg-accent-soft text-ink" : "bg-raised text-bad"}`}>{attempt.status}</span>)}</span>
                  <span className="w-28"><DeliveryStatus value={delivery.status} /></span>
                  <Button size="sm" variant="ghost" onClick={() => setShown(delivery.id)}>See request</Button>
                  <Button size="sm" variant="ghost" disabled={replaying} onClick={() => replay(delivery.id)}>Send again</Button>
                </li>
              ))}
            </ul>
            <Pager label="Webhook pages" page={page} totalPages={totalPages} onChange={setPage} />
          </>
        )}
      </RequestState>
      {shown && <SignedRequest id={shown} onClose={() => setShown(null)} />}
    </>
  );
}
