import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { FeedbackProvider } from "../../feedback";
import { ConfirmLogout } from "./ConfirmLogout";

const { apiRequestMock, clearSessionMock, getSessionTokenMock } = vi.hoisted(() => ({
  apiRequestMock: vi.fn(),
  clearSessionMock: vi.fn(),
  getSessionTokenMock: vi.fn(),
}));

vi.mock("../../../services/api", () => ({ apiRequest: apiRequestMock }));
vi.mock("../../../services/auth/authStorage", () => ({
  clearAuthSession: clearSessionMock,
  getSessionToken: getSessionTokenMock,
}));

function Harness() {
  const [isOpen, setIsOpen] = useState(false);
  return <>
    <button type="button" onClick={() => setIsOpen(true)}>Open logout</button>
    <ConfirmLogout isOpen={isOpen} onClose={() => setIsOpen(false)} />
    <Routes><Route path="/" element={<p>Home page</p>} /></Routes>
  </>;
}

function renderLogout() {
  return render(<MemoryRouter initialEntries={["/"]}><FeedbackProvider><Harness /></FeedbackProvider></MemoryRouter>);
}

afterEach(() => { cleanup(); localStorage.clear(); sessionStorage.clear(); vi.clearAllMocks(); });

describe("ConfirmLogout", () => {
  it("supports cancellation and performs the existing logout workflow after confirmation", async () => {
    getSessionTokenMock.mockReturnValue("access-token");
    localStorage.setItem("refresh", "refresh-token");
    apiRequestMock.mockResolvedValue(undefined);
    renderLogout();
    const user = userEvent.setup();

    await user.click(screen.getByRole("button", { name: "Open logout" }));
    screen.getByRole("alertdialog", { name: "Log out?" });
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(apiRequestMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Open logout" }));
    const dialog = screen.getByRole("alertdialog", { name: "Log out?" });
    await user.click(within(dialog).getByRole("button", { name: "Log out" }));
    expect(await screen.findByText("Home page")).toBeInTheDocument();
    expect(apiRequestMock).toHaveBeenCalledWith("/auth/logout/", expect.objectContaining({
      method: "POST",
      headers: { Authorization: "Bearer access-token" },
      body: JSON.stringify({ refresh: "refresh-token" }),
    }));
    expect(clearSessionMock).toHaveBeenCalledOnce();
  });
});
