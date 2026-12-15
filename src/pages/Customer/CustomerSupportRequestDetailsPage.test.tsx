import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import CustomerSupportRequestDetailsPage from "./CustomerSupportRequestDetailsPage";
import {
  getCustomerSupportRequest,
  listCustomerSupportMessages,
  sendCustomerSupportMessage,
  type CustomerSupportMessage,
  type CustomerSupportRequest,
} from "../../services/customerSupportApi";

vi.mock("../../services/customerSupportApi", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../services/customerSupportApi")>();
  return {
    ...actual,
    getCustomerSupportRequest: vi.fn(),
    listCustomerSupportMessages: vi.fn(),
    sendCustomerSupportMessage: vi.fn(),
  };
});

const mockRequest: CustomerSupportRequest = {
  request_id: "req-1",
  ticket_reference: "SUP-0001",
  requester_type: "CUSTOMER",
  category: "GENERAL_ENQUIRIES",
  subject: "Need help",
  description: "Original description here.",
  status: "OPEN",
  created_at: "2026-11-24T08:00:00Z",
  updated_at: "2026-11-24T08:00:00Z",
  resolved_at: null,
  closed_at: null,
};

const customerMessage: CustomerSupportMessage = {
  message_id: "m1",
  sender_type: "CUSTOMER",
  body: "Customer first message",
  created_at: "2026-11-24T09:00:00Z",
};

const supportMessage: CustomerSupportMessage = {
  message_id: "m2",
  sender_type: "SUPPORT",
  body: "Support reply here",
  created_at: "2026-11-24T10:00:00Z",
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/customer/support/req-1"]}>
      <Routes>
        <Route
          path="/customer/support/:requestId"
          element={<CustomerSupportRequestDetailsPage />}
        />
        <Route path="/customer/support" element={<h1>Support list</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("CustomerSupportRequestDetailsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCustomerSupportRequest).mockResolvedValue(mockRequest);
    vi.mocked(listCustomerSupportMessages).mockResolvedValue({
      count: 2,
      next: null,
      previous: null,
      // Deliberately out of order: the page must show chronological order.
      results: [supportMessage, customerMessage],
    });
  });

  it("displays request details and conversation in chronological order", async () => {
    renderPage();
    expect(await screen.findByText("Customer first message")).toBeInTheDocument();
    expect(screen.getByText("SUP-0001")).toBeInTheDocument();
    expect(screen.getAllByText("Need help").length).toBeGreaterThan(0);
    expect(screen.getByText("General Enquiries")).toBeInTheDocument();
    expect(screen.getByText("Original description here.")).toBeInTheDocument();
    expect(screen.getByText("Support reply here")).toBeInTheDocument();
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.getByText("Pawdigree Support")).toBeInTheDocument();

    const firstIndex = document.body.textContent!.indexOf(
      "Customer first message",
    );
    const secondIndex = document.body.textContent!.indexOf("Support reply here");
    expect(firstIndex).toBeLessThan(secondIndex);
  });

  it("sends a reply and shows the new message", async () => {
    vi.mocked(sendCustomerSupportMessage).mockResolvedValue({
      message_id: "m3",
      sender_type: "CUSTOMER",
      body: "A follow-up reply",
      created_at: "2026-11-24T11:00:00Z",
    });
    renderPage();
    await screen.findByText("Customer first message");

    fireEvent.change(screen.getByLabelText("Your reply"), {
      target: { value: "A follow-up reply" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    await waitFor(() =>
      expect(sendCustomerSupportMessage).toHaveBeenCalledWith(
        "req-1",
        "A follow-up reply",
      ),
    );
    expect(await screen.findByText("A follow-up reply")).toBeInTheDocument();
  });

  it("allows replies for RESOLVED requests without a status control", async () => {
    vi.mocked(getCustomerSupportRequest).mockResolvedValue({
      ...mockRequest,
      status: "RESOLVED",
    });
    renderPage();
    await screen.findByText("Customer first message");

    expect(screen.getByText("Resolved")).toBeInTheDocument();
    expect(screen.getByLabelText("Your reply")).not.toBeDisabled();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Your reply"), {
      target: { value: "Still need help" },
    });
    expect(screen.getByRole("button", { name: "Send" })).not.toBeDisabled();
    expect(screen.queryByLabelText(/status/i)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /resolve|close|reopen|assign/i }),
    ).not.toBeInTheDocument();
  });

  it("disables replies for CLOSED requests", async () => {
    vi.mocked(getCustomerSupportRequest).mockResolvedValue({
      ...mockRequest,
      status: "CLOSED",
    });
    renderPage();
    await screen.findByText("Customer first message");

    expect(screen.getByLabelText("Your reply")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Send" })).toBeDisabled();
    expect(
      screen.getByText(/this request is closed\. replies are disabled/i),
    ).toBeInTheDocument();
  });

  it("shows an error and allows retrying", async () => {
    vi.mocked(getCustomerSupportRequest)
      .mockRejectedValueOnce(new Error("Request not found."))
      .mockResolvedValueOnce(mockRequest);
    renderPage();
    expect(await screen.findByText("Request not found.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Customer first message")).toBeInTheDocument();
  });
});
