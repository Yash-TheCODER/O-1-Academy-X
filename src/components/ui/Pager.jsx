import Button from "./Button";

export default function Pager({ page, totalPages, onChange, label }) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label={label} className="mt-5 flex items-center justify-center gap-4 text-sm">
      <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>Newer</Button>
      Page {page} of {totalPages}
      <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Older</Button>
    </nav>
  );
}
