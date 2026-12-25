import { useCallback, useEffect, useRef, useState } from "react";
import Button from "../ui/Button";
import { SCENARIOS } from "./scenarios";

const DOTS = { good: "border-good bg-good", bad: "border-bad bg-bad", warn: "border-warn bg-warn", info: "border-info bg-info", quiet: "border-muted bg-surface" };
const STEP_PAUSE = 420;

export default function Failures() {
  const [current, setCurrent] = useState(SCENARIOS[0]);
  const [steps, setSteps] = useState([]);
  const [shown, setShown] = useState(0);
  const run = useRef(0);

  const play = useCallback(async (scenario) => {
    const id = ++run.current;
    setCurrent(scenario);
    setSteps([]);
    setShown(0);
    const result = await scenario.run();
    if (id === run.current) setSteps(result);
  }, []);
  useEffect(() => {
    play(SCENARIOS[0]);
    return () => (run.current += 1);
  }, [play]);
  useEffect(() => {
    if (shown >= steps.length) return undefined;
    const timer = setTimeout(() => setShown(shown + 1), shown ? STEP_PAUSE : 60);
    return () => clearTimeout(timer);
  }, [shown, steps]);

  const finished = steps.length > 0 && shown === steps.length;
  return (
    <section id="failures" className="page py-20 lg:py-28">
      <h2 className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-5xl">Six ways a payment goes wrong</h2>
      <p className="mt-4 max-w-2xl text-lg">Taking money is the easy part. Pick a problem: the engine runs it in your browser and shows what it wrote down.</p>
      <div className="mt-10 grid gap-8 lg:grid-cols-[15rem_1fr] lg:gap-12">
        <div role="group" aria-label="Problems" className="flex gap-1 overflow-x-auto pb-2 scrollbar-none lg:flex-col lg:pb-0">
          {SCENARIOS.map((scenario) => (
            <button key={scenario.id} type="button" aria-pressed={current.id === scenario.id} onClick={() => play(scenario)}
              className={`min-h-11 shrink-0 rounded-xl px-4 text-left font-medium transition ${current.id === scenario.id ? "bg-accent-soft text-ink" : "text-muted hover:bg-raised hover:text-ink"}`}>
              {scenario.tab}
            </button>
          ))}
        </div>
        <div className="grid items-start gap-6 xl:grid-cols-[1.35fr_1fr]">
          <div className="panel min-h-[31rem] p-6">
            <p className="text-xl font-medium leading-snug text-ink">{current.problem}</p>
            <ol aria-live="polite" className="relative mt-6 grid gap-4 before:absolute before:bottom-3 before:left-[5px] before:top-2 before:w-px before:bg-line">
              {steps.slice(0, shown).map(([title, detail, tone], i) => (
                <li key={`${current.id}-${i}`} className="relative flex animate-rise gap-4">
                  <span aria-hidden="true" className={`relative mt-1.5 h-[11px] w-[11px] shrink-0 rounded-full border-2 ${DOTS[tone]}`} />
                  <span><span className="block font-medium text-ink">{title}</span><span className="block text-sm">{detail}</span></span>
                </li>
              ))}
            </ol>
          </div>
          <div className="grid gap-5">
            <div className="rounded-2xl bg-info-soft p-6">
              <h3 className="text-xl font-semibold">{current.pattern}</h3>
              <p className="mt-2">{current.why}</p>
              <a href={current.source} className="link mt-4 inline-block text-sm">Read the code</a>
            </div>
            <div className={`transition-opacity duration-500 ${finished ? "" : "opacity-0"}`} aria-hidden={!finished}>
              <p className="text-2xl font-semibold tracking-tight text-ink">{current.result}</p>
              <Button variant="secondary" size="sm" className="mt-4" onClick={() => play(current)}>Run it again</Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
