import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ServiceSkeletonCard from "./ServiceSkeletonCard";

describe("ServiceSkeletonCard", () => {
  it("renders the service card placeholders as decorative content", () => {
    const { container } = render(<ServiceSkeletonCard />);
    const card = container.querySelector(".services-skeleton-card");

    expect(card).toHaveAttribute("aria-hidden", "true");
    expect(card?.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(1);
    expect(card?.querySelectorAll("a, button")).toHaveLength(0);
    expect(card?.querySelector(".services-skeleton-card__image-fill")).toBeInTheDocument();
    expect(card?.querySelector(".services-skeleton-card__availability")).toBeInTheDocument();
    expect(card?.querySelector(".services-skeleton-card__category")).toBeInTheDocument();
    expect(card?.querySelector(".services-skeleton-card__title .skeleton-text__line")).toBeInTheDocument();
    expect(
      card?.querySelectorAll(".services-skeleton-card__description .skeleton-text__line"),
    ).toHaveLength(2);
    expect(card?.querySelector(".services-skeleton-card__business")).toBeInTheDocument();
    expect(card?.querySelectorAll(".services-skeleton-card__meta-item")).toHaveLength(2);
    expect(card?.querySelector(".services-skeleton-card__rating")).toBeInTheDocument();
    expect(card?.querySelector(".services-skeleton-card__price")).toBeInTheDocument();
    expect(card?.querySelector(".services-skeleton-card__view-shape")).toBeInTheDocument();
  });
});
