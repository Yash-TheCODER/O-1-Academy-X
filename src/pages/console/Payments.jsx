import { useEffect, useState } from "react";
import { HiMagnifyingGlass } from "react-icons/hi2";
import { useSearchParams } from "react-router-dom";
import NewPayment from "../../components/console/NewPayment";
import PaymentTable from "../../components/console/PaymentTable";
import Button from "../../components/ui/Button";
import { Segmented } from "../../components/ui/Controls";
import PageHeading from "../../components/ui/PageHeading";
import Pager from "../../components/ui/Pager";
import { EmptyState, RequestState } from "../../components/ui/States";
import { useConsole } from "../../console/client";
import { usePageTitle } from "../../hooks/usePageTitle";
import { plural } from "../../utils/format";

const STATUSES = [["", "All"], ["captured", "Paid"], ["failed", "Failed"], ["pending", "Pending"], ["refunded", "Refunded"]];

export default function Payments() {
  usePageTitle("Payments");
  const [params, setParams] = useSearchParams();
  const [term, setTerm] = useState(params.get("search") ?? "");
  const status = params.get("status") ?? "";
  const page = Number(params.get("page")) || 1;
  const request = useConsole("listPayments", { status: status || undefined, search: params.get("search") || undefined, page });

  const update = (changes) => {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [key, value] of Object.entries(changes)) value ? next.set(key, value) : next.delete(key);
    setParams(next, { replace: true, preventScrollReset: true });
  };
  useEffect(() => {
    if (term === (params.get("search") ?? "")) return undefined;
    const timer = setTimeout(() => update({ search: term }), 250);
    return () => clearTimeout(timer);
    // Only typing should restart the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term]);

  return (
    <>
      <PageHeading title="Payments" intro="Open any payment to see each step it took, and what was written down."><Button onClick={() => update({ new: "ok" })}>New test payment</Button></PageHeading>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented label="Status" options={STATUSES} value={status} onChange={(value) => update({ status: value })} />
        <label className="relative min-w-60 flex-1">
          <span className="sr-only">Search payments</span>
          <HiMagnifyingGlass aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-lg text-muted" />
          <input type="search" value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Name, email or payment id" className="field pl-10" />
        </label>
      </div>
      <RequestState request={request}>
        {({ payments, total, totalPages }) => (
          <>
            <p role="status" className="mb-3 text-sm text-muted">{plural(total, "payment")}</p>
            {payments.length ? <PaymentTable payments={payments} /> : <EmptyState title="Nothing here">Try another filter, or make a test payment.</EmptyState>}
            <Pager label="Payments pages" page={page} totalPages={totalPages} onChange={(next) => update({ page: String(next) })} />
          </>
        )}
      </RequestState>
      {params.has("new") && <NewPayment initial={params.get("new")} onClose={() => update({ new: "" })} />}
    </>
  );
}
