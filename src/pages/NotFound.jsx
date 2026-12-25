import Button from "../components/ui/Button";
import { usePageTitle } from "../hooks/usePageTitle";

export default function NotFound() {
  usePageTitle("Page not found");
  return (
    <div className="page grid flex-1 content-center justify-items-start gap-5 py-20">
      <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-6xl">We searched all n pages.</h1>
      <p className="max-w-lg text-lg">This one is not here. The link may be old, or the address may have a typo.</p>
      <div className="flex flex-wrap gap-3">
        <Button to="/catalog">Browse courses</Button>
        <Button to="/" variant="secondary">Go home</Button>
      </div>
    </div>
  );
}
