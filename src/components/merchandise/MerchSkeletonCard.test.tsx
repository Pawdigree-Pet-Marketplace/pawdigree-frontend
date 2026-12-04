import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import MerchSkeletonCard from "./MerchSkeletonCard";

describe("MerchSkeletonCard", () => {
  it("matches the merchandise card structure with decorative placeholders", () => {
    const { container } = render(<MerchSkeletonCard />);
    const card = container.querySelector(".merch-skeleton-card");

    expect(card).toHaveAttribute("aria-hidden", "true");
    expect(card?.querySelector(".merch-skeleton-card__image")).toBeInTheDocument();
    expect(card?.querySelector(".merch-skeleton-card__category")).toBeInTheDocument();
    expect(card?.querySelector(".merch-skeleton-card__favourite")).toHaveStyle({
      width: "38px",
      height: "38px",
    });
    expect(card?.querySelector(".merch-skeleton-card__title .skeleton-text__line")).toBeInTheDocument();
    expect(card?.querySelector(".merch-skeleton-card__price")).toBeInTheDocument();
    expect(card?.querySelector(".merch-skeleton-card__stock")).toBeInTheDocument();
    expect(card?.querySelector(".merch-skeleton-card__vendor")).toBeInTheDocument();
    expect(card?.querySelectorAll(".merch-skeleton-card__action-shape")).toHaveLength(2);
    expect(card?.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(1);
  });

  it("can omit the optional category chip placeholder", () => {
    const { container } = render(<MerchSkeletonCard showCategoryChip={false} />);

    expect(container.querySelector(".merch-skeleton-card__category")).not.toBeInTheDocument();
  });
});
