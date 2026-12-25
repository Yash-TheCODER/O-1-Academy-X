// The assistant's built-in rules. The server uses them when Claude is not available, and guest
// mode uses them in the browser. They only reuse text and numbers that they are given.

export const DISPUTE_REASONS = {
  not_as_described: "It is not what the page promised",
  not_delivered: "I paid but could not watch it",
  charged_twice: "I was charged twice",
  not_mine: "I did not make this payment",
};

const COMMON = new Set("a an and are as at be but by can do does for from give has have how i if in is it its me my not of on one or so that the their them then there they this to use was we what when where which who why will with you your explain simple simply lesson about tell mean means please example".split(" "));
const stem = (word) => word.replace(/(ing|ies|es|ed|s)$/, "");
const wordsOf = (text) => (text.toLowerCase().match(/[a-z0-9]{2,}/g) ?? []).filter((word) => !COMMON.has(word)).map(stem);
const plain = (text) => text.replace(/\*\*|`/g, "");
const sentencesOf = (text) => plain(text).match(/[^.!?]+(?:[.!?](?!\s|$)[^.!?]*)*[.!?]*/g)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [];

// Finds the sentences of a lesson that answer a question best, and keeps them in their order.
export const answerFromLesson = (question, { title, description = "", notes = [] }) => {
  const text = plain(description);
  if (/\b(summar|key point|main point|short version|recap)/i.test(question)) return [text, ...notes.map((note) => sentencesOf(note)[0])].join(" ");
  if (/\b(simpl|easy|easier|beginner)/i.test(question)) return `In short: ${text} ${sentencesOf(notes[0] ?? "").slice(0, 2).join(" ")}`.trim();

  const asked = new Set(wordsOf(question));
  const found = [text, ...notes].flatMap(sentencesOf)
    .map((sentence, order) => ({ sentence, order, score: new Set(wordsOf(sentence).filter((word) => asked.has(word))).size }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, 3)
    .sort((a, b) => a.order - b.order);
  if (!found.length) return `This lesson does not answer that. "${title}" is about this: ${text}`;
  return found.map(({ sentence }) => sentence).join(" ");
};

const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// Suggests how to decide a dispute, with the reason and a reply. A person makes the decision.
export const adviseOnDispute = ({ reason, courseName, studentName, amount, lessonsDone, lessonsTotal, daysAfterPurchase, otherPayments }) => {
  const watched = `${lessonsDone} of ${count(lessonsTotal, "lesson")}`;
  const used = lessonsTotal ? lessonsDone / lessonsTotal : 0;
  const refund = {
    charged_twice: otherPayments > 0,
    not_delivered: lessonsDone === 0,
    not_mine: lessonsDone === 0,
    not_as_described: used < 0.5,
  }[reason];
  const because = {
    charged_twice: otherPayments > 0 ? `There ${otherPayments === 1 ? "is another payment" : `are ${otherPayments} other payments`} by this student for the same course.` : "There is only one payment by this student for this course.",
    not_delivered: lessonsDone === 0 ? "No lesson was finished since the purchase." : `The student finished ${watched}, so the course could be watched.`,
    not_mine: lessonsDone === 0 ? "Nobody used the course after the payment." : `Someone finished ${watched} from this account after the payment.`,
    not_as_described: `The student finished ${watched}. Our refund policy covers the first half of a course.`,
  }[reason];
  const reply = refund
    ? `Hi ${studentName}, thank you for telling us about "${courseName}". You are right, and I am sorry about the trouble. We are sending ${amount} back to the way you paid. It usually arrives in 5 to 7 days.`
    : `Hi ${studentName}, thank you for telling us about "${courseName}". We looked at your purchase from ${count(daysAfterPurchase, "day")} ago. ${because.replace("this student", "you").replace("The student finished", "You finished").replace("this course", "it")} For that reason we cannot refund it, and you keep full access to the course. If we missed something, reply and we will look again.`;
  return { decision: refund ? "refund" : "reject", because, reply };
};
