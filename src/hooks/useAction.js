import { useCallback, useRef, useState } from "react";
import toast from "react-hot-toast";

// Wraps something the user starts (save, delete, pay). It blocks a second click while the
// first is running and shows the error if it fails. Resolves to undefined on failure.
export function useAction(action, { success } = {}) {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const latest = useRef(action);
  latest.current = action;

  const run = useCallback(
    async (...args) => {
      if (running.current) return undefined;
      running.current = true;
      setBusy(true);
      try {
        const result = await latest.current(...args);
        if (success) toast.success(success);
        return result ?? true;
      } catch (error) {
        toast.error(error.message);
        return undefined;
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [success]
  );
  return [run, busy];
}
