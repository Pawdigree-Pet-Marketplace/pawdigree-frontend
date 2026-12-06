import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearPublicGetCache } from "../../services/publicGetCache";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import CustomerVendorsPage from "./CustomerVendorsPage";

function renderDirectory(response: unknown) {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(response), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  }));
  vi.stubGlobal("fetch", fetchMock);
  render(
    <MemoryRouter initialEntries={["/vendors"]}>
      <Routes>
        <Route path="/vendors" element={<CustomerVendorsPage />} />
        <Route path="/vendors/:slug" element={<h1>Vendor profile route</h1>} />
      </Routes>
    </MemoryRouter>,
  );
  return fetchMock;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("vendor directory links", () => {
  beforeEach(() => clearPublicGetCache());
  it("uses the backend slug for vendor cards", async () => {
    renderDirectory([{ id: "business-uuid", slug: "velvet-paw-society", name: "Velvet Paw Society" }]);
    const link = await screen.findByRole("link", { name: /velvet paw society/i });
    expect(link).toHaveAttribute("href", "/vendors/velvet-paw-society");
    await userEvent.click(link);
    expect(await screen.findByRole("heading", { name: "Vendor profile route" })).toBeInTheDocument();
  });

  it("retains UUID navigation as a fallback for older list responses", async () => {
    renderDirectory([{ id: "business-uuid", name: "Legacy Vendor" }]);
    expect(await screen.findByRole("link", { name: /legacy vendor/i }))
      .toHaveAttribute("href", "/vendors/business-uuid");
  });
});
