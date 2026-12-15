import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CustomerNotificationsPage from "./CustomerNotificationsPage";

vi.mock("../../components/navigation/CustomerDashboardNav/CustomerDashboardNav", () => ({
  default: () => <div>CustomerDashboardNav</div>,
}));

vi.mock("../../components/notifications/NotificationCenter", () => ({
  default: (props: { role: string; presentation: string; showPageTitle?: boolean }) => (
    <div
      data-testid="notification-center"
      data-role={props.role}
      data-presentation={props.presentation}
      data-show-page-title={String(props.showPageTitle)}
    >
      Notification list
    </div>
  ),
}));

describe("CustomerNotificationsPage", () => {
  it("renders the customer banner above the shared notification list", () => {
    const { container } = render(<CustomerNotificationsPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Notifications" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Stay in the loop")).toBeInTheDocument();
    expect(
      screen.getByText(/All your latest Pawdigree updates in one place/),
    ).toBeInTheDocument();

    const decoration = container.querySelector(
      ".customer-notifications-hero-decoration",
    );
    expect(decoration).toHaveAttribute("aria-hidden", "true");

    const center = screen.getByTestId("notification-center");
    expect(center).toHaveAttribute("data-role", "customer");
    expect(center).toHaveAttribute("data-presentation", "page");
    expect(center).toHaveAttribute("data-show-page-title", "false");
  });
});
