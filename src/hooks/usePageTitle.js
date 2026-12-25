import { useEffect } from "react";

const SITE = "Nodal";

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE}` : `${SITE}: short courses for developers`;
  }, [title]);
}
