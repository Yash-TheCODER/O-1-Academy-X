import { HiCheck } from "react-icons/hi2";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { startTraffic } from "../../console/client";

// The first thing a new visitor sees: what this place is, told as things to do.
// Each one is ticked off by really doing it.
const STEPS = [
  { id: "traffic", title: "Start live traffic", text: "Shoppers begin to pay. Watch the numbers on this page move.", action: startTraffic },
  { id: "outage", title: "Take a bank down", text: "Payments find another way, and the breaker opens after three failures.", to: "/console/routing" },
  { id: "reconcile", title: "Find two lost payments", text: "The bank charged two customers and its reply never came. Reconciliation finds them.", to: "/console/settlements" },
  { id: "dispute", title: "Answer a dispute", text: "A customer says they did not pay. Let the assistant draft your reply.", to: "/console/disputes" },
  { id: "ask", title: "Ask a question", text: "Use the box below: why did payments fail?", to: "#ask" },
];

export default function Tour() {
  const { done } = useSelector((state) => state.tour);
  if (STEPS.every(({ id }) => done.includes(id))) return null;
  return (
    <section aria-label="Things to try" className="panel mb-8 overflow-hidden">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-line px-5 py-3">
        <h2 className="text-lg font-semibold">New here? Try these five</h2>
        <p className="text-sm text-muted">{STEPS.filter(({ id }) => done.includes(id)).length} of 5 done</p>
      </div>
      <ol className="grid divide-y divide-line lg:grid-cols-5 lg:divide-x lg:divide-y-0">
        {STEPS.map(({ id, title, text, to, action }, i) => {
          const isDone = done.includes(id);
          const Tag = action ? "button" : to.startsWith("#") ? "a" : Link;
          const props = action ? { type: "button", onClick: action } : to.startsWith("#") ? { href: to } : { to };
          return (
            <li key={id} className="flex">
              <Tag {...props} className="flex w-full gap-3 p-4 text-left transition hover:bg-raised lg:flex-col">
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-sm font-medium ${isDone ? "bg-accent text-on-accent" : "border border-muted text-ink"}`}>{isDone ? <HiCheck aria-label="Done" /> : i + 1}</span>
                <span><span className="block font-medium text-ink">{title}</span><span className="mt-0.5 block text-sm">{text}</span></span>
              </Tag>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
