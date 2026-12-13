import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import CustomerLoginForm from "./CustomerLoginForm";

const { apiRequestMock } = vi.hoisted(() => ({ apiRequestMock: vi.fn() }));

vi.mock("../../services/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../services/api")>()),
  apiRequest: apiRequestMock,
}));

vi.mock("@react-oauth/google", () => ({
  GoogleLogin: () => null,
}));

afterEach(() => {
  apiRequestMock.mockReset();
  localStorage.clear();
  sessionStorage.clear();
});

describe("customer login error display", () => {
  it("shows an error after an incorrect password", async () => {
    apiRequestMock.mockRejectedValue(
      new Error("non_field_errors: Invalid email or password."),
    );

    render(
      <MemoryRouter>
        <CustomerLoginForm />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "person@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: "wrong-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^login$/i }));

    await waitFor(() =>
      expect(
        screen.getByText("Incorrect email or password. Please try again."),
      ).toBeInTheDocument(),
    );
  });

  it("shows an error on HTTP 401", async () => {
    apiRequestMock.mockRejectedValue(new Error("Request failed with status 401."));

    render(
      <MemoryRouter>
        <CustomerLoginForm />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: "person@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: "wrong-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^login$/i }));

    await waitFor(() =>
      expect(
        screen.getByText("Incorrect email or password. Please try again."),
      ).toBeInTheDocument(),
    );
  });
});
