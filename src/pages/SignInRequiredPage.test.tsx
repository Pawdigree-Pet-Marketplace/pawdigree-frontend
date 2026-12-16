import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import SignInRequiredPage from "./SignInRequiredPage";

const from = {
  pathname: "/customer/cart",
  search: "",
  hash: "",
  state: null,
  key: "k",
};

describe("SignInRequiredPage", () => {
  it("offers customer login and sign up", () => {
    render(
      <MemoryRouter>
        <SignInRequiredPage role="CUSTOMER" from={from} />
      </MemoryRouter>,
    );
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
  });

  it("offers vendor login and registration", () => {
    render(
      <MemoryRouter>
        <SignInRequiredPage role="VENDOR" from={from} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: "Vendor log in" })).toHaveAttribute(
      "href",
      "/vendor/login",
    );
    expect(
      screen.getByRole("link", { name: "Register as a vendor" }),
    ).toHaveAttribute("href", "/vendor-registration");
  });
});
