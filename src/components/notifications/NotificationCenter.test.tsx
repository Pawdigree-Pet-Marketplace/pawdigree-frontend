import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NotificationCenter from "./NotificationCenter";
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "../../services/notificationsApi";

import {
  getRefundRequestById,
  type RefundRequest,
} from "../../services/orders/refundRequestsApi";

const navigate = vi.fn();
vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => navigate,
}));
vi.mock("../../services/notificationsApi", () => ({
  getNotifications: vi.fn(),
  getUnreadNotificationCount: vi.fn(),
  markAllNotificationsRead: vi.fn(),
  markNotificationRead: vi.fn(),
}));
vi.mock("../../services/orders/refundRequestsApi", () => ({
  getRefundRequestById: vi.fn(),
}));

const notification = {
  notification_id: 12,
  type: "ADOPTION_NEW",
  message: "A new adoption application was submitted.",
  business_id: "business-42",
  business_name: "Bam Bam Homes",
  reference_type: "adoption",
  reference_id: "application-7",
  is_read: false,
  created_at: "2026-11-25T10:00:00Z",
  updated_at: "2026-11-25T10:00:00Z",
};

const refundNotification = {
  ...notification,
  notification_id: 21,
  type: "REFUND_REQUEST_APPROVED",
  message: "Your refund request was approved.",
  business_id: null,
  business_name: null,
  reference_type: "refund_request",
  reference_id: "661",
};

const refundRequest: RefundRequest = {
  id: 661,
  vendor_order_id: 962,
  order_id: 66,
  business_name: "Happy Paws Store",
  reason: "DAMAGED",
  description: "Item arrived damaged.",
  amount: null,
  currency: "UGX",
  status: "APPROVED",
  rejection_reason: null,
  created_at: "2026-11-25T10:00:00Z",
  updated_at: "2026-11-25T10:00:00Z",
};

describe("NotificationCenter", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getUnreadNotificationCount).mockResolvedValue({ unread: 1 });
    vi.mocked(getNotifications).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [notification],
    });
    vi.mocked(markNotificationRead).mockResolvedValue();
    vi.mocked(markAllNotificationsRead).mockResolvedValue({ unread: 0 });
    vi.mocked(getRefundRequestById).mockResolvedValue(refundRequest);
  });

  it("loads business-scoped vendor notifications and opens the matching adoption application", async () => {
    render(<NotificationCenter role="vendor" businessId="business-42" />);
    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));

    expect(
      await screen.findByText("A new adoption application was submitted."),
    ).toBeInTheDocument();
    expect(getNotifications).toHaveBeenCalledWith("vendor", {
      businessId: "business-42",
    });
    expect(screen.getByText("Bam Bam Homes")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /open/i }));
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith(
        "/vendor/business/business-42/adoption-applications?application=application-7",
      ),
    );
    expect(markNotificationRead).toHaveBeenCalledWith("vendor", 12);
  });

  it("marks all customer notifications read", async () => {
    render(<NotificationCenter role="customer" />);
    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));
    expect(
      await screen.findByText("A new adoption application was submitted."),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Mark all notifications as read" }),
    );
    await waitFor(() =>
      expect(markAllNotificationsRead).toHaveBeenCalledWith(
        "customer",
        undefined,
      ),
    );
  });

  it("marks only the selected vendor business notifications read", async () => {
    render(
      <NotificationCenter
        role="vendor"
        businessId="business-42"
        presentation="page"
      />,
    );
    expect(
      await screen.findByText("A new adoption application was submitted."),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Mark all notifications as read" }),
    );
    await waitFor(() =>
      expect(markAllNotificationsRead).toHaveBeenCalledWith(
        "vendor",
        "business-42",
      ),
    );
  });

  it("reports an empty state", async () => {
    vi.mocked(getNotifications).mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    render(<NotificationCenter role="customer" />);
    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));
    expect(
      await screen.findByText("No notifications yet."),
    ).toBeInTheDocument();
    expect(getUnreadNotificationCount).toHaveBeenCalledWith(
      "customer",
      undefined,
    );
  });

  it("renders all notifications as a page without a bell trigger", async () => {
    render(<NotificationCenter role="customer" presentation="page" />);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Notifications" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("A new adoption application was submitted."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Notifications/ }),
    ).not.toBeInTheDocument();
  });

  it("shows a recoverable error when notifications cannot be loaded", async () => {
    vi.mocked(getNotifications).mockRejectedValue(
      new Error("Notifications could not be loaded."),
    );
    render(<NotificationCenter role="customer" />);
    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Notifications could not be loaded.",
    );
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  });

  it("opens the customer's bookings from a booking notification", async () => {
    vi.mocked(getNotifications).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [
        {
          ...notification,
          notification_id: 91,
          type: "BOOKING_UPDATED",
          message: "Your booking was accepted.",
          reference_type: "booking",
          reference_id: "55",
        },
      ],
    });
    render(<NotificationCenter role="customer" />);
    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));
    fireEvent.click(await screen.findByRole("button", { name: /open/i }));
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith("/customer/bookings"),
    );
  });

  it("shows an Open button for a customer refund notification", async () => {
    vi.mocked(getNotifications).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [refundNotification],
    });
    render(<NotificationCenter role="customer" />);
    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));

    expect(
      await screen.findByText("Your refund request was approved."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /open/i })).toBeInTheDocument();
  });

  it("fetches the refund request by its reference ID and navigates to the parent order", async () => {
    vi.mocked(getNotifications).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [refundNotification],
    });
    render(<NotificationCenter role="customer" />);
    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));
    expect(
      await screen.findByText("Your refund request was approved."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /open/i }));

    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith("/customer/orders/66"),
    );
    expect(getRefundRequestById).toHaveBeenCalledWith(661);
    expect(navigate).not.toHaveBeenCalledWith("/customer/orders/661");
    expect(navigate).not.toHaveBeenCalledWith("/customer/orders/962");
    expect(markNotificationRead).toHaveBeenCalledWith("customer", 21);
  });

  it("shows an error and does not navigate when the refund request cannot be fetched", async () => {
    vi.mocked(getRefundRequestById).mockRejectedValue(
      new Error("Refund request not found."),
    );
    vi.mocked(getNotifications).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [refundNotification],
    });
    render(<NotificationCenter role="customer" />);
    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));
    expect(
      await screen.findByText("Your refund request was approved."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /open/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Refund request not found.",
    );
    expect(navigate).not.toHaveBeenCalled();
  });

  it("opens a customer order notification without fetching a refund request", async () => {
    const orderNotification = {
      ...notification,
      notification_id: 22,
      type: "ORDER_STATUS",
      message: "Your order was delivered.",
      business_id: null,
      business_name: null,
      reference_type: "order",
      reference_id: "66",
    };
    vi.mocked(getNotifications).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [orderNotification],
    });
    render(<NotificationCenter role="customer" />);
    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));
    expect(
      await screen.findByText("Your order was delivered."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /open/i }));

    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith("/customer/orders/66"),
    );
    expect(getRefundRequestById).not.toHaveBeenCalled();
  });

  it("does not show an Open button for a vendor refund notification", async () => {
    vi.mocked(getNotifications).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [refundNotification],
    });
    render(<NotificationCenter role="vendor" businessId="business-42" />);
    fireEvent.click(screen.getByRole("button", { name: /notifications/i }));

    expect(
      await screen.findByText("Your refund request was approved."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /open/i }),
    ).not.toBeInTheDocument();
    expect(getRefundRequestById).not.toHaveBeenCalled();
  });
});
