import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import SkeletonBlock from "./SkeletonBlock";
import SkeletonCircle from "./SkeletonCircle";
import SkeletonText from "./SkeletonText";

const skeletonStyles = readFileSync(
  resolve(process.cwd(), "src/components/common/SkeletonPrimitives.css"),
  "utf8",
);
const libraryStyles = readFileSync(
  resolve(process.cwd(), "node_modules/react-loading-skeleton/dist/skeleton.css"),
  "utf8",
);

describe("shared skeleton primitives", () => {
  it("renders each primitive with its defaults", () => {
    const { container } = render(
      <>
        <SkeletonBlock />
        <SkeletonText />
        <SkeletonCircle />
      </>,
    );

    expect(container.querySelector(".skeleton-block")).toHaveClass(
      "react-loading-skeleton",
      "skeleton-block--rounded",
    );
    expect(container.querySelectorAll(".skeleton-text__line")).toHaveLength(1);
    expect(container.querySelector(".skeleton-text__line")).toHaveStyle({ width: "100%" });
    expect(container.querySelector(".skeleton-circle")).toHaveStyle({
      width: "2.5rem",
      height: "2.5rem",
    });
  });

  it.each(["rectangular", "rounded", "pill"] as const)(
    "renders the %s block variant",
    (variant) => {
      const { container } = render(<SkeletonBlock variant={variant} />);

      expect(container.querySelector(".skeleton-block")).toHaveClass(`skeleton-block--${variant}`);
    },
  );

  it("renders a decorative block with configurable dimensions and shape", () => {
    const { container } = render(
      <SkeletonBlock width="18rem" height={120} variant="pill" className="custom-block" />,
    );
    const block = container.querySelector(".skeleton-block");

    expect(container.querySelector(".skeleton-block-container")).toHaveAttribute("aria-hidden", "true");
    expect(block).toHaveClass("skeleton-block--pill", "custom-block");
    expect(block).toHaveStyle({ width: "18rem", height: "120px" });
  });

  it("renders the requested text lines with shared and per-line widths", () => {
    const { container } = render(
      <SkeletonText lines={3} width="12rem" lineWidths={["40%", undefined, "75%"]} />,
    );
    const lines = container.querySelectorAll(".skeleton-text__line");

    expect(container.querySelector(".skeleton-text")).toHaveAttribute("aria-hidden", "true");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toHaveStyle({ width: "40%" });
    expect(lines[1]).toHaveStyle({ width: "12rem" });
    expect(lines[2]).toHaveStyle({ width: "75%" });
  });

  it("renders a decorative circle with the requested size", () => {
    const { container } = render(<SkeletonCircle size={48} />);
    const circle = container.querySelector(".skeleton-circle");

    expect(container.querySelector(".skeleton-circle-container")).toHaveAttribute("aria-hidden", "true");
    expect(circle).toHaveStyle({ width: "48px", height: "48px" });
  });

  it.each([
    ["negative", -2],
    ["fractional", 1.5],
    ["NaN", Number.NaN],
    ["positive infinity", Number.POSITIVE_INFINITY],
    ["negative infinity", Number.NEGATIVE_INFINITY],
    ["string", "3" as unknown as number],
    ["null", null as unknown as number],
  ])("renders no lines for an invalid %s line count", (_kind, lines) => {
    const { container } = render(<SkeletonText lines={lines} />);

    expect(container.querySelectorAll(".skeleton-text__line")).toHaveLength(0);
  });

  it("uses Pawdigree colors and respects reduced-motion preferences", () => {
    expect(skeletonStyles).toMatch(/--base-color:\s*var\(--sand/);
    expect(skeletonStyles).toMatch(/--highlight-color:\s*var\(--paper/);
    expect(libraryStyles).toMatch(/@media\s*\(prefers-reduced-motion\)\s*\{\s*\.react-loading-skeleton\s*\{[\s\S]*?--pseudo-element-display:\s*none/);
  });
});
