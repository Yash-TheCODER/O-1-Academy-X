import { useState } from "react";
import { Switch } from "../../components/ui/Controls";
import PageHeading from "../../components/ui/PageHeading";
import { RequestState } from "../../components/ui/States";
import { call, useConsole } from "../../console/client";
import { useAction } from "../../hooks/useAction";
import { usePageTitle } from "../../hooks/usePageTitle";

function Threshold({ label, about, value, min, max, onSave }) {
  const [draft, setDraft] = useState(value);
  return (
    <label className="block">
      <span className="flex justify-between gap-4 font-medium text-ink">{label} <span className="number">{draft}</span></span>
      <input type="range" min={min} max={max} step="5" value={draft} onChange={(event) => setDraft(Number(event.target.value))} onPointerUp={() => onSave(draft)} onKeyUp={() => onSave(draft)} className="mt-2 w-full text-accent accent-current" />
      <span className="text-sm">{about}</span>
    </label>
  );
}

export default function Risk() {
  usePageTitle("Risk");
  const request = useConsole("settings");
  const [update] = useAction((risk) => call("updateSettings", { risk }));
  return (
    <>
      <PageHeading title="Risk" intro="Each rule adds points to a payment. The total decides, before any bank sees it." />
      <RequestState request={request}>
        {({ risk }) => (
          <div className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
            <ul className="panel divide-y divide-line">
              {risk.rules.map((rule) => {
                const on = risk.enabled.includes(rule.id);
                return (
                  <li key={rule.id} className="flex items-center gap-5 px-5 py-4">
                    <span className={`number w-12 shrink-0 text-lg ${on ? "text-ink" : "text-muted line-through"}`}>+{rule.points}</span>
                    <span className="flex-1"><span className="block font-medium text-ink">{rule.name}</span><span className="text-sm">{rule.why}</span></span>
                    <Switch label={rule.name} checked={on} onChange={(next) => update({ enabled: next ? [...risk.enabled, rule.id] : risk.enabled.filter((id) => id !== rule.id) })} />
                  </li>
                );
              })}
            </ul>
            <section className="panel grid gap-7 p-5">
              <Threshold key={`review-${risk.reviewAt}`} label="Flag from" about="The payment goes through, and a person looks at it later." value={risk.reviewAt} min={5} max={risk.blockAt} onSave={(reviewAt) => update({ reviewAt })} />
              <Threshold key={`block-${risk.blockAt}`} label="Block from" about="The payment stops here. Nobody is charged." value={risk.blockAt} min={risk.reviewAt} max={100} onSave={(blockAt) => update({ blockAt })} />
            </section>
          </div>
        )}
      </RequestState>
    </>
  );
}
