// Says who wrote an answer, so nobody takes a draft for a fact.
export default function AssistantNote({ source }) {
  return <p className="mt-3 text-xs text-richblack-300">{source === "claude" ? "Written by Claude. It can be wrong, so check what matters." : "Answered by built-in rules. With a key on the server, Claude writes these."}</p>;
}
