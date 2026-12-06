import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import SkeletonRows from "./SkeletonRows";

describe("SkeletonRows", () => {
  it("renders the requested number of decorative rows", () => {
    const { container } = render(<SkeletonRows count={4} />);
    expect(container.querySelectorAll(".skeleton-row")).toHaveLength(4);
    expect(container.querySelector(".skeleton-rows")).toHaveAttribute("aria-hidden", "true");
  });

  it("supports rows without media", () => {
    const { container } = render(<SkeletonRows count={2} media="none" />);
    expect(container.querySelectorAll(".skeleton-row--no-media")).toHaveLength(2);
    expect(container.querySelectorAll(".skeleton-row > .skeleton-block-container")).toHaveLength(2);
  });

  it("renders circular media with the shared circle primitive", () => {
    const { container } = render(<SkeletonRows count={1} media="circle" />);
    expect(container.querySelector(".skeleton-circle")).toHaveStyle({ width: "3.5rem", height: "3.5rem" });
  });
});
