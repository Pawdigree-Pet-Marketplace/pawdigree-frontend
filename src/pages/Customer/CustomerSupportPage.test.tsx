import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import CustomerSupportPage from "./CustomerSupportPage";
import {
  createCustomerSupportRequest,
  listCustomerSupportRequests,
  type CustomerSupportRequest,
} from "../../services/customerSupportApi";

vi.mock("../../services/customerSupportApi", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../services/customerSupportApi")>();
  return {
    ...actual,
    createCustomerSupportRequest: vi.fn(),
    listCustomerSupportRequests: vi.fn(),
  };
});

const mockRequest: CustomerSupportRequest = {
  request_id: "req-1",
  ticket_reference: "SUP-0001",
  requester_type: "CUSTOMER",
  category: "PET_ADOPTION",
  subject: "Question about adoption",
  description: "I need help with my adoption application.",
  status: "OPEN",
  created_at: "2026-11-24T08:00:00Z",
  updated_at: "2026-11-24T08:00:00Z",
  resolved_at: null,
  closed_at: null,
};

function DetailPage() {
  const location = useLocation();
  const message =
    location.state &&
    typeof location.state === "object" &&
    "message" in location.state
      ? String((location.state as { message?: unknown }).message ?? "")
      : "";
  return (
    <div>
      <h1>Request details</h1>
      {message && <p role="status">{message}</p>}
    </div>
  );
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/customer/support"]}>
      <Routes>
        <Route path="/customer/support" element={<CustomerSupportPage />} />
        <Route path="/customer/support/:requestId" element={<DetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("CustomerSupportPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listCustomerSupportRequests).mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [mockRequest],
    });
  });

  it("shows a loading state while requests are being fetched", () => {
    vi.mocked(listCustomerSupportRequests).mockReturnValue(
      new Promise(() => {}),
    );
    renderPage();
    expect(
      screen.getByText(/loading your support requests/i),
    ).toBeInTheDocument();
  });

  it("displays customer requests with reference, category, status, and date", async () => {
    renderPage();
    expect(await screen.findByText("SUP-0001")).toBeInTheDocument();
    expect(screen.getByText("Question about adoption")).toBeInTheDocument();
    expect(screen.getByText("Pet Adoption")).toBeInTheDocument();
    expect(screen.getByText("Open")).toBeInTheDocument();
    expect(screen.getByText(/24 Nov 2026/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /view request/i }),
    ).toHaveAttribute("href", "/customer/support/req-1");
  });

  it("shows the empty state when there are no requests", async () => {
    vi.mocked(listCustomerSupportRequests).mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    renderPage();
    expect(await screen.findByText("No support requests yet")).toBeInTheDocument();
  });

  it("uses backend pagination next and previous links", async () => {
    vi.mocked(listCustomerSupportRequests)
      .mockResolvedValueOnce({
        count: 2,
        next: "https://api.example/api/support/requests/?page=2",
        previous: null,
        results: [mockRequest],
      })
      .mockResolvedValueOnce({
        count: 2,
        next: null,
        previous: "https://api.example/api/support/requests/",
        results: [{ ...mockRequest, request_id: "req-2", subject: "Second" }],
      });
    renderPage();
    expect(await screen.findByText("Question about adoption")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Second")).toBeInTheDocument();
    expect(listCustomerSupportRequests).toHaveBeenLastCalledWith(
      "https://api.example/api/support/requests/?page=2",
    );
    fireEvent.click(screen.getByRole("button", { name: "Previous" }));
    await waitFor(() =>
      expect(listCustomerSupportRequests).toHaveBeenLastCalledWith(
        "https://api.example/api/support/requests/",
      ),
    );
  });

  async function openSubmitForm() {
    renderPage();
    await screen.findByText("Question about adoption");
    fireEvent.click(
      screen.getByRole("button", { name: /submit a new support request/i }),
    );
    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "PET_ADOPTION" },
    });
    fireEvent.change(screen.getByLabelText("Subject"), {
      target: { value: "Adoption help" },
    });
  }

  const wordsOf = (count: number, word = "word") =>
    Array.from({ length: count }, () => word).join(" ");

  it("submits a new request with only category, subject, and description", async () => {
    vi.mocked(createCustomerSupportRequest).mockResolvedValue({
      ...mockRequest,
      request_id: "req-99",
      ticket_reference: "SUP-0099",
    });
    renderPage();
    await screen.findByText("Question about adoption");

    fireEvent.click(
      screen.getByRole("button", { name: /submit a new support request/i }),
    );
    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "PET_ADOPTION" },
    });
    fireEvent.change(screen.getByLabelText("Subject"), {
      target: { value: "Adoption help" },
    });
    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Please help me adopt." },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Submit support request" }),
    );

    await waitFor(() =>
      expect(createCustomerSupportRequest).toHaveBeenCalledWith({
        category: "PET_ADOPTION",
        subject: "Adoption help",
        description: "Please help me adopt.",
      }),
    );
    expect(await screen.findByText(/has been submitted/i)).toBeInTheDocument();
  });

  it("updates the description word counter while typing and deleting", async () => {
    await openSubmitForm();

    expect(screen.getByText("0/300 words")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Hello brave world" },
    });
    expect(screen.getByText("3/300 words")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Hello" },
    });
    expect(screen.getByText("1/300 words")).toBeInTheDocument();
  });

  it("accepts a description under 300 words", async () => {
    vi.mocked(createCustomerSupportRequest).mockResolvedValue({
      ...mockRequest,
      request_id: "req-99",
      ticket_reference: "SUP-0099",
    });
    await openSubmitForm();

    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: "Please help me adopt." },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Submit support request" }),
    );

    await waitFor(() =>
      expect(createCustomerSupportRequest).toHaveBeenCalledWith({
        category: "PET_ADOPTION",
        subject: "Adoption help",
        description: "Please help me adopt.",
      }),
    );
    expect(await screen.findByText(/has been submitted/i)).toBeInTheDocument();
  });

  it("accepts a description of exactly 300 words", async () => {
    vi.mocked(createCustomerSupportRequest).mockResolvedValue({
      ...mockRequest,
      request_id: "req-99",
      ticket_reference: "SUP-0099",
    });
    await openSubmitForm();
    const description = wordsOf(300);

    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: description },
    });
    expect(screen.getByText("300/300 words")).toBeInTheDocument();
    expect(
      screen.getByText(/maximum of 300 words reached/i),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Submit support request" }),
    );

    await waitFor(() =>
      expect(createCustomerSupportRequest).toHaveBeenCalledWith({
        category: "PET_ADOPTION",
        subject: "Adoption help",
        description,
      }),
    );
    expect(await screen.findByText(/has been submitted/i)).toBeInTheDocument();
  });

  it("does not submit more than 300 words", async () => {
    vi.mocked(createCustomerSupportRequest).mockResolvedValue({
      ...mockRequest,
      request_id: "req-99",
      ticket_reference: "SUP-0099",
    });
    await openSubmitForm();
    const description = `${wordsOf(300)} overflowword`;

    fireEvent.change(screen.getByLabelText("Description"), {
      target: { value: description },
    });

    const textarea = screen.getByLabelText(
      "Description",
    ) as HTMLTextAreaElement;
    expect(textarea.value.trim().split(/\s+/)).toHaveLength(300);
    expect(screen.getByText("300/300 words")).toBeInTheDocument();
    expect(
      screen.getByText(/maximum of 300 words reached/i),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Submit support request" }),
    );

    await waitFor(() => expect(createCustomerSupportRequest).toHaveBeenCalled());
    expect(createCustomerSupportRequest).not.toHaveBeenCalledWith(
      expect.objectContaining({ description }),
    );
    const submittedDescription = vi.mocked(
      createCustomerSupportRequest,
    ).mock.calls.at(-1)?.[0].description as string;
    expect(submittedDescription.trim().split(/\s+/)).toHaveLength(300);
    expect(submittedDescription).not.toContain("overflowword");
  });

  it("shows an error and allows retrying", async () => {
    vi.mocked(listCustomerSupportRequests)
      .mockRejectedValueOnce(new Error("Unable to load support requests."))
      .mockResolvedValueOnce({
        count: 1,
        next: null,
        previous: null,
        results: [mockRequest],
      });
    renderPage();
    expect(
      await screen.findByText("Unable to load support requests."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(await screen.findByText("Question about adoption")).toBeInTheDocument();
    expect(listCustomerSupportRequests).toHaveBeenCalledTimes(2);
  });
});
