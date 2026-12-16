import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

function renderRoute(role?: "CUSTOMER" | "VENDOR", path = "/vendor/documents") {
  if (role) {
    const storage = role === "CUSTOMER" ? sessionStorage : localStorage;
    storage.setItem("token", `${role.toLowerCase()}-token`);
    storage.setItem("refresh", "refresh-token");
    storage.setItem("role", role);
  }
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/vendor/documents"
          element={
            <ProtectedRoute role="VENDOR">
              <p>Vendor documents</p>
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/dashboard"
          element={
            <ProtectedRoute role="CUSTOMER">
              <p>Customer dashboard</p>
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/private"
          element={
            <ProtectedRoute role="CUSTOMER">
              <p>Customer private page</p>
            </ProtectedRoute>
          }
        />
        <Route
          path="/customer/my-requests"
          element={
            <ProtectedRoute role="CUSTOMER">
              <p>Customer adoption requests</p>
            </ProtectedRoute>
          }
        />
        <Route path="/vendor/dashboard" element={<p>Vendor dashboard</p>} />
        <Route path="/customer-login" element={<p>Customer login</p>} />
        <Route path="/vendor/login" element={<p>Vendor login</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ProtectedRoute", () => {
  it("tells unauthenticated visitors to log in and offers the vendor login for vendor routes", () => {
    renderRoute();
    expect(
      screen.getByRole("heading", { name: /log in to your vendor account/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Vendor log in" })).toHaveAttribute(
      "href",
      "/vendor/login",
    );
    expect(screen.queryByText("Vendor documents")).not.toBeInTheDocument();
  });

  it("tells unauthenticated visitors to log in and offers the customer login for customer routes", () => {
    renderRoute(undefined, "/customer/dashboard");
    expect(
      screen.getByRole("heading", { name: "Log in to continue" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/customer-login",
    );
    expect(
      screen.getByRole("link", { name: "Create an account" }),
    ).toHaveAttribute("href", "/registration");
    expect(screen.queryByText("Customer dashboard")).not.toBeInTheDocument();
  });

  it("asks unauthenticated visitors to log in before customer adoption requests", () => {
    renderRoute(undefined, "/customer/my-requests");
    expect(
      screen.getByRole("heading", { name: "Log in to continue" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Customer adoption requests"),
    ).not.toBeInTheDocument();
  });

  it("shows access denied when a customer tries to access a vendor route", () => {
    renderRoute("CUSTOMER");
    expect(
      screen.getByRole("heading", { name: /you can’t access this page/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Customer dashboard")).not.toBeInTheDocument();
  });

  it("allows a vendor to access vendor routes", () => {
    renderRoute("VENDOR");
    expect(screen.getByText("Vendor documents")).toBeInTheDocument();
  });

  it("shows access denied when a vendor tries to access a customer route", () => {
    renderRoute("VENDOR", "/customer/private");
    expect(
      screen.getByRole("heading", { name: /you can’t access this page/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Vendor dashboard")).not.toBeInTheDocument();
  });

  it("denies vendors access to customer adoption requests", () => {
    renderRoute("VENDOR", "/customer/my-requests");
    expect(
      screen.getByRole("heading", { name: /you can’t access this page/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Customer adoption requests"),
    ).not.toBeInTheDocument();
  });

  it("preserves the checkout destination when an anonymous visitor chooses to log in", () => {
    function DestinationProbe() {
      const location = useLocation();
      return (
        <output data-testid="protected-destination">
          {JSON.stringify(location.state)}
        </output>
      );
    }

    render(
      <MemoryRouter initialEntries={["/customer/checkout"]}>
        <Routes>
          <Route
            path="/customer/checkout"
            element={
              <ProtectedRoute role="CUSTOMER">
                <p>Checkout</p>
              </ProtectedRoute>
            }
          />
          <Route path="/customer-login" element={<DestinationProbe />} />
        </Routes>
      </MemoryRouter>,
    );

    // Nothing redirects until the visitor agrees.
    expect(
      screen.queryByTestId("protected-destination"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("link", { name: "Log in" }));

    expect(screen.getByTestId("protected-destination")).toHaveTextContent(
      '"pathname":"/customer/checkout"',
    );
  });
});

