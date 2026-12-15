import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import RefundRequestModal from "./RefundRequestModal";
import { createRefundRequest } from "../../services/orders/refundRequestsApi";

vi.mock("../../services/orders/refundRequestsApi", () => ({
  createRefundRequest: vi.fn(),
}));

const createdRequest = {
  id: 1,
  vendor_order_id: 661,
  order_id: 66,
  business_name: "Happy Paws Store",
  reason: "DAMAGED",
  description: "Item arrived damaged.",
  amount: null,
  currency: "UGX",
  status: "REQUESTED",
  rejection_reason: null,
  created_at: "2026-12-13T10:00:00Z",
  updated_at: "2026-12-13T10:00:00Z",
};

function renderModal() {
  const onClose = vi.fn();
  const onSuccess = vi.fn();
  render(
    <RefundRequestModal
      vendorOrderId={661}
      businessName="Happy Paws Store"
      onClose={onClose}
      onSuccess={onSuccess}
    />,
  );
  return { onClose, onSuccess };
}

describe("RefundRequestModal description limit", () => {
  it("shows a 0/300 character counter with no word count or other limit", () => {
    renderModal();

    expect(screen.getByText("0/300")).toBeInTheDocument();
    expect(screen.queryByText(/words/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/2000/)).not.toBeInTheDocument();
  });

  it("updates the counter as the customer types", async () => {
    const user = userEvent.setup();
    renderModal();

    await user.type(screen.getByLabelText(/Description/), "Damaged item");

    expect(screen.getByText("12/300")).toBeInTheDocument();
  });

  it("prevents typing and pasting beyond 300 characters", () => {
    renderModal();
    const textarea = screen.getByLabelText(/Description/);

    expect(textarea).toHaveAttribute("maxLength", "300");

    fireEvent.change(textarea, { target: { value: "a".repeat(350) } });

    expect(textarea).toHaveValue("a".repeat(300));
    expect(screen.getByText("300/300")).toBeInTheDocument();
  });

  it("submits the description through the existing refund API", async () => {
    const user = userEvent.setup();
    vi.mocked(createRefundRequest).mockResolvedValue(createdRequest);
    const { onClose, onSuccess } = renderModal();

    await user.type(screen.getByLabelText(/Description/), "Item arrived damaged.");
    await user.click(screen.getByRole("button", { name: "Submit Request" }));

    expect(createRefundRequest).toHaveBeenCalledWith({
      vendor_order: 661,
      reason: "DAMAGED",
      description: "Item arrived damaged.",
    });
    expect(onSuccess).toHaveBeenCalledWith(createdRequest);
    expect(onClose).toHaveBeenCalled();
  });

  it("closes without submitting when Cancel is clicked", async () => {
    const user = userEvent.setup();
    const { onClose } = renderModal();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onClose).toHaveBeenCalled();
    expect(createRefundRequest).not.toHaveBeenCalled();
  });
});
