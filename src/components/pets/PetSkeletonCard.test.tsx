import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PetSkeletonCard from "./PetSkeletonCard";

describe("PetSkeletonCard", () => {
  it("renders the catalogue card details as decorative placeholders", () => {
    const { container } = render(<PetSkeletonCard />);
    const card = container.querySelector(".pet-catalogue-skeleton-card");

    expect(card).toHaveAttribute("aria-hidden", "true");
    expect(card?.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(1);
    expect(card?.querySelectorAll("a, button")).toHaveLength(0);
    expect(card?.querySelector(".pet-catalogue-skeleton-card__media")).toBeInTheDocument();
    expect(card?.querySelector(".pet-catalogue-skeleton-card__image")).toBeInTheDocument();
    expect(card?.querySelector(".pet-catalogue-skeleton-card__type")).toBeInTheDocument();
    expect(card?.querySelector(".pet-catalogue-skeleton-card__name .skeleton-text__line")).toBeInTheDocument();
    expect(card?.querySelectorAll(".pet-catalogue-skeleton-card__detail")).toHaveLength(2);
    expect(card?.querySelector(".pet-catalogue-skeleton-card__price")).toBeInTheDocument();
  });
});
