import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import AddToCartButton from "./AddToCartButton";
import { FeedbackProvider } from "../feedback";

const { addToCartMock } = vi.hoisted(() => ({ addToCartMock: vi.fn() }));
vi.mock("../../context/CartContext", () => ({ useCart: () => ({ addToCart: addToCartMock }) }));

const product = { id: 7, name: "Travel bowl", price: 5000 } as never;

function renderButton() {
  return render(<FeedbackProvider><AddToCartButton product={product} /></FeedbackProvider>);
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("AddToCartButton feedback", () => {
  it("announces success only after the cart operation succeeds", async () => {
    let resolveAdd!: () => void;
    addToCartMock.mockReturnValue(new Promise<void>((resolve) => { resolveAdd = resolve; }));
    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Add Travel bowl to cart" }));

    expect(screen.queryByRole("status", { name: "Travel bowl added to cart" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Travel bowl to cart" })).toBeDisabled();

    resolveAdd();
    expect(await screen.findByRole("status", { name: "Travel bowl added to cart" })).toBeInTheDocument();
  });

  it("keeps operation failures inline without also showing a toast", async () => {
    addToCartMock.mockRejectedValueOnce(new Error("Cart unavailable."));
    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Add Travel bowl to cart" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Cart unavailable.");
    expect(screen.queryByRole("status", { name: "Travel bowl added to cart" })).not.toBeInTheDocument();
  });
});
