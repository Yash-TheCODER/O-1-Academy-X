import { useState } from "react";
import { HiOutlineSparkles } from "react-icons/hi2";
import { useAction } from "../../hooks/useAction";
import { api } from "../../services/apiconnector";
import AssistantNote from "../ui/AssistantNote";
import Button from "../ui/Button";

const QUICK = ["Explain it simply", "Give me the key points"];

// Answers questions about this one lesson, from its own text.
export default function LessonHelper({ courseId, lectureId }) {
  const [question, setQuestion] = useState("");
  const [reply, setReply] = useState(null);
  const [ask, busy] = useAction(async (text) => {
    const { data } = await api.post("/course/askLesson", { courseId, lectureId, question: text });
    setReply({ question: text, ...data });
    setQuestion("");
  });

  return (
    <section className="panel p-6">
      <h2 className="flex items-center gap-2 text-xl font-bold"><HiOutlineSparkles aria-hidden="true" className="text-yellow-50" /> Stuck? Ask about this lesson</h2>
      <form className="mt-4 flex gap-2" onSubmit={(event) => { event.preventDefault(); if (question.trim()) ask(question.trim()); }}>
        <input aria-label="Your question" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={400} placeholder="Why does it work like this?" className="field" />
        <Button type="submit" busy={busy} disabled={!question.trim()}>Ask</Button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {QUICK.map((text) => <button key={text} type="button" disabled={busy} onClick={() => ask(text)} className="min-h-10 rounded-full bg-richblack-700 px-4 text-sm font-medium text-richblack-5 hover:bg-richblack-600">{text}</button>)}
      </div>
      <div aria-live="polite">
        {busy ? <div className="skeleton mt-4 h-20" /> : reply && (
          <div className="mt-4 animate-rise rounded-lg bg-richblack-700 p-5">
            <p className="text-sm text-richblack-100">{reply.question}</p>
            <p className="mt-1 text-richblack-5">{reply.answer}</p>
            <AssistantNote source={reply.source} />
          </div>
        )}
      </div>
    </section>
  );
}
