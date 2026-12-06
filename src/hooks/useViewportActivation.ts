import { useEffect, useRef, useState } from "react";

/** Activate below-the-fold work shortly before its section enters view. */
export default function useViewportActivation<T extends Element>(rootMargin = "400px 0px") {
  const ref = useRef<T | null>(null);
  const [active, setActive] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (active) return;
    const target = ref.current;
    let cancelled = false;
    const activateFallback = () => {
      queueMicrotask(() => {
        if (!cancelled) setActive(true);
      });
    };
    if (!target || typeof IntersectionObserver === "undefined") {
      activateFallback();
      return () => { cancelled = true; };
    }

    let observer: IntersectionObserver | undefined;
    try {
      observer = new IntersectionObserver(([entry]) => {
        if (!entry?.isIntersecting) return;
        setActive(true);
        observer?.disconnect();
      }, { rootMargin, threshold: 0 });
      observer.observe(target);
    } catch {
      activateFallback();
    }
    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [active, rootMargin]);

  return { ref, active };
}
