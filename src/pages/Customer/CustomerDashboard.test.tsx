import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import CustomerDashboard from "./CustomerDashboard";
import { apiRequest } from "../../services/api";

vi.mock("../../services/api", () => ({
  default: "",
  apiRequest: vi.fn(),
}));

vi.mock("../../components/navigation/CustomerDashboardNav/CustomerDashboardNav", () => ({
  default: () => <nav aria-label="Customer dashboard navigation" />,
}));

vi.mock("../../components/home/Categories", () => ({
  default: () => null,
}));

type Pet = {
  pet_id: number;
  name: string;
  species: string;
  breed: string;
  age: number;
  gender: "MALE" | "FEMALE";
  listing_type: "ADOPTION" | "SALE";
  price: number | null;
  images: [];
};

function pet(
  pet_id: number,
  name: string,
  listing_type: Pet["listing_type"],
): Pet {
  return {
    pet_id,
    name,
    species: "Dog",
    breed: "Mixed",
    age: 8,
    gender: listing_type === "SALE" ? "FEMALE" : "MALE",
    listing_type,
    price: listing_type === "SALE" ? 350000 : null,
    images: [],
  };
}

function CurrentPath() {
  return <div data-testid="current-path">{useLocation().pathname}</div>;
}

function renderDashboard() {
  return render(
    <MemoryRouter initialEntries={["/customer/dashboard"]}>
      <Routes>
        <Route
          path="/customer/dashboard"
          element={<CustomerDashboard />}
        />
        <Route
          path="/services"
          element={<h1>Customer services marketplace</h1>}
        />
        <Route
          path="/vendors"
          element={<h1>Vendor services management</h1>}
        />
      </Routes>
      <CurrentPath />
    </MemoryRouter>,
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise;
  });

  return { promise, resolve };
}

describe("Customer dashboard filters and Explore links", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
    sessionStorage.clear();
    vi.mocked(apiRequest).mockReset();
  });

  it("automatically applies combined filters without an Apply button", async () => {
    localStorage.setItem("token", "customer-token");
    localStorage.setItem("role", "CUSTOMER");
    const adoptionPet = pet(1, "Milo", "ADOPTION");
    const salePet = pet(2, "Luna", "SALE");
    vi.mocked(apiRequest)
      .mockResolvedValueOnce([adoptionPet])
      .mockResolvedValueOnce([salePet]);

    renderDashboard();
    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(1));
    expect(apiRequest).toHaveBeenCalledWith("/pets/public/");
    expect(await screen.findByRole("heading", { name: "Milo" }))
      .toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Apply filters" }),
    ).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Purpose"), {
      target: { value: "SALE" },
    });
    fireEvent.change(screen.getByLabelText("Gender"), {
      target: { value: "FEMALE" },
    });
    fireEvent.change(screen.getByLabelText("Breed"), {
      target: { value: "Lab" },
    });
    fireEvent.change(screen.getByLabelText("Breed"), {
      target: { value: "Labrador" },
    });

    expect(screen.getByRole("status")).toHaveTextContent(
      "Finding pets for you...",
    );
    expect(screen.queryByRole("heading", { name: "Milo" }))
      .not.toBeInTheDocument();

    await waitFor(
      () =>
        expect(apiRequest).toHaveBeenLastCalledWith(
          "/pets/public/?listing_type=SALE&gender=FEMALE&breed=Labrador",
        ),
      { timeout: 2000 },
    );
    expect(apiRequest).toHaveBeenCalledTimes(2);
    expect(await screen.findByRole("heading", { name: "Luna" }))
      .toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Milo" }))
      .not.toBeInTheDocument();
  });

  it("does not let a cancelled older request replace filtered results", async () => {
    localStorage.setItem("token", "customer-token");
    localStorage.setItem("role", "CUSTOMER");
    const initialRequest = deferred<Pet[]>();
    const filteredRequest = deferred<Pet[]>();
    vi.mocked(apiRequest)
      .mockReturnValueOnce(initialRequest.promise)
      .mockReturnValueOnce(filteredRequest.promise);

    renderDashboard();
    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByLabelText("Purpose"), {
      target: { value: "SALE" },
    });
    await waitFor(
      () => expect(apiRequest).toHaveBeenCalledTimes(2),
      { timeout: 2000 },
    );

    filteredRequest.resolve([pet(2, "Luna", "SALE")]);
    expect(await screen.findByRole("heading", { name: "Luna" }))
      .toBeInTheDocument();
    initialRequest.resolve([pet(1, "Milo", "ADOPTION")]);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Luna" }))
        .toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "Milo" }))
        .not.toBeInTheDocument();
    });
  });

  it("routes the Pet services promotional card to the customer marketplace", async () => {
    localStorage.setItem("token", "customer-token");
    localStorage.setItem("role", "CUSTOMER");
    vi.mocked(apiRequest).mockResolvedValue([]);

    renderDashboard();
    await waitFor(() => expect(apiRequest).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("heading", {
      name: "Your next discovery is on its way",
    })).toBeInTheDocument();
    const servicesCard = screen.getByRole("link", {
      name: /Pet services/,
    });
    expect(servicesCard).toHaveAttribute("href", "/services");

    fireEvent.click(servicesCard);

    expect(await screen.findByRole("heading", {
      name: "Customer services marketplace",
    })).toBeInTheDocument();
    expect(screen.getByTestId("current-path")).toHaveTextContent("/services");
    expect(screen.queryByRole("heading", {
      name: "Vendor services management",
    })).not.toBeInTheDocument();
  });
});
