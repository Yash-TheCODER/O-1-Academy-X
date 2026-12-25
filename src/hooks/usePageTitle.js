import { useEffect } from "react";

const SITE = "O(1) Academy X";

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE}` : `${SITE}: short courses for developers`;
  }, [title]);
}
