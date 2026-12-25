// Lesson notes use two marks: **bold** and `code`. Everything else is plain text, so nothing
// an instructor types can end up as HTML.
export default function RichText({ children }) {
  return children.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) => {
    if (part.startsWith("**")) return <strong key={i} className="font-semibold text-ink">{part.slice(2, -2)}</strong>;
    if (part.startsWith("`")) return <code key={i} className="number rounded bg-raised px-1.5 py-0.5 text-[0.9em] text-ink">{part.slice(1, -1)}</code>;
    return part;
  });
}
