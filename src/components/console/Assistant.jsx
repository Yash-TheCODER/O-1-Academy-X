import { useState } from "react";
import { HiOutlineSparkles } from "react-icons/hi2";
import { call } from "../../console/client";
import { useAction } from "../../hooks/useAction";
import Button from "../ui/Button";

const SUGGESTIONS = ["Why did payments fail?", "What did I pay in fees?", "Does a dispute need me?", "How are the banks doing?"];

export const AssistantSource = ({ source }) => (
  <p className="mt-3 text-xs text-muted">{source === "claude" ? "Written by Claude from this account's facts. Check it before you act on it." : "Answered by built-in rules. With a server key, Claude writes these."}</p>
);

export default function Assistant() {
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState(null);
  const [ask, busy] = useAction(async (text) => {
    setQuestion(text);
    setReply({ question: text, ...(await call("ask", text)) });
  });

  return (
    <section className="panel p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><HiOutlineSparkles aria-hidden="true" className="text-info" /> Ask about your payments</h2>
      <form onSubmit={(event) => { event.preventDefault(); if (question.trim()) ask(question.trim()); }} className="mt-3 flex gap-2">
        <input aria-label="Your question" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={500} placeholder="How much will I be paid?" className="field" />
        <Button type="submit" busy={busy} disabled={!question.trim()}>Ask</Button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((text) => <button key={text} type="button" disabled={busy} onClick={() => ask(text)} className="min-h-9 rounded-full border border-line px-3 text-sm hover:border-muted hover:text-ink">{text}</button>)}
      </div>
      <div aria-live="polite">
        {busy && <div className="skeleton mt-4 h-16" />}
        {reply && !busy && (
          <div className="mt-4 animate-rise rounded-xl bg-info-soft p-4">
            <p className="text-ink">{reply.answer}</p>
            <AssistantSource source={reply.source} />
          </div>
        )}
      </div>
    </section>
  );
}
