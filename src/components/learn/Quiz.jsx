import { useState } from "react";
import { HiCheck, HiXMark } from "react-icons/hi2";

// One question per lesson. Any answer shows the reason, and a wrong one can be tried again.
export default function Quiz({ quiz }) {
  const [chosen, setChosen] = useState(null);
  const right = chosen === quiz.answer;
  return (
    <section className="panel p-6">
      <h2 className="text-xl font-bold">{quiz.question}</h2>
      <div className="mt-4 grid gap-2">
        {quiz.options.map((option, i) => {
          const picked = chosen === i;
          return (
            <button key={option} type="button" disabled={right} aria-pressed={picked} onClick={() => setChosen(i)}
              className={`flex min-h-11 items-center gap-3 rounded-md border px-4 py-2 text-left text-richblack-5 transition ${picked ? (right ? "border-caribbeangreen-100 bg-richblack-700" : "border-pink-50") : "border-richblack-600 hover:border-richblack-300 disabled:opacity-60"}`}>
              <span className="flex-1">{option}</span>
              {picked && (right ? <HiCheck aria-label="Right" className="text-xl text-caribbeangreen-100" /> : <HiXMark aria-label="Not right" className="text-xl text-pink-50" />)}
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className={`mt-4 ${chosen === null ? "hidden" : ""}`}>{chosen === null ? "" : right ? quiz.why : "Not quite. Look at the lesson again, or try another answer."}</p>
    </section>
  );
}
