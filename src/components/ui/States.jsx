import { useEffect, useState } from "react";
import Button from "./Button";

const SLOW_AFTER = 5000;

// The server runs on a free plan and sleeps when nobody uses it. Say so instead of
// leaving someone in front of a spinner for a minute.
function SlowNotice() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER);
    return () => clearTimeout(timer);
  }, []);
  if (!slow) return null;
  return <p role="status" className="mx-auto mt-8 max-w-md animate-rise text-center">The server is waking up. It sleeps when nobody is around, and starting can take a minute.</p>;
}

export function PageLoader({ children }) {
  return (
    <div>
      {children ?? (
        <div role="status" className="grid min-h-[50vh] place-items-center">
          <span className="loader" />
          <span className="sr-only">Loading</span>
        </div>
      )}
      <SlowNotice />
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div role="alert" className="mx-auto grid min-h-[40vh] max-w-md place-items-center content-center gap-2 py-12 text-center">
      <h2 className="text-2xl font-semibold">That did not load</h2>
      <p>{error.message}.</p>
      {onRetry && <Button onClick={onRetry} className="mt-4">Try again</Button>}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="panel grid place-items-center gap-2 px-6 py-14 text-center">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children && <p className="max-w-md">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// Loading, error and success for one useRequest() call.
export function RequestState({ request, skeleton, children }) {
  if (request.error) return <ErrorState error={request.error} onRetry={request.reload} />;
  if (!request.data) return <PageLoader>{skeleton}</PageLoader>;
  return children(request.data);
}
