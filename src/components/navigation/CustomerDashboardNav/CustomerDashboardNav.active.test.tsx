import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import CustomerDashboardNav from "./CustomerDashboardNav";
import { FeedbackProvider } from "../../feedback/FeedbackProvider";

vi.mock("../../../services/notificationsApi", () => ({
  getUnreadNotificationCount: vi.fn().mockResolvedValue({ unread: 0 }),
}));

describe("CustomerDashboardNav active item", () => {
  it.each([
    ["/customer/adoption", "Adoption"],
    ["/adoption-request", "Adoption"],
    ["/customer/orders/12", "Orders"],
    ["/customer/tracking/12", "Orders"],
    ["/services/5", "Pet Services"],
    ["/merchandise/3", "Pet Store"],
    ["/customer/bookings", "My Bookings"],
    ["/customer/support", "Support"],
    ["/customer/support/req-1", "Support"],
  ])("marks the right item on %s", (path, label) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <FeedbackProvider>
          <CustomerDashboardNav />
        </FeedbackProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: label })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
