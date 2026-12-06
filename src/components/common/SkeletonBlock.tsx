import type { CSSProperties } from "react";
import Skeleton from "react-loading-skeleton";
import "./SkeletonPrimitives.css";

export type SkeletonBlockVariant = "rectangular" | "rounded" | "pill";

interface SkeletonBlockProps {
  width?: CSSProperties["width"];
  height?: CSSProperties["height"];
  variant?: SkeletonBlockVariant;
  className?: string;
  style?: CSSProperties;
}

const borderRadiusByVariant: Record<SkeletonBlockVariant, CSSProperties["borderRadius"]> = {
  rectangular: 0,
  rounded: "0.5rem",
  pill: "999px",
};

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
    <span aria-hidden="true" className="skeleton-block-container">
      <Skeleton
        inline
        width={width ?? "100%"}
        height={height ?? "1rem"}
        borderRadius={borderRadiusByVariant[variant]}
        className={classes}
        style={style}
      />
    </span>
  );
}
