import type { CSSProperties } from "react";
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
  height,
  gap = "0.5rem",
  className,
}: SkeletonTextProps) {
  const count = Number.isSafeInteger(lines) && lines >= 0 ? lines : 0;
  const classes = ["skeleton-text", className].filter(Boolean).join(" ");

  return (
    <div aria-hidden="true" className={classes} style={{ gap }}>
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className="skeleton-shape skeleton-text__line"
          style={{
            width: lineWidths?.[index] ?? width,
            ...(height !== undefined ? { height } : {}),
          }}
        />
      ))}
    </div>
  );
}
