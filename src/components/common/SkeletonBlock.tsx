import type { CSSProperties } from "react";
import "./SkeletonPrimitives.css";

export type SkeletonBlockVariant = "rectangular" | "rounded" | "pill";

interface SkeletonBlockProps {
  width?: CSSProperties["width"];
  height?: CSSProperties["height"];
  variant?: SkeletonBlockVariant;
  className?: string;
  style?: CSSProperties;
}

export default function SkeletonBlock({
  width,
  height,
  variant = "rounded",
  className,
  style,
}: SkeletonBlockProps) {
  const classes = ["skeleton-shape", "skeleton-block", `skeleton-block--${variant}`, className]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      aria-hidden="true"
      className={classes}
      style={{ ...style, ...(width !== undefined ? { width } : {}), ...(height !== undefined ? { height } : {}) }}
    />
  );
}
