import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_FILTERS, type PetFilters as Filters, type Suggestion, type SuggestionKind } from "../../data/pets";
import { fetchPetLocations } from "../../services/petsApi";
import PetFilters from "./PetFilters";

vi.mock("../../services/petsApi", () => ({ fetchPetLocations: vi.fn() }));

function Harness({ loadSuggestions = async () => [] as Suggestion[] }: {
  loadSuggestions?: (query: string, kinds: SuggestionKind[]) => Promise<Suggestion[]>;
}) {
  const [draft, setDraft] = useState<Filters>({ ...EMPTY_FILTERS, locations: [] });
  const [applied, setApplied] = useState<string[]>([]);

  return <>
    <PetFilters
      draft={draft}
      setDraft={setDraft}
      sort="newest"
      onSort={() => undefined}
      onApply={() => setApplied(draft.locations)}
      onClear={() => setDraft({ ...EMPTY_FILTERS, locations: [] })}
      onClose={() => undefined}
      error=""
      open
      canClear={draft.locations.length > 0}
      onLoadSuggestions={loadSuggestions}
    />
    <output aria-label="Applied locations">{applied.join(",")}</output>
  </>;
}

describe("PetFilters public locations", () => {
  beforeEach(() => {
    vi.mocked(fetchPetLocations).mockReset().mockResolvedValue(["Entebbe", "Jinja", "Kampala"]);
  });

  it("loads dynamic available towns once and renders selectable location options", async () => {
    render(<Harness />);

    const locations = screen.getByRole("group", { name: "Available pet locations" });
    expect(await within(locations).findByRole("button", { name: "Kampala" })).toBeInTheDocument();
    expect(within(locations).getByRole("button", { name: "Entebbe" })).toBeInTheDocument();
    expect(fetchPetLocations).toHaveBeenCalledOnce();
  });

  it("shows a loading state while towns are being fetched", async () => {
    let resolveLocations!: (towns: string[]) => void;
    vi.mocked(fetchPetLocations).mockReturnValueOnce(new Promise((resolve) => { resolveLocations = resolve; }));
    render(<Harness />);

    expect(screen.getByText("Loading available towns…")).toHaveAttribute("role", "status");
    resolveLocations(["Jinja"]);
    expect(await screen.findByRole("button", { name: "Jinja" })).toBeInTheDocument();
  });

  it("shows an empty state when there are no public pet locations", async () => {
    vi.mocked(fetchPetLocations).mockResolvedValueOnce([]);
    render(<Harness />);

    expect(await screen.findByText("No towns with public pets are available yet.")).toBeInTheDocument();
  });

  it("shows an error and retries a failed location request", async () => {
    const user = userEvent.setup();
    vi.mocked(fetchPetLocations)
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(["Mbarara"]);
    render(<Harness />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Available towns could not load");
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("button", { name: "Mbarara" })).toBeInTheDocument();
    expect(fetchPetLocations).toHaveBeenCalledTimes(2);
  });

  it("selects multiple towns, removes a selection, and applies the remaining location", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const locations = screen.getByRole("group", { name: "Available pet locations" });
    await within(locations).findByRole("button", { name: "Kampala" });

    await user.click(within(locations).getByRole("button", { name: "Kampala" }));
    await user.click(within(locations).getByRole("button", { name: "Entebbe" }));
    expect(within(locations).getByRole("button", { name: "Kampala" })).toHaveAttribute("aria-pressed", "true");
    expect(within(locations).getByRole("button", { name: "Entebbe" })).toHaveAttribute("aria-pressed", "true");

    const selected = screen.getByRole("list", { name: "Selected locations" });
    await user.click(within(selected).getByRole("button", { name: /Remove Kampala/i }));
    await user.click(screen.getByRole("button", { name: "Apply filters" }));
    expect(screen.getByLabelText("Applied locations")).toHaveTextContent("Entebbe");
  });

  it("uses backend suggestions in the location typeahead", async () => {
    const user = userEvent.setup();
    const loadSuggestions = vi.fn(async () => [{ kind: "location", label: "Mbarara" } as Suggestion]);
    render(<Harness loadSuggestions={loadSuggestions} />);
    const input = screen.getByRole("combobox", { name: "Location" });
    await user.type(input, "Mba");

    await user.click(await screen.findByRole("option", { name: /Mbarara/ }));
    expect(screen.getByRole("list", { name: "Selected locations" })).toHaveTextContent("Mbarara");
    expect(loadSuggestions).toHaveBeenCalledWith("Mba", ["location"]);
  });
});
