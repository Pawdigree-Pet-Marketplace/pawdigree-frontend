import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ServicesPage from "./ServicesPage";
import { fetchServices, getCategories } from "../../services/publicServicesApi";

vi.mock("../../services/publicServicesApi", () => ({ fetchServices: vi.fn(), getCategories: vi.fn() }));

const service = {
  service_id: 18, name: "Gentle grooming", service_type: "Grooming", description: "Wash and brush.",
  price: "50000", duration: 60, availability_status: "unavailable", category_name: "Grooming",
  business_name: "Paws Clinic", city_district: "Kampala", image: "https://img.test/groom.jpg",
  average_rating: 4.5, review_count: 2,
};
const page = (count: number, results = [service]) => ({ count, next: null, previous: null, results });

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });

  return { promise, resolve, reject };
}

afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks(); });

function renderServicesPage() {
  return render(
    <MemoryRouter>
      <ServicesPage />
    </MemoryRouter>,
  );
}

function expectLoadingSkeletons() {
  const status = screen.getByRole("status");

  expect(screen.getAllByRole("status")).toHaveLength(1);
  expect(status).toHaveTextContent("Finding services...");
  expect(document.querySelectorAll(".services-skeleton-card")).toHaveLength(12);
  expect(screen.queryByRole("heading", { name: service.name })).not.toBeInTheDocument();
  expect(screen.queryByText(/^Showing /)).not.toBeInTheDocument();
}

function expectSkeletonCardsVisible() {
  expect(document.querySelectorAll(".services-skeleton-card")).toHaveLength(12);
}

describe("ServicesPage", () => {
  it("shows twelve skeletons on initial load and replaces them with results", async () => {
    const request = deferred<ReturnType<typeof page>>();
    vi.mocked(fetchServices).mockReturnValueOnce(request.promise);
    vi.mocked(getCategories).mockResolvedValue([]);
    renderServicesPage();

    expectLoadingSkeletons();

    await act(async () => {
      request.resolve(page(1));
      await request.promise;
    });

    expect(await screen.findByRole("heading", { name: service.name })).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows service details, image and the actual unavailable state", async () => {
    vi.mocked(fetchServices).mockResolvedValue(page(1));
    vi.mocked(getCategories).mockResolvedValue([]);
    renderServicesPage();

    expect(await screen.findByRole("heading", { name: "Gentle grooming" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Gentle grooming" })).toHaveAttribute("src", service.image);
    expect(screen.getByText("Paws Clinic")).toBeInTheDocument();
    expect(screen.getByText("UGX 50,000")).toBeInTheDocument();
    expect(screen.getByText("unavailable")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View" })).toHaveAttribute("href", "/services/18");
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /comparison/i }),
    ).not.toBeInTheDocument();
    expect(localStorage.getItem("pawdigree:comparison")).toBeNull();
  });

  it("keeps search and filters in the banner above full-width results", async () => {
    vi.mocked(fetchServices).mockResolvedValue(page(1));
    vi.mocked(getCategories).mockResolvedValue([]);

    const { container } = renderServicesPage();
    const banner = container.querySelector(".services-hero");
    const resultsSection = container.querySelector(".services-content");

    expect(await screen.findByRole("heading", { name: "Explore Pet Services" })).toBeInTheDocument();
    expect(banner?.querySelector('[role="search"]')).toBeInTheDocument();
    expect(banner?.querySelector(".services-filter-controls")).toBeInTheDocument();
    expect(banner?.querySelectorAll(".services-filter-field")).toHaveLength(4);
    expect(banner?.nextElementSibling).toBe(resultsSection);
    expect(resultsSection?.querySelector(".services-filter-panel")).not.toBeInTheDocument();
    expect(resultsSection?.querySelector(".services-results")).toBeInTheDocument();
  });

  it("preserves category, location and price filters in service requests", async () => {
    vi.mocked(fetchServices).mockResolvedValue(page(1));
    vi.mocked(getCategories).mockResolvedValue([
      { id: 3, name: "Grooming", slug: "grooming", is_active: true },
    ]);
    renderServicesPage();

    await screen.findByRole("heading", { name: "Gentle grooming" });

    fireEvent.change(screen.getByLabelText("Category"), {
      target: { value: "3" },
    });
    await waitFor(() =>
      expect(fetchServices).toHaveBeenLastCalledWith(
        expect.objectContaining({ category: "3" }),
      ),
    );

    fireEvent.change(screen.getByLabelText("City or district"), {
      target: { value: "Kampala" },
    });
    fireEvent.change(screen.getByLabelText("Minimum price"), {
      target: { value: "10000" },
    });
    fireEvent.change(screen.getByLabelText("Maximum price"), {
      target: { value: "80000" },
    });

    await waitFor(() =>
      expect(fetchServices).toHaveBeenLastCalledWith(
        expect.objectContaining({
          category: "3",
          cityDistrict: "Kampala",
          minPrice: "10000",
          maxPrice: "80000",
        }),
      ),
    );
  });

  it("shows an empty state when there are no approved services", async () => {
    vi.mocked(fetchServices).mockResolvedValue(page(0, []));
    vi.mocked(getCategories).mockResolvedValue([]);
    renderServicesPage();
    expect(await screen.findByText("No services available yet")).toBeInTheDocument();
  });

  it("keeps varied service cards aligned with the merchandise card structure", async () => {
    const longService = {
      ...service,
      service_id: 19,
      name: "Gentle grooming and full coat care for long-haired pets",
      description:
        "A detailed grooming service with brushing, bathing, trimming, nail care and advice for maintaining a healthy coat.",
      business_name: "The Very Friendly Pet Care Business Name",
      city_district: "Kampala Central",
      image: "https://img.test/long-groom.jpg",
    };
    vi.mocked(fetchServices).mockResolvedValue(
      page(2, [service, longService]),
    );
    vi.mocked(getCategories).mockResolvedValue([]);

    const { container } = renderServicesPage();
    await screen.findByRole("heading", {
      name: longService.name,
    });

    const cards = Array.from(
      container.querySelectorAll<HTMLElement>(".services-card"),
    );
    expect(cards).toHaveLength(2);

    for (const card of cards) {
      expect(card.querySelector(".services-card-image img")).toBeInTheDocument();
      expect(card.querySelector(".services-card-category")).toBeInTheDocument();
      expect(card.querySelector(".services-card-content h3")).toBeInTheDocument();
      expect(card.querySelector(".services-card-description")).toBeInTheDocument();
      expect(card.querySelector(".services-card-business-name")).toBeInTheDocument();
      expect(card.querySelector(".services-card-meta")).toBeInTheDocument();
      expect(card.querySelector(".services-card-rating")).toBeInTheDocument();
      expect(card.querySelector(".services-card-footer strong")).toBeInTheDocument();
    }

    expect(cards[0]).toHaveTextContent("UGX 50,000");
    expect(cards[0]).toHaveTextContent("Paws Clinic");
    expect(cards[0]).toHaveTextContent("1 hour");
    expect(cards[0]).toHaveTextContent("(2 reviews)");
    expect(cards[1]).toHaveTextContent(longService.business_name);
    expect(cards[1].querySelector(".services-card-details"))
      .toHaveAttribute("href", "/services/19");
  });

  it("shows a retryable error state", async () => {
    const retryRequest = deferred<ReturnType<typeof page>>();
    vi.mocked(fetchServices)
      .mockRejectedValueOnce(new Error("Offline"))
      .mockReturnValueOnce(retryRequest.promise);
    vi.mocked(getCategories).mockResolvedValue([]);
    renderServicesPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn't load pet services");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => expect(fetchServices).toHaveBeenCalledTimes(2));
    expectLoadingSkeletons();
    expect(screen.getByRole("searchbox", { name: "Search pet services" })).toBeInTheDocument();
    expect(screen.getByLabelText("City or district")).toBeInTheDocument();

    await act(async () => {
      retryRequest.resolve(page(1));
      await retryRequest.promise;
    });

    expect(await screen.findByRole("heading", { name: "Gentle grooming" })).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows skeletons during a pending search refresh without removing controls", async () => {
    const request = deferred<ReturnType<typeof page>>();
    vi.mocked(fetchServices).mockResolvedValueOnce(page(1)).mockReturnValueOnce(request.promise);
    vi.mocked(getCategories).mockResolvedValue([]);
    renderServicesPage();
    await screen.findByRole("heading", { name: service.name });

    fireEvent.change(screen.getByRole("searchbox", { name: "Search pet services" }), {
      target: { value: "cat grooming" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search services" }));

    await waitFor(() => expect(fetchServices).toHaveBeenCalledTimes(2));
    expectLoadingSkeletons();
    expect(screen.getByRole("searchbox", { name: "Search pet services" })).toHaveValue("cat grooming");
    expect(screen.getByLabelText("City or district")).toBeInTheDocument();
    expect(fetchServices).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: "cat grooming" }),
    );

    await act(async () => {
      request.resolve(page(1, [{ ...service, name: "Cat grooming" }]));
      await request.promise;
    });

    expect(await screen.findByRole("heading", { name: "Cat grooming" })).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows skeletons during a pending filter refresh without showing stale results or counts", async () => {
    const request = deferred<ReturnType<typeof page>>();
    vi.mocked(fetchServices).mockResolvedValueOnce(page(1)).mockReturnValueOnce(request.promise);
    vi.mocked(getCategories).mockResolvedValue([]);
    renderServicesPage();
    await screen.findByRole("heading", { name: service.name });

    fireEvent.change(screen.getByLabelText("City or district"), {
      target: { value: "Entebbe" },
    });

    await waitFor(() => expect(fetchServices).toHaveBeenCalledTimes(2));
    expectLoadingSkeletons();
    expect(screen.getByLabelText("City or district")).toHaveValue("Entebbe");
    expect(screen.getByRole("searchbox", { name: "Search pet services" })).toBeInTheDocument();
    expect(fetchServices).toHaveBeenLastCalledWith(
      expect.objectContaining({ cityDistrict: "Entebbe" }),
    );

    await act(async () => {
      request.resolve(page(1, [{ ...service, name: "Entebbe grooming" }]));
      await request.promise;
    });

    expect(await screen.findByRole("heading", { name: "Entebbe grooming" })).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("settles a failed filter refresh into the error state instead of leaving skeletons", async () => {
    const request = deferred<ReturnType<typeof page>>();
    vi.mocked(fetchServices).mockResolvedValueOnce(page(1)).mockReturnValueOnce(request.promise);
    vi.mocked(getCategories).mockResolvedValue([]);
    renderServicesPage();
    await screen.findByRole("heading", { name: service.name });

    fireEvent.change(screen.getByLabelText("City or district"), {
      target: { value: "Entebbe" },
    });

    await waitFor(() => expect(fetchServices).toHaveBeenCalledTimes(2));
    expectLoadingSkeletons();

    await act(async () => {
      request.reject(new Error("Offline"));
      await request.promise.catch(() => undefined);
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("couldn't load pet services");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: service.name })).not.toBeInTheDocument();
    expect(screen.getByText("Showing 0–0 of 0 services")).toBeInTheDocument();
    expect(screen.queryByText("Showing 1–1 of 1 services")).not.toBeInTheDocument();
  });

  it("uses a fresh request when returning to a settled query and ignores the cancelled request", async () => {
    const requestB = deferred<ReturnType<typeof page>>();
    const requestAAgain = deferred<ReturnType<typeof page>>();
    const originalA = { ...service, name: "Original A result" };
    const refreshedA = { ...service, name: "Refreshed A result" };
    const obsoleteB = { ...service, name: "Obsolete B result" };
    vi.mocked(fetchServices)
      .mockResolvedValueOnce(page(4, [originalA]))
      .mockReturnValueOnce(requestB.promise)
      .mockReturnValueOnce(requestAAgain.promise);
    vi.mocked(getCategories).mockResolvedValue([]);
    renderServicesPage();

    expect(await screen.findByRole("heading", { name: originalA.name })).toBeInTheDocument();
    expect(screen.getByText("Showing 1–1 of 4 services")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("City or district"), {
      target: { value: "Entebbe" },
    });
    await waitFor(() => expect(fetchServices).toHaveBeenCalledTimes(2));
    expectSkeletonCardsVisible();
    expect(screen.queryByRole("heading", { name: originalA.name })).not.toBeInTheDocument();
    expect(screen.queryByText(/^Showing /)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("City or district"), {
      target: { value: "" },
    });
    await waitFor(() => expect(fetchServices).toHaveBeenCalledTimes(3));
    expectLoadingSkeletons();
    expect(screen.queryByRole("heading", { name: originalA.name })).not.toBeInTheDocument();

    await act(async () => {
      requestAAgain.resolve(page(5, [refreshedA]));
      await requestAAgain.promise;
    });

    expect(await screen.findByRole("heading", { name: refreshedA.name })).toBeInTheDocument();
    expect(screen.getByText("Showing 1–1 of 5 services")).toBeInTheDocument();

    await act(async () => {
      requestB.resolve(page(1, [obsoleteB]));
      await requestB.promise;
    });

    expect(screen.getByRole("heading", { name: refreshedA.name })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: obsoleteB.name })).not.toBeInTheDocument();
    expect(screen.getByText("Showing 1–1 of 5 services")).toBeInTheDocument();
  });

  it("loads the next page when pagination is used", async () => {
    const request = deferred<ReturnType<typeof page>>();
    vi.mocked(fetchServices).mockResolvedValueOnce(page(25)).mockReturnValueOnce(request.promise);
    vi.mocked(getCategories).mockResolvedValue([]);
    renderServicesPage();
    await screen.findByRole("heading", { name: "Gentle grooming" });
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() => expect(fetchServices).toHaveBeenCalledTimes(2));
    expectLoadingSkeletons();
    expect(screen.getByRole("searchbox", { name: "Search pet services" })).toBeInTheDocument();
    expect(fetchServices).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }));

    await act(async () => {
      request.resolve(page(25, [{ ...service, name: "Second page service" }]));
      await request.promise;
    });

    expect(await screen.findByRole("heading", { name: "Second page service" })).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
