import { useState } from "react";
import { HiCheck, HiXMark } from "react-icons/hi2";

// One question per lesson. Any answer shows the reason, and a wrong one can be tried again.
export default function Quiz({ quiz }) {
  const [chosen, setChosen] = useState(null);
  const right = chosen === quiz.answer;
  return (
    <section className="panel mt-10 p-6">
      <h2 className="text-lg font-semibold">{quiz.question}</h2>
      <div className="mt-4 grid gap-2">
        {quiz.options.map((option, i) => {
          const picked = chosen === i;
          return (
            <button key={option} type="button" disabled={right} aria-pressed={picked} onClick={() => setChosen(i)}
              className={`flex min-h-11 items-center gap-3 rounded-xl border px-4 py-2 text-left text-ink transition ${picked ? (right ? "border-good bg-accent-soft" : "border-bad") : "border-line hover:border-muted disabled:opacity-60"}`}>
              <span className="flex-1">{option}</span>
              {picked && (right ? <HiCheck aria-label="Right" className="text-xl text-good" /> : <HiXMark aria-label="Not right" className="text-xl text-bad" />)}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className={`mt-4 ${chosen === null ? "hidden" : ""}`}>{chosen === null ? "" : right ? quiz.why : "Not quite. Look at the lesson again, or try another answer."}</p>
    </section>
  );
}
