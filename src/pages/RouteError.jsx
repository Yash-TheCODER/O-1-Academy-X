import Button from "../components/ui/Button";
import Logo from "../components/ui/Logo";

// Shown when a page crashes or its code cannot be downloaded, which also
// happens in tabs left open while a new version is released.
export default function RouteError() {
  return (
    <div className="page grid min-h-screen content-center justify-items-start gap-5">
      <Logo />
      <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">This page did not load</h1>
      <p className="max-w-lg text-lg">There may be a new version of the site, or the connection dropped. Reloading usually fixes it.</p>
      <div className="flex gap-3">
        <Button onClick={() => window.location.reload()}>Reload</Button>
        <Button onClick={() => window.location.assign("/")} variant="secondary">Go home</Button>
      </div>
    </div>
  );
}
