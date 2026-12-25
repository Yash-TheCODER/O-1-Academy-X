import { useState } from "react";
import CrashTest from "../components/architecture/CrashTest";
import SystemDiagram from "../components/architecture/SystemDiagram";
import Button from "../components/ui/Button";
import { Segmented } from "../components/ui/Controls";
import Illustration from "../components/ui/Illustration";
import { AI_STEPS, DATA, DECISIONS, estimate, MEASURED, NOT_REAL, PATTERNS, SCALES } from "../content/architecture";
import { REPO, sourceUrl } from "../content/source";
import { usePageTitle } from "../hooks/usePageTitle";

const SECTIONS = [["system", "The system"], ["crash", "Crash test"], ["patterns", "Patterns"], ["decisions", "Decisions"], ["scale", "Scaling"], ["ai", "AI"], ["limits", "Limits"]];

const Section = ({ id, title, intro, children }) => (
  <section id={id} className="scroll-mt-24 pt-16 sm:pt-24">
    <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
    {intro && <p className="mt-3 max-w-2xl text-lg">{intro}</p>}
    <div className="mt-8">{children}</div>
  </section>
);

function Scaling() {
  const [id, setId] = useState("1000");
  const scale = SCALES.find((other) => other.id === id);
  const { processes, perDay, gigabytes } = estimate(Number(id));
  const numbers = [
    ["Server processes", processes.toLocaleString("en-IN")],
    ["Payments a day", new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 }).format(perDay)],
    ["New data a day", gigabytes >= 1000 ? `${(gigabytes / 1000).toFixed(1)} TB` : `${Math.round(gigabytes * 10) / 10} GB`],
  ];
  return (
    <>
      <Segmented label="Payments" options={SCALES.map((option) => [option.id, option.label])} value={id} onChange={setId} />
      <div key={id} className="panel mt-5 grid animate-rise gap-8 p-6 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <h3 className="text-xl font-semibold">{scale.title}</h3>
          <p className="mt-2">{scale.limit}</p>
          <ul className="mt-5 grid gap-3">{scale.changes.map((change) => <li key={change} className="flex gap-3"><span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />{change}.</li>)}</ul>
        </div>
        <dl className="grid content-start gap-5 rounded-2xl bg-bg p-5">
          {numbers.map(([label, value]) => <div key={label} className="flex flex-col-reverse"><dt className="text-sm">{label}</dt><dd className="text-2xl font-semibold tabular-nums text-ink">{value}</dd></div>)}
        </dl>
      </div>
      <p className="mt-4 max-w-3xl text-sm text-muted">
        Measured: {MEASURED.perProcess} payments a second in one process, {MEASURED.twoProcesses} in two, half of them within {MEASURED.p50} ms with 50 arriving together. One payment stores about {MEASURED.bytesPerPayment / 1000} KB before indexes.
        The estimates plan each process at half its speed, and assume the database keeps up, which is what the last step is about.
      </p>
    </>
  );
}

export default function Architecture() {
  usePageTitle("Architecture");
  return (
    <div className="page pb-24">
      <div className="grid items-center gap-10 pt-12 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">How Nodal is built</h1>
          <p className="mt-5 max-w-xl text-lg sm:text-xl">What each part does, why it is there, what it costs, and what would have to change if a hundred times more people paid.</p>
          <nav aria-label="On this page" className="mt-7 flex flex-wrap gap-2">
            {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} className="rounded-full bg-raised px-4 py-2 text-sm font-medium text-ink transition hover:bg-accent-soft">{label}</a>)}
          </nav>
        </div>
        <Illustration name="architecture" eager className="w-full rounded-3xl" />
      </div>

      <Section id="system" title="The system" intro="The rules for money live in one engine. It runs in your browser when you visit, and on the server when you have an account.">
        <SystemDiagram />
        <div className="mt-10 grid gap-x-12 gap-y-6 lg:grid-cols-[1fr_2fr]">
          <div><h3 className="text-xl font-semibold">What is stored</h3><p className="mt-2">Four of the six rely on a unique index. The database settles every race, so it does not matter how many servers there are.</p></div>
          <div className="panel overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left">
              <thead className="text-sm text-muted"><tr><th className="px-5 py-3 font-medium">Collection</th><th className="px-3 font-medium">Index</th><th className="px-5 font-medium">Why</th></tr></thead>
              <tbody className="divide-y divide-line border-t border-line">{DATA.map(([name, index, why]) => <tr key={name}><td className="px-5 py-3 font-medium text-ink">{name}</td><td className="px-3">{index}</td><td className="px-5">{why}</td></tr>)}</tbody>
            </table>
          </div>
        </div>
      </Section>

      <Section id="crash" title="Stop it at the worst moment" intro="These are the four steps of a payment. A server can stop after any of them. Press a button and the real engine is stopped there, then left to recover.">
        <CrashTest />
      </Section>

      <Section id="patterns" title="Patterns, and what each one is for" intro="Nine ideas do most of the work. Each one is here because of a problem, and each is a short file you can read.">
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PATTERNS.map(([name, what, why, path]) => (
            <li key={name} className="panel flex flex-col p-5"><h3 className="text-lg font-semibold">{name}</h3><p className="mt-2">{what}</p><p className="mb-4 mt-2 text-ink">{why}</p><a href={sourceUrl(path)} className="link mt-auto self-start text-sm">Read the code</a></li>
          ))}
        </ul>
      </Section>

      <Section id="decisions" title="Decisions, and what they cost" intro="Every choice gives something up.">
        <dl className="divide-y divide-line border-y border-line">
          {DECISIONS.map(([title, why, cost]) => (
            <div key={title} className="grid gap-x-10 gap-y-2 py-6 lg:grid-cols-[1fr_1.3fr_1.3fr]"><dt className="text-lg font-medium text-ink">{title}</dt><dd>{why}</dd><dd><span className="font-medium text-ink">The cost: </span>{cost}</dd></div>
          ))}
        </dl>
      </Section>

      <Section id="scale" title="From ten payments a second to ten thousand" intro="Pick a load to see what breaks first, and what changes.">
        <Scaling />
      </Section>

      <Section id="ai" title="Where AI helps, and where it must not" intro="A language model is good with words and not reliable with amounts. So it explains, drafts and answers, and never decides.">
        <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{AI_STEPS.map(([title, text], i) => <li key={title} className="rounded-2xl bg-info-soft p-5"><span className="number text-sm text-info">{i + 1}</span><h3 className="mt-2 text-lg font-semibold">{title}</h3><p className="mt-2">{text}</p></li>)}</ol>
        <p className="mt-5 max-w-3xl">If the model is slow, unavailable or gives an answer that fails the checks, built-in rules answer instead. In your browser the rules always answer, because a key for the model has no place there. <a href={sourceUrl("backend/services/assistantService.js")} className="link">Read the code</a></p>
      </Section>

      <Section id="limits" title="What is not real">
        <ul className="grid max-w-4xl gap-4 text-lg">{NOT_REAL.map((text) => <li key={text} className="border-l-2 border-muted pl-5">{text}</li>)}</ul>
        <div className="mt-10 flex flex-wrap gap-3"><Button to="/console">Try it in the console</Button><Button href={REPO} variant="secondary">See all the code</Button></div>
      </Section>
    </div>
  );
}
