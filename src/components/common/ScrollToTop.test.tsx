import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ScrollToTop from "./ScrollToTop";

function Go({ to }: { to: string }) {
  const navigate = useNavigate();
  return <button onClick={() => navigate(to)}>go</button>;
}

describe("ScrollToTop", () => {
  const scrollTo = vi.fn();
  beforeEach(() => {
    scrollTo.mockClear();
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
  });

  it("scrolls to the top when the page changes but not when only the query changes", () => {
    render(
      <MemoryRouter initialEntries={["/merchandise"]}>
        <ScrollToTop />
        <Go to="/services" />
      </MemoryRouter>,
    );
    expect(scrollTo).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText("go"));
    expect(scrollTo).toHaveBeenCalledTimes(2);
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
  });

  it("ignores query-string changes", () => {
    render(
      <MemoryRouter initialEntries={["/merchandise"]}>
        <ScrollToTop />
        <Go to="/merchandise?page=2" />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText("go"));
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });
});
