import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { selectIsGuest } from "../../slices/authSlice";
import Button from "./Button";

const SLOW_AFTER = 5000;

// The server runs on a free plan and sleeps when nobody uses it. Say so instead of
// leaving a first-time visitor in front of a spinner for a minute.
function SlowNotice() {
  const [slow, setSlow] = useState(false);
  const isGuest = useSelector(selectIsGuest);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER);
    return () => clearTimeout(timer);
  }, []);
  if (!slow || isGuest) return null;
  return (
    <div role="status" className="panel mx-auto mt-8 max-w-lg animate-rise p-5 text-center">
      <p className="font-semibold text-richblack-5">The course server is waking up</p>
      <p className="mt-1 text-sm">It sleeps when nobody is around, and starting can take a minute. Guest mode is ready right now.</p>
      <Button to="/guest" size="sm" className="mt-4">Explore as a guest</Button>
    </div>
  );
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
  const isGuest = useSelector(selectIsGuest);
  return (
    <div role="alert" className="mx-auto grid min-h-[40vh] max-w-md place-items-center content-center gap-2 py-12 text-center">
      <h2 className="text-2xl font-bold">That did not load</h2>
      <p>{error.message}.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        {onRetry && <Button onClick={onRetry} variant={isGuest ? "primary" : "secondary"}>Try again</Button>}
        {!isGuest && <Button to="/guest">Explore as a guest</Button>}
      </div>
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="panel grid place-items-center gap-2 px-6 py-14 text-center">
      <h2 className="text-xl font-bold">{title}</h2>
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
