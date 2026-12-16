import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { fetchServiceById } from "../../services/publicServicesApi";
import {
  fetchServiceAvailableTimes,
  createServiceBooking,
} from "../../services/bookings/bookingApi";
import {
  createBulkBooking,
  fetchAvailabilityRange,
  fetchWeeklyHours,
} from "../../services/bookings/bookingBulkApi";
import {
  ApiError,
  SlotsUnavailableError,
} from "../../services/bookings/bookingErrors";
import { getSessionRole } from "../../services/auth/authStorage";
import { ComparisonProvider } from "../../context/ComparisonContext";
import ComparisonTray from "../../components/comparison/ComparisonTray";
import { FeedbackProvider } from "../../components/feedback";

import ServiceDetailsPage from "./ServiceDetailsPage";

// Mock the service details API.
vi.mock("../../services/publicServicesApi", () => ({
  fetchServiceById: vi.fn(),
}));

// Mock the booking API.
vi.mock("../../services/bookings/bookingApi", () => ({
  fetchServiceAvailableTimes: vi.fn(),
  createServiceBooking: vi.fn(),
}));

// Mock the multi-slot booking API. The real error classes are kept (they live
// in bookingErrors, which is not mocked).
vi.mock("../../services/bookings/bookingBulkApi", () => ({
  fetchAvailabilityRange: vi.fn(),
  fetchWeeklyHours: vi.fn(),
  createBulkBooking: vi.fn(),
}));

// Mock the review API so the reviews section makes no real requests.
vi.mock("../../services/reviews/reviewApi", () => ({
  fetchItemReviews: vi.fn().mockResolvedValue({
    count: 0,
    next: null,
    previous: null,
    results: [],
    summary: {
      average_rating: null,
      review_count: 0,
    },
  }),

  checkReviewEligibility: vi.fn().mockResolvedValue({
    can_review: false,
    reason: "You can review a service after your booking is completed.",
  }),

  submitReview: vi.fn(),
}));

// Mock the authentication role.
vi.mock("../../services/auth/authStorage", () => ({
  getSessionRole: vi.fn(),
}));

const service = {
  service_id: 12,
  name: "Pet Grooming",
  service_type: "Grooming",
  description: "Professional grooming for your pet.",
  price: "50000.00",
  duration: 60,
  availability_status: "available",
  category_name: "Grooming",
  business_name: "Happy Paws Clinic",
  city_district: "Kampala",
  image: "https://example.test/grooming.jpg",
  average_rating: 4.8,
  review_count: 20,
};

// "Today" in these tests is Tuesday 24 Nov 2026, Kampala time.
// Open Monday to Saturday, 9:00 AM to 12:00 PM (three one-hour slots).
// Sundays (29 Nov) are closed. Monday 30 Nov is fully held by pending requests.
function slotsFor(date: string): string[] {
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  if (weekday === 0 || date === "2026-11-30") return [];

  return ["09:00", "10:00", "11:00"].map((time) => `${date}T${time}:00+03:00`);
}

function pendingFor(date: string): string[] {
  return date === "2026-11-30"
    ? ["09:00", "10:00", "11:00"].map((time) => `${date}T${time}:00+03:00`)
    : [];
}

function bookingResponse(id: number, startAt: string) {
  return {
    booking_id: id,
    service: 12,
    service_name: "Pet Grooming",
    start_at: startAt,
    end_at: startAt,
    status: "pending" as const,
    status_display: "Pending",
    notes: "",
    decision_reason: "",
    created_at: "2026-11-24T10:00:00+03:00",
  };
}

const iso = (date: string, time: string) => `${date}T${time}:00+03:00`;
/*const ms = (value: string) => String(Date.parse(value));*/

// Displays the navigation state after a guest is redirected to login.
function LoginLocationProbe() {
  const location = useLocation();

  return (
    <div data-testid="login-location">{JSON.stringify(location.state)}</div>
  );
}

// Render the service details page inside a test router.
function renderPage(initialEntry = "/services/12") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <FeedbackProvider>
        <ComparisonProvider>
          <Routes>
            <Route
              path="/services/:serviceId"
              element={<ServiceDetailsPage />}
            />

            <Route path="/customer-login" element={<LoginLocationProbe />} />
          </Routes>
          <ComparisonTray />
        </ComparisonProvider>
      </FeedbackProvider>
    </MemoryRouter>,
  );
}

// Open the popup for a calendar date once its availability has loaded.
async function openDate(name: RegExp) {
  // Only the calendar's own buttons: the "Your times" list has Edit and
  // Remove buttons that mention the same date.
  let day: HTMLElement | undefined;

  await waitFor(() => {
    day = screen
      .getAllByRole("button", { name })
      .find((button) => button.classList.contains("service-cal-day"));
    expect(day).toBeDefined();
    expect(day).toHaveAttribute("aria-disabled", "false");
  });

  if (!day) throw new Error("Calendar day not found");

  fireEvent.click(day);
  return screen.findByRole("dialog");
}

// Fill the required fields of the one pet on the page: type and age.
function fillPet(type = "dog", age = "2") {
  fireEvent.change(screen.getByLabelText(/^Pet type/), {
    target: { value: type },
  });
  fireEvent.change(screen.getByLabelText(/^Age(?! unit)/), {
    target: { value: age },
  });
}

const startInput = () =>
  screen.getByLabelText(/^(Or type any )?start time/i) as HTMLInputElement;
const addButton = () => screen.getByRole("button", { name: "Add this time" });
const confirm = () =>
  fireEvent.click(screen.getByRole("button", { name: /confirm booking/i }));

// Type a start time in the open popup and add it.
function addTime(text: string) {
  fireEvent.change(startInput(), { target: { value: text } });
  fireEvent.click(addButton());
}

// Open a date, add a time, close the popup.
async function bookDate(date: RegExp, text: string) {
  await openDate(date);
  addTime(text);
  closeDialog();
}

const GROUP = "7f1c2a3e-1111-4222-8333-444455556666";

// Every date from..to inclusive, as "YYYY-MM-DD".
function datesBetween(from: string, to: string): string[] {
  const out: string[] = [];

  for (
    let at = Date.parse(`${from}T12:00:00Z`);
    at <= Date.parse(`${to}T12:00:00Z`);
    at += 86_400_000
  ) {
    out.push(new Date(at).toISOString().slice(0, 10));
  }

  return out;
}

function closeDialog() {
  fireEvent.click(screen.getByRole("button", { name: "Done" }));
}

describe("ServiceDetailsPage booking workflow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    localStorage.clear();

    // Fake only the clock so async rendering keeps working.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-24T10:00:00+03:00"));

    vi.mocked(fetchServiceById).mockResolvedValue(service);

    vi.mocked(fetchServiceAvailableTimes).mockImplementation(
      async (serviceId, date) =>
        ({
          service_id: serviceId,
          date,
          duration: 60,
          times: slotsFor(date),
          pending_times: pendingFor(date),
        }) as Awaited<ReturnType<typeof fetchServiceAvailableTimes>>,
    );

    vi.mocked(getSessionRole).mockReturnValue("CUSTOMER");

    // By default the new endpoints are "not deployed yet" (404), so the page
    // falls back to the older single-date and single-booking calls.
    vi.mocked(fetchAvailabilityRange).mockRejectedValue(
      new ApiError(404, "Not found"),
    );
    vi.mocked(fetchWeeklyHours).mockRejectedValue(
      new ApiError(404, "Not found"),
    );
    vi.mocked(createBulkBooking).mockRejectedValue(
      new ApiError(404, "Not found"),
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("loads service details and titles the booking card with the service name", async () => {
    renderPage();

    expect(
      await screen.findByRole("heading", { name: "Pet Grooming" }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { name: "Book Pet Grooming" }),
    ).toBeInTheDocument();

    expect(fetchServiceById).toHaveBeenCalledWith("12");
    expect(screen.getByText("Happy Paws Clinic")).toBeInTheDocument();
    expect(fetchServiceAvailableTimes).toHaveBeenCalledWith(12, "2026-11-26");
  });

  it("keeps the weekly hours in a collapsed dropdown", async () => {
    renderPage();

    const summary = await screen.findByText(
      "View vendor's weekly availability",
    );
    expect(summary.closest("details")).not.toHaveAttribute("open");

    // Mon to Sat share the same hours (Monday's are pending, still open hours).
    await waitFor(() => {
      expect(screen.getAllByText("9:00 AM – 12:00 PM")).toHaveLength(6);
    });
    expect(screen.getByText("Closed")).toBeInTheDocument();
  });

  it("only offers months and years that have not passed", async () => {
    renderPage();

    const month = (await screen.findByLabelText("Month")) as HTMLSelectElement;
    const year = screen.getByLabelText("Year") as HTMLSelectElement;

    expect([...month.options].map((option) => option.textContent)).toEqual([
      "November",
      "December",
    ]);
    expect([...year.options].map((option) => option.textContent)).toEqual([
      "2026",
      "2027",
    ]);

    // Jumping to 2027 shows only the months inside the 6 month window.
    fireEvent.change(year, { target: { value: "2027" } });

    expect(
      [...(screen.getByLabelText("Month") as HTMLSelectElement).options].map(
        (option) => option.textContent,
      ),
    ).toEqual(["January", "February", "March", "April", "May"]);

    expect(
      screen.getByRole("button", { name: "Previous month" }),
    ).toBeEnabled();
  });

  it("marks unavailable dates inactive and explains why", async () => {
    renderPage();

    const sunday = await screen.findByRole("button", { name: /29 November/ });

    await waitFor(() => {
      expect(sunday).toHaveAttribute(
        "data-tip",
        "No appointment times on this date",
      );
    });

    expect(sunday).toHaveAttribute("aria-disabled", "true");

    // Tapping it explains why instead of opening the popup.
    fireEvent.click(sunday);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      "No appointment times on this date",
    );

    expect(screen.getByRole("button", { name: /23 November/ })).toHaveAttribute(
      "data-tip",
      "This date has passed",
    );
  });

  it("allows a guest to compare a service beside the booking action", async () => {
    vi.mocked(getSessionRole).mockReturnValue(null);

    renderPage("/services/12?bookingDate=2026-11-26");

    await screen.findByRole("heading", { name: "Pet Grooming" });
    const compareButton = screen.getByRole("button", {
      name: "Add Pet Grooming to comparison",
    });
    const bookingButton = screen.getByRole("button", {
      name: /confirm booking/i,
    });
    const actions = compareButton.closest(".service-booking-actions");

    expect(bookingButton.parentElement).toBe(actions);
    expect(compareButton.parentElement?.parentElement).toBe(actions);
    expect(bookingButton).toHaveClass("service-booking-submit");
    expect(compareButton).toHaveClass(
      "pw-btn",
      "pw-btn--primary",
      "service-booking-submit",
      "detail-comparison-button",
    );
    const bookingStyle = window.getComputedStyle(bookingButton);
    const comparisonStyle = window.getComputedStyle(compareButton);
    for (const property of [
      "width",
      "height",
      "minHeight",
      "padding",
      "borderRadius",
      "fontSize",
      "fontWeight",
      "lineHeight",
    ] as const) {
      expect(comparisonStyle[property]).toBe(bookingStyle[property]);
    }

    fireEvent.click(compareButton);

    const tray = screen.getByRole("complementary", {
      name: "Listing comparison tray",
    });
    expect(within(tray).getByText("Pet Grooming")).toBeInTheDocument();
    expect(tray.querySelector(".comparison-tray__image")).toHaveAttribute(
      "src",
      "https://example.test/grooming.jpg",
    );
    expect(screen.queryByTestId("login-location")).not.toBeInTheDocument();
  });

  it("shows dates held by other customers' pending requests", async () => {
    renderPage();

    const monday = await screen.findByRole("button", { name: /30 November/ });

    await waitFor(() => {
      expect(monday).toHaveAttribute(
        "data-tip",
        "All times are pending for other customers",
      );
    });

    expect(monday).toHaveClass("is-pending");
  });

  it("lets a customer type any start time and book several dates", async () => {
    renderPage();

    await openDate(/26 November/);

    // The open hours are explained, and any start inside them is allowed.
    expect(
      screen.getByText(/Start anywhere from 9:00 AM to 11:00 AM/),
    ).toBeInTheDocument();

    addTime("9am");
    expect(
      await within(screen.getByRole("dialog")).findByText("9:00 AM – 10:00 AM"),
    ).toBeInTheDocument();
    closeDialog();

    // 10:30 is not on the hour grid, but a 1 hour session still fits.
    await openDate(/27 November/);
    addTime("10.30am");
    closeDialog();

    expect(screen.getByText("9:00 AM – 10:00 AM")).toBeInTheDocument();
    expect(screen.getByText("10:30 AM – 11:30 AM")).toBeInTheDocument();

    // 2 sessions x UGX 50,000.
    const total = screen.getByTestId("booking-total");
    expect(total).toHaveTextContent("Total");
    expect(total).toHaveTextContent("UGX 100,000");
    expect(total).toHaveTextContent("2 sessions on 2 days");
  });

  it("offers start-time pills and picks one", async () => {
    renderPage();

    await openDate(/26 November/);
    fireEvent.click(screen.getByRole("button", { name: "10:00 AM" }));

    expect(startInput()).toHaveValue("10:00 AM");
    expect(
      screen.getByText(/10:00 AM – 11:00 AM · UGX 50,000/),
    ).toBeInTheDocument();

    fireEvent.click(addButton());
    expect(
      await within(screen.getByRole("dialog")).findByText(
        "10:00 AM – 11:00 AM",
      ),
    ).toBeInTheDocument();
  });

  it("adds a typed time when Done is pressed", async () => {
    renderPage();

    await openDate(/26 November/);
    fireEvent.change(startInput(), { target: { value: "9am" } });
    closeDialog();

    expect(await screen.findByTestId("booking-total")).toHaveTextContent(
      "UGX 50,000",
    );
  });

  it("refuses a start time whose session would run past closing", async () => {
    renderPage();

    await openDate(/26 November/);
    addTime("11:30 AM");

    expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      /doesn't work/,
    );
    expect(screen.queryByTestId("booking-total")).not.toBeInTheDocument();
  });

  it("cannot confirm before the pet's type and age are given", async () => {
    renderPage();

    await bookDate(/26 November/, "9am");

    // A grooming service does not ask for symptoms.
    expect(
      screen.queryByLabelText("Signs and symptoms"),
    ).not.toBeInTheDocument();

    // There is no Confirm button yet: the button asks for the pet first.
    expect(
      screen.queryByRole("button", { name: /confirm booking/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Add your pet's details" }),
    );

    expect(
      await screen.findByText("Choose your pet's type."),
    ).toBeInTheDocument();
    expect(screen.getByText(/Enter your pet's age/)).toBeInTheDocument();
    expect(createBulkBooking).not.toHaveBeenCalled();
    expect(createServiceBooking).not.toHaveBeenCalled();

    // Once both are given, the same button becomes Confirm.
    fillPet();
    expect(
      screen.getByRole("button", { name: /confirm booking/i }),
    ).toBeEnabled();
  });

  it("keeps Confirm disabled until a time is chosen", async () => {
    renderPage();

    expect(
      await screen.findByRole("button", { name: /confirm booking/i }),
    ).toBeDisabled();
  });

  it("books everything with one bulk request and one pet", async () => {
    vi.mocked(createBulkBooking).mockResolvedValue({
      group_id: GROUP,
      service: { id: 12, name: "Pet Grooming", duration: 60 },
      slot_count: 3,
      unit_price: "50000.00",
      total_price: "150000.00",
      bookings: [],
    });

    renderPage();

    await bookDate(/26 November/, "9am");
    await bookDate(/26 November/, "10am");
    await bookDate(/27 November/, "11am");

    fillPet();
    fireEvent.change(screen.getByLabelText("Pet name (Optional)"), {
      target: { value: "Max" },
    });
    confirm();

    expect(await screen.findByText(/Reference: #7F1C2A3E/)).toBeInTheDocument();

    expect(createBulkBooking).toHaveBeenCalledTimes(1);
    expect(createBulkBooking).toHaveBeenCalledWith({
      service: 12,
      notes: "",
      pet_type: "dog",
      pet_name: "Max",
      pet_age_months: 24,
      slots: [
        { start_at: "2026-11-26T09:00:00+03:00" },
        { start_at: "2026-11-26T10:00:00+03:00" },
        { start_at: "2026-11-27T11:00:00+03:00" },
      ],
    });

    // The single-booking endpoint is not used when the bulk one works.
    expect(createServiceBooking).not.toHaveBeenCalled();
  });

  it("does not offer online payment when the service does not allow it", async () => {
    renderPage();

    await screen.findByRole("heading", { name: "Pet Grooming" });
    expect(
      screen.queryByRole("radio", { name: /pay online/i }),
    ).not.toBeInTheDocument();
  });

  it("lets a customer choose to pay online and sends that choice", async () => {
    vi.mocked(fetchServiceById).mockResolvedValue({
      ...service,
      allow_online_payment: true,
    } as typeof service);
    vi.mocked(createBulkBooking).mockResolvedValue({
      group_id: GROUP,
      service: { id: 12, name: "Pet Grooming", duration: 60 },
      slot_count: 1,
      unit_price: "50000.00",
      total_price: "50000.00",
      bookings: [],
    });

    renderPage();

    await bookDate(/26 November/, "9am");
    fillPet();

    // Pay at the visit is the default.
    expect(
      screen.getByRole("radio", { name: /pay at your visit/i }),
    ).toBeChecked();

    fireEvent.click(screen.getByRole("radio", { name: /pay online/i }));
    confirm();

    await waitFor(() => {
      expect(createBulkBooking).toHaveBeenCalledWith(
        expect.objectContaining({ payment_method: "online" }),
      );
    });

    expect(await screen.findByRole("alertdialog")).toHaveTextContent(
      /pay online/i,
    );
  });

  it("keeps everything chosen after a page refresh", async () => {
    const first = renderPage();

    await bookDate(/26 November/, "9am");
    await bookDate(/26 November/, "10am");
    fillPet("cat", "6");
    fireEvent.change(screen.getByLabelText("Age unit"), {
      target: { value: "months" },
    });

    // Refresh: the page is rendered again from scratch.
    first.unmount();
    renderPage();

    expect(await screen.findByTestId("booking-total")).toHaveTextContent(
      "UGX 100,000",
    );
    expect(screen.getByText("9:00 AM – 10:00 AM")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Pet type/)).toHaveValue("cat");
    expect(screen.getByLabelText(/^Age(?! unit)/)).toHaveValue(6);
    expect(screen.getByLabelText("Age unit")).toHaveValue("months");
  });

  it("sends a guest to login only on confirm and has the choices waiting after", async () => {
    vi.mocked(getSessionRole).mockReturnValue(null);

    const first = renderPage();

    await bookDate(/26 November/, "9am");
    await bookDate(/27 November/, "10:30 AM");
    fillPet();

    // Browsing and choosing never redirects a guest.
    expect(screen.queryByTestId("login-location")).not.toBeInTheDocument();

    confirm();

    // A popup explains that login is needed; nothing redirects until the guest agrees.
    const prompt = await screen.findByRole("dialog", {
      name: "Log in to continue",
    });
    expect(prompt).toHaveTextContent(/not logged in/i);
    expect(screen.queryByTestId("login-location")).not.toBeInTheDocument();

    fireEvent.click(within(prompt).getByRole("button", { name: "Log in" }));

    expect(await screen.findByTestId("login-location")).toBeInTheDocument();

    const navigationState = JSON.parse(
      screen.getByTestId("login-location").textContent || "{}",
    );
    expect(navigationState.from.pathname).toBe("/services/12");

    // Guests must not submit bookings.
    expect(createServiceBooking).not.toHaveBeenCalled();
    expect(createBulkBooking).not.toHaveBeenCalled();

    // Back from login.
    first.unmount();
    renderPage();

    expect(await screen.findByTestId("booking-total")).toHaveTextContent(
      "UGX 100,000",
    );
    expect(screen.getByLabelText(/^Pet type/)).toHaveValue("dog");
  });

  it("falls back to one booking per session when the bulk endpoint is not deployed", async () => {
    let nextId = 123;
    vi.mocked(createServiceBooking).mockImplementation(async (input) =>
      bookingResponse(nextId++, input.start_at),
    );

    renderPage();

    await bookDate(/26 November/, "9am");
    await bookDate(/26 November/, "10am");
    await bookDate(/27 November/, "11am");

    fillPet();
    fireEvent.change(screen.getByLabelText("Pet name (Optional)"), {
      target: { value: "Max" },
    });
    fireEvent.change(screen.getByLabelText(/notes/i), {
      target: { value: "  My dog needs grooming.  " },
    });
    confirm();

    await waitFor(() => {
      expect(createServiceBooking).toHaveBeenCalledTimes(3);
    });

    [
      "2026-11-26T09:00:00+03:00",
      "2026-11-26T10:00:00+03:00",
      "2026-11-27T11:00:00+03:00",
    ].forEach((start_at) => {
      expect(createServiceBooking).toHaveBeenCalledWith({
        service: 12,
        start_at,
        notes: "My dog needs grooming.",
        pet_type: "dog",
        pet_name: "Max",
        pet_age_months: 24,
      });
    });

    expect(
      await screen.findByText(/Booking references: #123, #124, #125/),
    ).toBeInTheDocument();
  });

  it("keeps only the sessions that failed and reports them", async () => {
    vi.mocked(createServiceBooking)
      .mockResolvedValueOnce(bookingResponse(123, "2026-11-26T09:00:00+03:00"))
      .mockRejectedValueOnce(
        new Error("This appointment is no longer available."),
      );

    renderPage();

    await bookDate(/26 November/, "9am");
    await bookDate(/26 November/, "10am");
    fillPet();
    confirm();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "1 of 2 times could not be booked.",
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "This appointment is no longer available.",
    );
    expect(
      await screen.findByText(/Booking reference: #123/),
    ).toBeInTheDocument();

    // The booked 9:00 AM session is not booked twice: only 10:00 AM is left.
    await waitFor(() => {
      expect(screen.getByTestId("booking-total")).toHaveTextContent(
        "1 session on 1 day",
      );
    });
    expect(screen.getByText("10:00 AM – 11:00 AM")).toBeInTheDocument();
  });

  it("asks vet services for signs and symptoms and requires them", async () => {
    vi.mocked(fetchServiceById).mockResolvedValue({
      ...service,
      name: "Vet Check-up",
      service_type: "Veterinary",
      category_name: "Veterinary",
      requires_health_details: true,
    } as typeof service);
    vi.mocked(createBulkBooking).mockResolvedValue({
      group_id: GROUP,
      service: { id: 12, name: "Vet Check-up", duration: 60 },
      slot_count: 1,
      unit_price: "50000.00",
      total_price: "50000.00",
      bookings: [],
    });

    renderPage();

    await bookDate(/26 November/, "9am");
    fillPet();

    expect(
      await screen.findByLabelText("Signs and symptoms"),
    ).toBeInTheDocument();

    // Symptoms are still missing, so the button still asks for pet details.
    fireEvent.click(
      screen.getByRole("button", { name: "Add your pet's details" }),
    );
    expect(
      await screen.findByText(/Describe the signs and symptoms/),
    ).toBeInTheDocument();
    expect(createBulkBooking).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Signs and symptoms"), {
      target: { value: "Limping on the left leg" },
    });
    confirm();

    await waitFor(() => {
      expect(createBulkBooking).toHaveBeenCalledWith(
        expect.objectContaining({
          pet_type: "dog",
          pet_age_months: 24,
          symptoms: "Limping on the left leg",
        }),
      );
    });
  });

  it("uses the range endpoint for a whole month in one request", async () => {
    vi.mocked(fetchAvailabilityRange).mockImplementation(
      async (serviceId, from, to) => ({
        service_id: serviceId,
        timezone: "Africa/Kampala",
        duration: 60,
        days: datesBetween(from, to).map((date) => ({
          date,
          times: slotsFor(date),
          pending_times: pendingFor(date),
        })),
      }),
    );

    renderPage();

    await openDate(/26 November/);

    expect(fetchAvailabilityRange).toHaveBeenCalledWith(
      12,
      "2026-11-24",
      "2026-11-30",
    );
    expect(fetchAvailabilityRange).toHaveBeenCalledTimes(1);
    expect(fetchServiceAvailableTimes).not.toHaveBeenCalled();
  });

  it("works out free time from the start times when the backend sends no windows", async () => {
    // Open 9:00 AM to 12:00 PM, one hour sessions: 10:30 AM still fits.
    renderPage();

    await openDate(/26 November/);
    addTime("10:30 AM");
    closeDialog();

    expect(screen.getByText("10:30 AM – 11:30 AM")).toBeInTheDocument();
  });

  it("uses free windows from the range endpoint when they are sent", async () => {
    vi.mocked(fetchAvailabilityRange).mockImplementation(
      async (serviceId, from, to) => ({
        service_id: serviceId,
        timezone: "Africa/Kampala",
        duration: 60,
        days: datesBetween(from, to).map((date) => ({
          date,
          times: slotsFor(date),
          free_windows: slotsFor(date).length
            ? [{ start_at: iso(date, "08:00"), end_at: iso(date, "13:00") }]
            : [],
        })),
      }),
    );

    renderPage();

    await openDate(/26 November/);
    // 8:15 AM is before the first listed start (9:00), so only the free
    // window from the range endpoint makes it bookable.
    addTime("8:15 AM");
    closeDialog();

    expect(screen.getByText("8:15 AM – 9:15 AM")).toBeInTheDocument();
  });

  it("shows the vendor's real weekly hours from the API", async () => {
    vi.mocked(fetchWeeklyHours).mockResolvedValue({
      service_id: 12,
      timezone: "Africa/Kampala",
      duration: 60,
      weekly_hours: [
        {
          weekday: 0,
          windows: [
            { start_time: "08:00", end_time: "12:00" },
            { start_time: "14:00", end_time: "18:00" },
          ],
        },
        ...[1, 2, 3, 4, 5].map((weekday) => ({ weekday, windows: [] })),
        { weekday: 6, windows: [] },
      ],
    });

    renderPage();

    expect(
      await screen.findByText("8:00 AM – 12:00 PM, 2:00 PM – 6:00 PM"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Closed")).toHaveLength(6);
  });

  it("removes times the server refuses (409) and books nothing", async () => {
    vi.mocked(createBulkBooking).mockRejectedValue(
      new SlotsUnavailableError("Some times are taken.", [
        { start_at: "2026-11-26T10:00:00+03:00", reason: "already_booked" },
      ]),
    );

    renderPage();

    await bookDate(/26 November/, "9am");
    await bookDate(/26 November/, "10am");
    await bookDate(/27 November/, "11am");
    fillPet();
    confirm();

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Nothing was booked.");
    expect(alert).toHaveTextContent("was just taken");

    // The refused 10:00 AM time is removed; the other two stay.
    await waitFor(() => {
      expect(screen.getByTestId("booking-total")).toHaveTextContent(
        "2 sessions on 2 days",
      );
    });
    expect(createServiceBooking).not.toHaveBeenCalled();
  });

  it("shows server validation errors from the bulk endpoint", async () => {
    vi.mocked(createBulkBooking).mockRejectedValue(
      new ApiError(400, "You can book up to 7 different days in one request."),
    );

    renderPage();

    await bookDate(/26 November/, "9am");
    fillPet();
    confirm();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You can book up to 7 different days in one request.",
    );
    expect(createServiceBooking).not.toHaveBeenCalled();
  });

  it("lets a customer remove a chosen time from the popup", async () => {
    renderPage();

    await bookDate(/26 November/, "9am");
    expect(screen.getByTestId("booking-total")).toHaveTextContent("UGX 50,000");

    await openDate(/26 November/);
    fireEvent.click(screen.getByRole("button", { name: "Remove 9:00 AM" }));
    closeDialog();

    expect(screen.queryByTestId("booking-total")).not.toBeInTheDocument();
  });

  it("keeps the times notice in a collapsed dropdown", async () => {
    renderPage();

    const summary = await screen.findByText(/how your times are reviewed/i);
    const box = summary.closest("details");

    expect(box).not.toHaveAttribute("open");
    expect(box).toHaveTextContent(
      /sent to the service provider as a request for review/i,
    );
  });

  it("stops the notes at 300 words and tells the customer", async () => {
    renderPage();

    const notes = (await screen.findByLabelText(
      /notes for the provider/i,
    )) as HTMLTextAreaElement;
    const words = Array.from({ length: 300 }, (_, i) => `w${i}`).join(" ");

    fireEvent.change(notes, { target: { value: words } });
    expect(screen.getByText("300/300 words")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      /reached the 300-word limit/i,
    );

    fireEvent.change(notes, { target: { value: `${words} extra` } });
    expect(notes.value).toBe(`${words} `);
    expect(screen.getByRole("alert")).toHaveTextContent(/weren't added/i);
  });

  it("shows the success message in a popup that can be closed", async () => {
    vi.mocked(createBulkBooking).mockResolvedValue({
      group_id: GROUP,
      service: { id: 12, name: "Pet Grooming", duration: 60 },
      slot_count: 1,
      unit_price: "50000.00",
      total_price: "50000.00",
      bookings: [],
    });

    renderPage();

    await bookDate(/26 November/, "9am");
    fillPet();
    confirm();

    const popup = await screen.findByRole("alertdialog");
    expect(popup).toHaveTextContent("Booking request sent");

    fireEvent.click(within(popup).getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("explains a clashing time in a popup that closes when tapped outside", async () => {
    renderPage();

    await bookDate(/26 November/, "9am");
    await openDate(/26 November/);
    addTime("9:30am");

    const popup = await screen.findByRole("alertdialog");
    expect(popup).toHaveTextContent(/already chose/i);

    fireEvent.mouseDown(popup.parentElement as HTMLElement);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    // The time popup underneath is still open.
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
