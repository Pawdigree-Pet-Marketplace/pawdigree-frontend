import type { CSSProperties } from "react";
import Skeleton from "react-loading-skeleton";
import "./SkeletonPrimitives.css";

interface SkeletonCircleProps {
  size?: CSSProperties["width"];
  className?: string;
  style?: CSSProperties;
}

export default function SkeletonCircle({ size = "2.5rem", className, style }: SkeletonCircleProps) {
  const classes = ["skeleton-shape", "skeleton-circle", className].filter(Boolean).join(" ");

  return (
    <span aria-hidden="true" className="skeleton-circle-container">
      <Skeleton inline circle width={size} height={size} className={classes} style={style} />
    </span>
  );
}
