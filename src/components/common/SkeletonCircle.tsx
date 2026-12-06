import type { CSSProperties } from "react";
import "./SkeletonPrimitives.css";

interface SkeletonCircleProps {
  size?: CSSProperties["width"];
  className?: string;
  style?: CSSProperties;
}

export default function SkeletonCircle({ size = "2.5rem", className, style }: SkeletonCircleProps) {
  const classes = ["skeleton-shape", "skeleton-circle", className].filter(Boolean).join(" ");

  return (
    <span
      aria-hidden="true"
      className={classes}
      style={{ ...style, width: size, height: size }}
    />
  );
}
