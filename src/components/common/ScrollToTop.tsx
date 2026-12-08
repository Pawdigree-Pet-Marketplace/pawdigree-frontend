import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Sends the window back to the top whenever the page (pathname) changes.
 * Query-string changes (filters, pagination) are ignored on purpose so pages
 * that manage their own scrolling keep working.
 */
export default function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    // Stop the browser restoring an old position on refresh / back.
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
