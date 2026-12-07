import type { CSSProperties } from "react";
import Skeleton from "react-loading-skeleton";
import "./SkeletonPrimitives.css";

interface SkeletonTextProps {
  lines?: number;
  width?: CSSProperties["width"];
  lineWidths?: Array<CSSProperties["width"]>;
  height?: CSSProperties["height"];
  gap?: CSSProperties["gap"];
  className?: string;
}

export default function SkeletonText({
  lines = 1,
  width = "100%",
  lineWidths,
  height = "0.875rem",
  gap = "0.5rem",
  className,
}: SkeletonTextProps) {
  const count = Number.isSafeInteger(lines) && lines >= 0 ? lines : 0;
  const classes = ["skeleton-text", className].filter(Boolean).join(" ");

  return (
    <div aria-hidden="true" className={classes} style={{ gap }}>
      {Array.from({ length: count }, (_, index) => (
        <Skeleton
          key={index}
          inline
          width={lineWidths?.[index] ?? width}
          height={height}
          borderRadius="999px"
          className="skeleton-shape skeleton-text__line"
          containerClassName="skeleton-text__item"
        />
      ))}
    </div>
  );
}
