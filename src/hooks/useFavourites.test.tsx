import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveAuthSession } from "../services/auth/authStorage";
import { addFavourite, addProductFavourite, fetchFavouriteIds, removeFavourite, removeProductFavourite } from "../services/favouritesApi";
import { useFavourites } from "./useFavourites";

vi.mock("../services/favouritesApi", () => ({
  addFavourite: vi.fn(),
  addProductFavourite: vi.fn(),
  fetchFavouriteIds: vi.fn(),
  removeFavourite: vi.fn(),
  removeProductFavourite: vi.fn(),
}));

function Probe() {
  const { ids, productIds, toggle, toggleProduct } = useFavourites();
  return <>
    <output data-testid="pets">{ids.join(",")}</output>
    <output data-testid="products">{productIds.join(",")}</output>
    <button onClick={() => void toggle(1)}>pet</button>
    <button onClick={() => void toggleProduct(2)}>product</button>
  </>;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.mocked(fetchFavouriteIds).mockImplementation(async (kind) => kind === "products" ? [7] : [9]);
  vi.mocked(addFavourite).mockResolvedValue(undefined);
  vi.mocked(addProductFavourite).mockResolvedValue(undefined);
});

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("shared favourites", () => {
  it("persists anonymous pet and merchandise favourites locally", async () => {
    render(<Probe />);
    fireEvent.click(screen.getByRole("button", { name: "pet" }));
    fireEvent.click(screen.getByRole("button", { name: "product" }));
    await waitFor(() => expect(localStorage.getItem("pawdigree:favourites")).toBe("[1]"));
    expect(localStorage.getItem("pawdigree:merchandise-favourites")).toBe("[2]");
    expect(screen.getByTestId("pets")).toHaveTextContent("1");
    expect(screen.getByTestId("products")).toHaveTextContent("2");
  });

  it("migrates each guest category once, preserves account items, and clears only after success", async () => {
    localStorage.setItem("pawdigree:favourites", "[1,1]");
    localStorage.setItem("pawdigree:merchandise-favourites", "[2]");
    vi.mocked(fetchFavouriteIds).mockImplementation(async (kind) => kind === "products" ? [7, 2] : [9, 1]);
    render(<Probe />);

    act(() => saveAuthSession({ access: "migration-token", refresh: "refresh", role: "CUSTOMER" }));

    await waitFor(() => expect(localStorage.getItem("pawdigree:favourites")).toBeNull());
    expect(localStorage.getItem("pawdigree:merchandise-favourites")).toBeNull();
    expect(addFavourite).toHaveBeenCalledTimes(1);
    expect(addFavourite).toHaveBeenCalledWith(1);
    expect(addProductFavourite).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("pets")).toHaveTextContent("9,1");
    expect(screen.getByTestId("products")).toHaveTextContent("7,2");

    act(() => window.dispatchEvent(new Event("auth-session-change")));
    await waitFor(() => expect(fetchFavouriteIds).toHaveBeenCalled());
    expect(addFavourite).toHaveBeenCalledTimes(1);
    expect(addProductFavourite).toHaveBeenCalledTimes(1);
  });

  it("retains local items when guest synchronization fails", async () => {
    localStorage.setItem("pawdigree:favourites", "[1]");
    vi.mocked(addFavourite).mockRejectedValueOnce(new Error("offline"));
    render(<Probe />);

    act(() => saveAuthSession({ access: "failed-migration-token", refresh: "refresh", role: "CUSTOMER" }));

    await waitFor(() => expect(screen.getByTestId("pets")).toHaveTextContent("1"));
    expect(localStorage.getItem("pawdigree:favourites")).toBe("[1]");
  });

  it("uses the customer endpoints for adding and removing both item types", async () => {
    vi.mocked(fetchFavouriteIds).mockResolvedValue([]);
    render(<Probe />);
    act(() => saveAuthSession({ access: "toggle-token", refresh: "refresh", role: "CUSTOMER" }));
    await waitFor(() => expect(fetchFavouriteIds).toHaveBeenCalled());

    fireEvent.click(screen.getByRole("button", { name: "pet" }));
    fireEvent.click(screen.getByRole("button", { name: "product" }));
    await waitFor(() => expect(addFavourite).toHaveBeenCalledWith(1));
    expect(addProductFavourite).toHaveBeenCalledWith(2);
    await waitFor(() => expect(screen.getByTestId("pets")).toHaveTextContent("1"));
    await waitFor(() => expect(screen.getByTestId("products")).toHaveTextContent("2"));
    fireEvent.click(screen.getByRole("button", { name: "pet" }));
    fireEvent.click(screen.getByRole("button", { name: "product" }));
    await waitFor(() => expect(removeFavourite).toHaveBeenCalledWith(1));
    expect(removeProductFavourite).toHaveBeenCalledWith(2);
    expect(localStorage.getItem("pawdigree:favourites")).toBeNull();
  });
});
