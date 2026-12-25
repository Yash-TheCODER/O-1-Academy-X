import TrafficButton from "../../components/console/TrafficButton";
import { Switch } from "../../components/ui/Controls";
import PageHeading from "../../components/ui/PageHeading";
import { RequestState } from "../../components/ui/States";
import Status from "../../components/ui/Status";
import { call, useConsole } from "../../console/client";
import { METHODS } from "../../content/platform";
import { useAction } from "../../hooks/useAction";
import { usePageTitle } from "../../hooks/usePageTitle";

const BREAKER = {
  closed: ["good", "Closed", "Payments flow normally."],
  open: ["bad", "Open", "Skipped, so customers do not wait for it."],
  half_open: ["warn", "Half open", "The next payment tests whether it is back."],
};

export default function Routing() {
  usePageTitle("Routing");
  const request = useConsole("settings");
  const [update, busy] = useAction((changes) => call("updateSettings", changes));
  return (
    <>
      <PageHeading title="Routing" intro="Each payment goes to the best bank that is working. Take one down while traffic is running, and watch the next payments."><TrafficButton /></PageHeading>
      <RequestState request={request}>
        {({ processors, strategies, strategy }) => {
          const most = Math.max(...processors.map(({ attempts }) => attempts), 1);
          return (
            <div className="grid gap-8">
              <ul className="grid gap-5 lg:grid-cols-3">
                {processors.map((bank) => {
                  const [tone, label, about] = BREAKER[bank.breaker];
                  return (
                    <li key={bank.id} className="panel p-5">
                      <div className="flex items-center justify-between gap-4"><h2 className="text-lg font-semibold">{bank.name}</h2><Switch label={`${bank.name} is working`} checked={bank.up} disabled={busy} onChange={(up) => update({ processor: { id: bank.id, up } })} /></div>
                      <p className="mt-1 text-sm">{bank.up ? "Working. Switch it off to simulate an outage." : "Down. Every call to it is refused."}</p>
                      <div className="mt-5 border-t border-line pt-4"><p className="flex items-center justify-between gap-3 text-sm">Circuit breaker <Status tone={tone}>{label}</Status></p><p className="mt-1 text-sm text-muted">{about}</p></div>
                      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4 text-sm">
                        {[["Success", `${(bank.successRate * 100).toFixed(1)}%`], ["Cost", `${bank.costPercent}%`], ["Speed", `${bank.latency} ms`]].map(([name, value]) => <div key={name}><dt className="text-muted">{name}</dt><dd className="number text-ink">{value}</dd></div>)}
                      </dl>
                      <div className="mt-4"><div className="h-2 rounded-full bg-raised"><div className="h-full rounded-full bg-info transition-[width] duration-500" style={{ width: `${(bank.attempts / most) * 100}%` }} /></div><p className="mt-2 text-sm">{bank.attempts} payments sent in 24 hours, {bank.approved} approved</p></div>
                      <p className="mt-3 text-sm text-muted">{bank.methods.map((method) => METHODS[method]).join(", ")}</p>
                    </li>
                  );
                })}
              </ul>
              <fieldset>
                <legend className="mb-3 text-xl font-semibold text-ink">How to choose</legend>
                <div className="panel divide-y divide-line">
                  {strategies.map(({ id, name, about }) => (
                    <label key={id} className="flex cursor-pointer items-start gap-3 px-5 py-3.5 has-[:checked]:bg-accent-soft"><input type="radio" name="strategy" checked={strategy === id} onChange={() => update({ strategy: id })} className="mt-1.5 text-accent accent-current" /><span><span className="block font-medium text-ink">{name}</span><span className="text-sm">{about}</span></span></label>
                  ))}
                </div>
              </fieldset>
            </div>
          );
        }}
      </RequestState>
    </>
  );
}
