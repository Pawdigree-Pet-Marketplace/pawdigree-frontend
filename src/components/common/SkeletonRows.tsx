import SkeletonBlock from "./SkeletonBlock";
import SkeletonCircle from "./SkeletonCircle";
import SkeletonText from "./SkeletonText";
import "./SkeletonRows.css";

interface SkeletonRowsProps {
  count?: number;
  className?: string;
  media?: "square" | "circle" | "none";
}

export default function SkeletonRows({ count = 3, className, media = "square" }: SkeletonRowsProps) {
  const safeCount = Number.isSafeInteger(count) && count > 0 ? count : 0;
  return (
    <div aria-hidden="true" className={["skeleton-rows", className].filter(Boolean).join(" ")}>
      {Array.from({ length: safeCount }, (_, index) => (
        <div className={`skeleton-row${media === "none" ? " skeleton-row--no-media" : ""}`} key={index}>
          {media === "circle" ? <SkeletonCircle size="3.5rem" /> : null}
          {media === "square" ? <SkeletonBlock width="5rem" height="4.5rem" variant="rounded" /> : null}
          <div className="skeleton-row__content">
            <SkeletonText width="58%" height="1rem" />
            <SkeletonText width="88%" height="0.8rem" />
            <SkeletonText width="40%" height="0.75rem" />
          </div>
          <SkeletonBlock className="skeleton-row__action" width="5rem" height="2rem" variant="pill" />
        </div>
      ))}
    </div>
  );
}
