import { useState } from "react";
import toast from "react-hot-toast";
import { useSelector } from "react-redux";
import Button from "../../components/ui/Button";
import PageHeading from "../../components/ui/PageHeading";
import { RequestState } from "../../components/ui/States";
import { call, useConsole } from "../../console/client";
import { useAction } from "../../hooks/useAction";
import { usePageTitle } from "../../hooks/usePageTitle";
import { selectIsSandbox } from "../../slices/authSlice";
import { formatDate } from "../../utils/format";

const API = import.meta.env.REACT_APP_BASE_URL ?? "http://localhost:4000/api/v1";

const EXAMPLES = [
  {
    title: "Take a payment",
    text: "Send it twice with the same key: you get the same payment back, with the header Idempotent-Replay: true.",
    code: (key) => `curl -X POST ${API}/platform/payments \\
  -H "Authorization: Bearer ${key}" \\
  -H "Idempotency-Key: order-1001" \\
  -H "Content-Type: application/json" \\
  -d '{
    "amount": 149900,
    "instrument": { "test": "ok_card" },
    "customer": { "name": "Priya", "email": "priya@example.com" },
    "description": "Annual plan"
  }'`,
  },
  { title: "Refund part of it", text: "Amounts are in paise. A refund larger than what is left is refused.", code: (key) => `curl -X POST ${API}/platform/payments/PAYMENT_ID/refunds \\\n  -H "Authorization: Bearer ${key}" \\\n  -H "Content-Type: application/json" \\\n  -d '{ "amount": 50000, "reason": "Cancelled one seat" }'` },
  {
    title: "Check a webhook", text: "Compare signatures on the raw body, and refuse messages older than five minutes.",
    code: () => `// Nodal-Signature: t=1766650000,v1=5f2c...
const [time, signature] = request.headers["nodal-signature"]
  .split(",").map((part) => part.split("=")[1]);
const expected = createHmac("sha256", secret)
  .update(\`\${time}.\${rawBody}\`)
  .digest("hex");

const fresh = Date.now() / 1000 - time < 300;
const real = timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
if (!fresh || !real) return response.status(400).end();`,
  },
];

function Code({ children }) {
  const copy = () => navigator.clipboard.writeText(children).then(() => toast.success("Copied"), () => toast.error("Your browser did not allow copying"));
  return (
    <div className="relative">
      <pre className="number overflow-x-auto rounded-2xl border border-line bg-surface p-4 pr-20 text-sm leading-relaxed text-ink" tabIndex={0}>{children}</pre>
      <Button size="sm" variant="secondary" onClick={copy} className="absolute right-2 top-2">Copy</Button>
    </div>
  );
}

function Keys({ onCreate }) {
  const keys = useConsole("listKeys");
  const [fresh, setFresh] = useState(null);
  const [create, creating] = useAction(async () => {
    const { key } = await call("createKey");
    setFresh(key);
    onCreate(key);
  });
  const [remove, removing] = useAction((id) => call("deleteKey", id), { success: "Key deleted" });
  return (
    <section className="panel mb-10 p-5">
      <div className="flex flex-wrap items-center justify-between gap-4"><h2 className="font-medium">API keys</h2><Button size="sm" busy={creating} onClick={() => create()}>Create a key</Button></div>
      {fresh && <div className="mt-4 rounded-xl bg-accent-soft p-4"><p className="font-medium text-ink">Copy it now. We only keep a fingerprint, so it cannot be shown again.</p><p className="number mt-2 break-all text-sm text-ink">{fresh}</p></div>}
      <RequestState request={keys}>
        {(rows) => rows.length ? <ul className="mt-4 divide-y divide-line border-t border-line">{rows.map((key) => <li key={key.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"><span><span className="number text-ink">nd_test_...{key.hint}</span><span className="block">Created {formatDate(key.createdAt)}, {key.lastUsedAt ? `last used ${formatDate(key.lastUsedAt)}` : "never used"}</span></span><Button size="sm" variant="ghost" busy={removing} onClick={() => remove(key.id)}>Delete</Button></li>)}</ul> : <p className="mt-3 text-sm">No keys yet.</p>}
      </RequestState>
    </section>
  );
}

export default function Developers() {
  usePageTitle("Developers");
  const isSandbox = useSelector(selectIsSandbox);
  const [key, setKey] = useState("nd_test_YOUR_KEY");
  return (
    <>
      <PageHeading title="Developers" intro="Everything in this console is also an HTTP API." />
      {isSandbox ? (
        <section className="panel mb-10 flex flex-wrap items-center justify-between gap-4 p-5"><p className="max-w-xl">In this browser the engine runs without a server. With a free account you get API keys, and the same engine over HTTP.</p><div className="flex gap-3"><Button to="/signup" size="sm">Create an account</Button><Button to="/login" size="sm" variant="secondary">Log in</Button></div></section>
      ) : <Keys onCreate={setKey} />}
      <div className="grid gap-10 *:min-w-0">
        {EXAMPLES.map(({ title, text, code }) => <section key={title}><h2 className="text-xl font-semibold">{title}</h2><p className="mb-3 mt-1">{text}</p><Code>{code(key)}</Code></section>)}
      </div>
    </>
  );
}
