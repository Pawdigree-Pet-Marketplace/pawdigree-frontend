import SkeletonText from "../../components/common/SkeletonText";
import SkeletonBlock from "../../components/common/SkeletonBlock";

import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  Clock3,
  MapPin,
  PawPrint,
  Star,
  Store,
  CalendarDays,
  AlertCircle,
  Info,
  ChevronDown,
  Pencil,
  X,
} from "lucide-react";

import { fetchServiceById } from "../../services/publicServicesApi";
import { createServiceBooking } from "../../services/bookings/bookingApi";
import {
  createBulkBooking,
  fetchWeeklyHours,
  type WeeklyHoursEntry,
} from "../../services/bookings/bookingBulkApi";
import {
  ApiError,
  describeConflictReason,
  isMissingEndpoint,
  SlotsUnavailableError,
} from "../../services/bookings/bookingErrors";
import { getSessionRole } from "../../services/auth/authStorage";
import ReviewsSection from "../../components/reviews/ReviewsSection";
import { BookingCalendar } from "../../components/booking/BookingCalendar";
import { PetDetailsForm } from "../../components/booking/PetDetailsForm";
import {
  BookingDayDialog,
  type NewBookingTime,
} from "../../components/booking/BookingDayDialog";
import { useServiceAvailability } from "../../hooks/useServiceAvailability";
import DetailComparisonButton from "../../components/comparison/DetailComparisonButton";
import { useFeedback } from "../../components/feedback";
import { useSignInPrompt } from "../../hooks/useSignInPrompt";
import type { Service } from "../../data/services";
import {
  computeWeeklyHours,
  formatLongDate,
  formatShortDate,
  formatSpan,
  formatTime,
  formatUGX,
  formatWeeklyWindows,
  fitsInside,
  getKampalaToday,
  monthOf,
  clampMonth,
  monthBounds,
  toDateKey,
  toKampalaIso,
  WEEKDAY_NAMES,
} from "../../utils/bookingSchedule";
import {
  createPet,
  hasPetErrors,
  isVetService,
  petToBookingFields,
  petToNotes,
  SEND_PET_DETAILS_IN_NOTES,
  validatePet,
  type PetDetails,
} from "../../utils/bookingPetDetails";
import {
  clearSelectionDraft,
  createEntry,
  entriesByDate,
  entryEndMs,
  entrySlotStarts,
  loadSelectionDraft,
  saveSelectionDraft,
  type BookingEntry,
} from "../../utils/bookingSelection";
import "../../styles/brand-select.css";
import "./ServiceDetailsPage.css";

// Maximum number of words allowed in additional booking notes.
const MAX_NOTES_WORDS = 300;

// How far ahead customers can browse the calendar.
const MAX_MONTHS_AHEAD = 6;

// Limits for one booking. The backend enforces 1 to 20 slots per request.
// A week of dates keeps a booking realistic and easy for the provider to review.
const MAX_SLOTS = 20;
const MAX_DATES = 7;

// How the customer will pay. "at_visit" is the backend default, so it is only
// sent when the customer picks online.
type PaymentChoice = "at_visit" | "online";

// Services say whether they accept online payment.
type ServiceWithPayment = Service & { allow_online_payment?: boolean };

function paymentChoiceKey(serviceId?: string): string {
  return `pawdigree.bookingPayment.${serviceId ?? ""}`;
}

// Remembered in this tab, so the choice survives a login trip.
function loadPaymentChoice(serviceId?: string): PaymentChoice {
  try {
    return sessionStorage.getItem(paymentChoiceKey(serviceId)) === "online"
      ? "online"
      : "at_visit";
  } catch {
    return "at_visit";
  }
}

// Count words separated by whitespace.
function countWords(value: string): number {
  return value.trim() ? value.trim().split(/\s+/).length : 0;
}

// Cut the text just before the first word over the limit. Everything else
// (spaces, line breaks) is left exactly as typed, so the cursor never jumps.
function limitWords(value: string, max: number): string {
  const word = /\S+/g;
  let count = 0;
  let match: RegExpExecArray | null;

  while ((match = word.exec(value)) !== null) {
    count += 1;
    if (count > max) return value.slice(0, match.index);
  }

  return value;
}

function formatPrice(price: string): string {
  const amount = Number(price);

  if (Number.isNaN(amount)) {
    return `UGX ${price}`;
  }

  return formatUGX(amount);
}

function formatDuration(duration: number): string {
  return formatSpan(duration);
}

/* Shared Pawdigree-style banner */
function ServiceDetailsHero() {
  return (
    <header className="service-details-hero">
      <div className="service-details-hero-decoration" aria-hidden="true">
        <PawPrint size={58} />
        <PawPrint size={38} />
      </div>

      <nav className="service-details-breadcrumb" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span>/</span>
        <Link to="/services">Pet Services</Link>
        <span>/</span>
        <span aria-current="page">Service Details</span>
      </nav>

      <p className="service-details-eyebrow">Care for every paw</p>

      <h1>Discover the Care Your Pet Deserves</h1>

      <p className="service-details-hero-description">
        Explore service information, pricing, availability and the business
        providing the care.
      </p>
    </header>
  );
}

function ServiceDetailsPage() {
  const { serviceId } = useParams<{ serviceId: string }>();
  const location = useLocation();
  const feedback = useFeedback();
  const promptSignIn = useSignInPrompt();

  const today = getKampalaToday();

  // Read once: whatever the customer had chosen before a refresh or a login
  // trip comes back, with any time that has passed left out.
  const [saved] = useState(() => loadSelectionDraft(serviceId));
  const firstSavedDate = saved?.entries.map((entry) => entry.dateKey).sort()[0];

  const [service, setService] = useState<Service | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Booking state: every chosen time, plus the one pet the booking is for.
  // Everything the customer picked. `entries` below is the part still bookable.
  const [chosenEntries, setEntries] = useState<BookingEntry[]>(
    saved?.entries ?? [],
  );
  const [viewMonth, setViewMonth] = useState(() => {
    const bounds = monthBounds(today, MAX_MONTHS_AHEAD);
    return clampMonth(
      saved?.month || monthOf(firstSavedDate ?? today),
      bounds.min,
      bounds.max,
    );
  });
  const [dialogDate, setDialogDate] = useState<string | null>(null);
  const [notes, setNotes] = useState(saved?.notes ?? "");
  const [pet, setPet] = useState<PetDetails>(() => saved?.pet ?? createPet());
  // Set when the customer presses "Add your pet's details", to show what is missing.
  const [showPetErrors, setShowPetErrors] = useState(false);
  // Weekly opening hours from the API (null until loaded, or if unavailable).
  const [weeklyApi, setWeeklyApi] = useState<WeeklyHoursEntry[] | null>(null);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingNotice, setBookingNotice] = useState("");
  const [paymentChoice, setPaymentChoice] = useState<PaymentChoice>(() =>
    loadPaymentChoice(serviceId),
  );
  // True right after extra words were refused, to explain why nothing happened.
  const [notesCut, setNotesCut] = useState(false);

  const { days, refresh } = useServiceAvailability(
    serviceId ? Number(serviceId) : null,
    viewMonth,
    today,
  );

  // Keep the choices in this tab, so a refresh loses nothing.
  useEffect(() => {
    saveSelectionDraft(serviceId, {
      entries: chosenEntries,
      pet,
      notes,
      month: viewMonth,
    });
  }, [serviceId, chosenEntries, pet, notes, viewMonth]);

  // Current number of words in the additional notes field.
  const notesWordCount = countWords(notes);

  function choosePayment(next: PaymentChoice) {
    setPaymentChoice(next);

    try {
      sessionStorage.setItem(paymentChoiceKey(serviceId), next);
    } catch {
      // Storage can be blocked; the choice still works for this visit.
    }
  }

  // Handle notes input and enforce the 300-word limit. Extra words are left
  // out without rewriting the rest of the text.
  function handleNotesChange(value: string) {
    const limited = limitWords(value, MAX_NOTES_WORDS);
    setNotesCut(limited !== value);
    setNotes(limited);
  }

  // Load service details.
  useEffect(() => {
    let cancelled = false;

    async function loadService() {
      if (!serviceId) {
        setError("The service ID is missing.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const data = await fetchServiceById(serviceId);

        if (!cancelled) {
          setService(data);
        }
      } catch {
        if (!cancelled) {
          setError(
            "We could not load this service. It may no longer be available.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadService();

    return () => {
      cancelled = true;
    };
  }, [serviceId]);

  // Length of one session. The service's own duration wins; otherwise use
  // whatever the availability response reported.
  const slotMinutes =
    service?.duration ||
    Object.values(days).find((state) => state.status === "ready")?.duration ||
    60;

  // Times that are no longer free (for example one another customer booked
  // while this page was open, or before login) are left out of the booking.
  const entries = useMemo(
    () =>
      chosenEntries.filter((entry) => {
        const state = days[entry.dateKey];
        if (state?.status !== "ready") return true;

        return fitsInside(
          state.free,
          entry.startMs,
          entryEndMs(entry, slotMinutes),
        );
      }),
    [chosenEntries, days, slotMinutes],
  );
  const droppedCount = chosenEntries.length - entries.length;
  const droppedNotice =
    droppedCount > 0
      ? `${droppedCount} ${droppedCount === 1 ? "time you chose is" : "times you chose are"} no longer available and ${droppedCount === 1 ? "was" : "were"} removed.`
      : "";

  // The real weekly hours the vendor configured. If the endpoint isn't
  // deployed yet, the list below falls back to a guess from the open slots.
  useEffect(() => {
    if (!serviceId) return;

    let cancelled = false;

    fetchWeeklyHours(Number(serviceId))
      .then((response) => {
        if (!cancelled) setWeeklyApi(response.weekly_hours);
      })
      .catch(() => {
        if (!cancelled) setWeeklyApi(null);
      });

    return () => {
      cancelled = true;
    };
  }, [serviceId]);

  const weeklyHours = useMemo(() => {
    if (weeklyApi) {
      return {
        loaded: true,
        hours: WEEKDAY_NAMES.map((_, weekday) =>
          formatWeeklyWindows(
            weeklyApi.find((entry) => entry.weekday === weekday)?.windows ?? [],
          ),
        ),
      };
    }

    const byDate: Record<string, string[]> = {};

    Object.entries(days).forEach(([key, state]) => {
      if (state.status === "ready") {
        byDate[key] = [...state.times, ...state.pending];
      }
    });

    return {
      loaded: Object.keys(byDate).length > 0,
      hours: computeWeeklyHours(byDate, slotMinutes),
    };
  }, [weeklyApi, days, slotMinutes]);

  // Only services that accept online payment offer the choice.
  const onlineAllowed =
    (service as ServiceWithPayment | null)?.allow_online_payment === true;
  const payOnline = onlineAllowed && paymentChoice === "online";
  const paymentFields = payOnline ? { payment_method: "online" as const } : {};

  // Vet-type services (set on the category) also ask for signs and symptoms.
  const needsHealthDetails = isVetService(service ?? {});

  // What is still missing before the booking can be confirmed, worked out live.
  const petErrors = validatePet(pet, needsHealthDetails);
  const petReady = !hasPetErrors(petErrors);

  // Latest values for timers that run after a render.
  const latest = useRef({ hasTimes: false, petReady: false });

  const byDate = entriesByDate(entries);
  const selectedDates = Object.keys(byDate).sort();
  const slotCount = entries.reduce((sum, entry) => sum + entry.count, 0);
  const remainingSlots = MAX_SLOTS - slotCount;

  // The price is the vendor's own "Price (UGX)" for one session. Every session
  // costs the same; the backend returns the final amount.
  const unitPrice = Number(service?.price ?? 0);
  const hasPrice = Number.isFinite(unitPrice);
  const totalPrice = unitPrice * slotCount;

  const selectedCounts = Object.fromEntries(
    selectedDates.map((key) => [
      key,
      byDate[key].reduce((sum, entry) => sum + entry.count, 0),
    ]),
  );

  useEffect(() => {
    latest.current = { hasTimes: slotCount > 0, petReady };
  });

  // Closing the popup with times chosen leads the customer to the next step.
  function handleDialogClose() {
    setDialogDate(null);

    window.setTimeout(() => {
      if (latest.current.hasTimes && !latest.current.petReady) {
        document
          .getElementById("booking-pet-details")
          ?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
      }
    }, 150);
  }

  // The one button at the end of the flow: it says what to do next.
  function handleCheckoutClick() {
    if (!petReady) {
      setShowPetErrors(true);

      requestAnimationFrame(() => {
        const target = document.querySelector<HTMLElement>(
          '#booking-pet-details [aria-invalid="true"]',
        );
        target?.scrollIntoView?.({ behavior: "smooth", block: "center" });
        target?.focus?.({ preventScroll: true });
      });
      return;
    }

    void handleBookingSubmit();
  }

  function clearFeedback() {
    setBookingError("");
    setBookingNotice("");
  }

  // Messages that must be seen appear in a popup, not somewhere on the page.
  function showNotice(message: string) {
    void feedback.alert({
      title: "Please note",
      description: message,
      variant: "info",
    });
  }

  function handleSelectDate(dateKey: string) {
    if (!byDate[dateKey] && selectedDates.length >= MAX_DATES) {
      showNotice(
        `You can book up to ${MAX_DATES} different days at once. Remove a day to pick another.`,
      );
      return;
    }

    setDialogDate(dateKey);
  }

  function addTime(time: NewBookingTime) {
    clearFeedback();

    setEntries((prev) => {
      const used = prev.reduce((sum, entry) => sum + entry.count, 0);
      if (used + time.count > MAX_SLOTS) return prev;

      return [
        ...prev,
        createEntry({ startMs: time.startMs, count: time.count }),
      ];
    });
  }

  function removeEntries(ids: string[]) {
    clearFeedback();
    setEntries((prev) => prev.filter((entry) => !ids.includes(entry.id)));
  }

  // Submit every chosen time in one booking request.
  async function handleBookingSubmit() {
    if (!serviceId || slotCount === 0) {
      setBookingError("Please add at least one time before booking.");
      return;
    }

    if (!petReady) {
      setShowPetErrors(true);
      return;
    }

    // Only authenticated customers can submit bookings. The choices are
    // already saved in this tab, so they are waiting after login.
    if (getSessionRole() !== "CUSTOMER") {
      saveSelectionDraft(serviceId, { entries, pet, notes, month: viewMonth });

      promptSignIn({
        from: { pathname: `/services/${serviceId}`, search: location.search },
        message:
          "You're not logged in yet. Log in, or create a free account if you're new, to send your booking request. The times and pet details you chose are saved and will be waiting for you.",
      });

      return;
    }

    setBookingLoading(true);
    clearFeedback();

    // One row per session.
    const sessions = entries
      .flatMap((entry) =>
        entrySlotStarts(entry, slotMinutes).map((startMs) => ({
          startMs,
          iso: toKampalaIso(startMs),
        })),
      )
      .sort((a, b) => a.startMs - b.startMs);

    const petFields = petToBookingFields(pet, needsHealthDetails);
    const bookingNotes = SEND_PET_DETAILS_IN_NOTES
      ? petToNotes(pet, needsHealthDetails, notes)
      : notes.trim();
    const affectedDates = [...new Set(entries.map((entry) => entry.dateKey))];

    function finishSuccess(message: string) {
      void feedback.alert({
        title: "Booking request sent",
        description: payOnline
          ? `${message} You chose to pay online: once the provider accepts, you can pay from My Bookings before the deadline shown there.`
          : message,
        variant: "success",
      });
    }

    function resetAfterFullSuccess() {
      setEntries([]);
      setNotes("");
      clearSelectionDraft(serviceId);
    }

    // Preferred path: one all-or-nothing request for every chosen time.
    try {
      const result = await createBulkBooking({
        service: Number(serviceId),
        notes: bookingNotes,
        ...petFields,
        ...paymentFields,
        slots: sessions.map((session) => ({ start_at: session.iso })),
      });

      finishSuccess(
        `Your booking request was submitted successfully. Reference: #${String(result.group_id).slice(0, 8).toUpperCase()}. ${result.slot_count} ${result.slot_count === 1 ? "time" : "times"} sent to the service provider for review.`,
      );
      resetAfterFullSuccess();
      refresh(affectedDates);
      setBookingLoading(false);
      return;
    } catch (err) {
      if (err instanceof SlotsUnavailableError) {
        // Nothing was booked. Remove the times that can't be booked and let the
        // customer review before confirming again.
        const blockedMs = new Set(
          err.slots.map((slot) => Date.parse(slot.start_at)),
        );
        const details = err.slots
          .map(
            (slot) =>
              `${formatShortDate(toDateKey(slot.start_at))}, ${formatTime(slot.start_at)} ${describeConflictReason(slot.reason)}`,
          )
          .join("; ");

        setEntries((prev) =>
          prev.filter(
            (entry) =>
              !entrySlotStarts(entry, slotMinutes).some((startMs) =>
                blockedMs.has(startMs),
              ),
          ),
        );

        setBookingError(
          `Nothing was booked. ${details ? `${details}. ` : ""}Those times were removed. Review your times and confirm again.`,
        );
        refresh(affectedDates);
        setBookingLoading(false);
        return;
      }

      if (!isMissingEndpoint(err)) {
        setBookingError(
          err instanceof ApiError || err instanceof Error
            ? err.message
            : "We could not submit your booking. Please try again.",
        );
        setBookingLoading(false);
        return;
      }
      // The bulk endpoint isn't deployed yet: book the times one by one below.
    }

    // Fallback: one booking request per session (older servers).
    const booked: { startMs: number; reference: number | string }[] = [];
    const failed: { startMs: number; iso: string; message: string }[] = [];

    for (const session of sessions) {
      try {
        const booking = await createServiceBooking({
          service: Number(serviceId),
          start_at: session.iso,
          notes: bookingNotes,
          ...petFields,
          ...paymentFields,
        });

        booked.push({
          startMs: session.startMs,
          reference: booking.booking_id,
        });
      } catch (err) {
        failed.push({
          startMs: session.startMs,
          iso: session.iso,
          message:
            err instanceof Error
              ? err.message
              : "We could not submit this booking. Please try again.",
        });
      }
    }

    if (booked.length > 0) {
      const references = booked.map((item) => `#${item.reference}`).join(", ");

      finishSuccess(
        `Your booking request${booked.length === 1 ? " was" : "s were"} submitted successfully. Booking reference${booked.length === 1 ? "" : "s"}: ${references}.`,
      );
    }

    if (failed.length === 0) {
      resetAfterFullSuccess();
    } else {
      // Keep only what is left to book: a time with some sessions booked is
      // split so the booked sessions are not booked twice.
      const failedMs = new Set(failed.map((item) => item.startMs));

      setEntries((prev) =>
        prev.flatMap((entry) => {
          const starts = entrySlotStarts(entry, slotMinutes);
          const leftover = starts.filter((startMs) => failedMs.has(startMs));

          if (leftover.length === 0) return [];
          if (leftover.length === starts.length) return [entry];

          return leftover.map((startMs) => createEntry({ startMs, count: 1 }));
        }),
      );

      const details = failed
        .map(
          (item) =>
            `${formatShortDate(toDateKey(item.iso))}, ${formatTime(item.iso)}: ${item.message}`,
        )
        .join(" ");

      setBookingError(
        `${failed.length} of ${sessions.length} ${sessions.length === 1 ? "time" : "times"} could not be booked. ${details}`,
      );
    }

    // Booked and failed times may both have changed on the server.
    refresh(affectedDates);
    setBookingLoading(false);
  }

  /* Loading state */
  if (loading) {
    return (
      <main className="service-details-page">
        <ServiceDetailsHero />

        <div
          className="service-details-loading"
          role="status"
          aria-label="Loading service details"
        >
          <span className="skeleton-visually-hidden">
            Loading service details...
          </span>
          <SkeletonBlock width="100%" height="19rem" variant="rounded" />
          <div className="service-details-loading__content">
            <SkeletonBlock width="6rem" height="1.4rem" variant="pill" />
            <SkeletonText width="68%" height="1.5rem" />
            <SkeletonText lines={3} height="0.85rem" gap="0.8rem" />
            <SkeletonText width="50%" height="1rem" />
            <SkeletonBlock width="11rem" height="2.75rem" variant="pill" />
          </div>
        </div>
      </main>
    );
  }

  /* Error or unavailable state */
  if (error || !service) {
    return (
      <main className="service-details-page">
        <ServiceDetailsHero />

        <div className="service-details-message">
          <PawPrint size={42} />

          <h2>Service unavailable</h2>

          <p>{error || "We could not find this service."}</p>

          <Link to="/services" className="service-details-back-button">
            <ArrowLeft size={18} />
            Back to services
          </Link>
        </div>
      </main>
    );
  }

  const available = service.availability_status?.toLowerCase() === "available";

  /* Successfully loaded service details */
  return (
    <main className="service-details-page">
      <ServiceDetailsHero />

      <div className="service-details-container">
        <Link to="/services" className="service-details-back-link">
          <ArrowLeft size={18} />
          Back to services
        </Link>

        <div className="service-details-content">
          {/* Service image */}
          <div className="service-details-image-section">
            {service.image ? (
              <img
                src={service.image}
                alt={service.name}
                className="service-details-image"
              />
            ) : (
              <div className="service-details-image-placeholder">
                <PawPrint size={76} />
                <span>Pet Care Service</span>
              </div>
            )}
          </div>

          {/* Service information */}
          <section className="service-details-information">
            <div className="service-details-category">
              {service.category_name || service.service_type}
            </div>

            <div className="service-details-title-row">
              <h2>{service.name}</h2>

              <span
                className={`service-details-status ${
                  available ? "is-available" : "is-unavailable"
                }`}
              >
                {service.availability_status || "Availability not specified"}
              </span>
            </div>

            {/* Rating */}
            <div className="service-details-rating">
              <Star size={18} fill="currentColor" />

              <strong>{Number(service.average_rating || 0).toFixed(1)}</strong>

              <span>
                ({service.review_count || 0}{" "}
                {(service.review_count || 0) === 1 ? "review" : "reviews"})
              </span>
            </div>

            {/* Price */}
            <div className="service-details-price">
              {formatPrice(service.price)}
            </div>

            {/* Duration and location */}
            <div className="service-details-facts">
              <div className="service-details-fact">
                <Clock3 size={20} />

                <div>
                  <span>Duration</span>
                  <strong>{formatDuration(service.duration)}</strong>
                </div>
              </div>

              <div className="service-details-fact">
                <MapPin size={20} />

                <div>
                  <span>Location</span>
                  <strong>{service.city_district || "Not specified"}</strong>
                </div>
              </div>
            </div>

            {/* Description */}
            <div className="service-details-description">
              <h3>About this service</h3>

              <p>
                {service.description || "No description has been provided."}
              </p>
            </div>

            {/* Service provider */}
            <div className="service-details-vendor">
              <Store size={22} />

              <div>
                <span>Provided by</span>

                <strong>
                  {service.business_name || "Vendor not specified"}
                </strong>
              </div>
            </div>
          </section>
        </div>

        {/* Booking */}
        <section
          className="service-booking-card"
          aria-labelledby="service-booking-heading"
        >
          <div className="service-booking-heading">
            <div className="service-booking-heading-icon">
              <CalendarDays size={24} />
            </div>

            <div>
              <p className="service-booking-eyebrow">Schedule your visit</p>
              <h2 id="service-booking-heading">Book {service.name}</h2>
            </div>
          </div>

          {!available ? (
            <>
              <div className="service-booking-unavailable">
                <AlertCircle size={20} />
                <p>
                  This service is currently unavailable for booking. Please
                  check again later.
                </p>
              </div>
              <div className="service-booking-actions is-comparison-only">
                <DetailComparisonButton
                  listingType="service"
                  listingId={service.service_id}
                  listingName={service.name}
                  listingImage={service.image ?? undefined}
                  className="service-booking-submit"
                />
              </div>
            </>
          ) : (
            <>
              {/* Weekly hours: information only, so it stays collapsed */}
              <details
                className="service-weekly-details"
                onClick={(event) => {
                  // Tapping anywhere inside, except the day rows, closes it.
                  const target = event.target as HTMLElement;
                  const box = event.currentTarget;
                  if (
                    box.open &&
                    !target.closest("summary, .service-weekly li")
                  ) {
                    box.open = false;
                  }
                }}
              >
                <summary>
                  <span>View vendor's weekly availability</span>
                  <ChevronDown size={18} aria-hidden="true" />
                </summary>

                {weeklyHours.loaded ? (
                  <ul className="service-weekly">
                    {WEEKDAY_NAMES.map((name, index) => {
                      const windows = weeklyHours.hours[index];

                      return (
                        <li
                          key={name}
                          className={windows.length === 0 ? "is-closed" : ""}
                        >
                          <span>{name}</span>
                          <strong>
                            {windows.length > 0 ? windows.join(", ") : "Closed"}
                          </strong>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="service-booking-loading">
                    Loading weekly hours…
                  </p>
                )}
              </details>

              <div className="service-booking-layout">
                {/* Step 1: dates and times */}
                <div className="service-booking-main">
                  <div className="service-step-head">
                    <span className="service-step-badge" aria-hidden="true">
                      1
                    </span>
                    <h3 className="service-booking-subheading">
                      Choose dates and times
                    </h3>
                  </div>

                  <details className="service-booking-notice">
                    <summary>
                      <Info size={18} aria-hidden="true" />
                      <span>Important: how your times are reviewed</span>
                      <ChevronDown size={16} aria-hidden="true" />
                    </summary>
                    <p>
                      Each time selected is sent to the service provider as a
                      request for review. They can accept or decline each time
                      separately.
                    </p>
                  </details>

                  <BookingCalendar
                    month={viewMonth}
                    today={today}
                    days={days}
                    selectedCounts={selectedCounts}
                    maxMonthsAhead={MAX_MONTHS_AHEAD}
                    onMonthChange={(month) => setViewMonth(month)}
                    onSelectDate={handleSelectDate}
                    onBlockedDate={showNotice}
                  />
                </div>

                <aside className="service-booking-side">
                  <section
                    className="service-panel"
                    aria-labelledby="service-times-heading"
                  >
                    <h3
                      id="service-times-heading"
                      className="service-panel-title"
                    >
                      Your times
                    </h3>

                    {slotCount === 0 ? (
                      <p className="service-panel-empty">
                        <CalendarDays size={18} aria-hidden="true" />
                        <span>
                          Tap a date on the calendar to pick a time. You can add
                          up to {MAX_DATES} days.
                        </span>
                      </p>
                    ) : (
                      <ul className="service-summary-list">
                        {selectedDates.map((key) => (
                          <li key={key} className="service-summary-day">
                            <div className="service-summary-info">
                              <strong>{formatLongDate(key)}</strong>

                              <ul>
                                {byDate[key].map((entry) => (
                                  <li key={entry.id}>
                                    {formatTime(entry.startMs)} –{" "}
                                    {formatTime(entryEndMs(entry, slotMinutes))}
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <div className="service-summary-side">
                              {hasPrice && (
                                <span>
                                  {formatUGX(
                                    byDate[key].reduce(
                                      (sum, entry) =>
                                        sum + unitPrice * entry.count,
                                      0,
                                    ),
                                  )}
                                </span>
                              )}

                              <button
                                type="button"
                                aria-label={`Edit times on ${formatLongDate(key)}`}
                                onClick={() => handleSelectDate(key)}
                              >
                                <Pencil size={15} aria-hidden="true" />
                              </button>

                              <button
                                type="button"
                                aria-label={`Remove ${formatLongDate(key)}`}
                                onClick={() =>
                                  removeEntries(
                                    byDate[key].map((entry) => entry.id),
                                  )
                                }
                              >
                                <X size={16} aria-hidden="true" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}

                    {slotCount > 0 && (
                      <div
                        className="service-summary-total"
                        data-testid="booking-total"
                      >
                        <div className="service-summary-total-row">
                          <span className="service-summary-total-label">
                            Total
                          </span>
                          {hasPrice && <strong>{formatUGX(totalPrice)}</strong>}
                        </div>
                        <small>
                          {slotCount} {slotCount === 1 ? "session" : "sessions"}{" "}
                          on {selectedDates.length}{" "}
                          {selectedDates.length === 1 ? "day" : "days"}
                        </small>
                      </div>
                    )}

                    {hasPrice && (
                      <p className="service-summary-price-note">
                        {formatUGX(unitPrice)} per {formatDuration(slotMinutes)}{" "}
                        session, set by{" "}
                        {service.business_name || "the provider"}.
                      </p>
                    )}
                  </section>

                  {/* Step 2: the pet (required) */}
                  <PetDetailsForm
                    step={2}
                    pet={pet}
                    errors={petErrors}
                    showErrors={showPetErrors}
                    needsSymptoms={needsHealthDetails}
                    onChange={(next) => {
                      setPet(next);
                      setBookingError("");
                    }}
                  />

                  {/* Step 3: notes (optional, maximum 300 words) */}
                  <section className="service-panel service-booking-field">
                    <div className="service-step-head">
                      <span className="service-step-badge" aria-hidden="true">
                        3
                      </span>
                      <label htmlFor="booking-notes">
                        Notes for the provider <span>(Optional)</span>
                      </label>
                    </div>

                    <textarea
                      id="booking-notes"
                      rows={3}
                      placeholder="Anything the provider should know before your visit..."
                      value={notes}
                      onChange={(event) =>
                        handleNotesChange(event.target.value)
                      }
                    />

                    <small
                      className={
                        notesWordCount >= MAX_NOTES_WORDS ? "is-limit" : ""
                      }
                      aria-live="polite"
                    >
                      {notesWordCount}/{MAX_NOTES_WORDS} words
                    </small>

                    {notesWordCount >= MAX_NOTES_WORDS && (
                      <p className="service-notes-limit" role="alert">
                        <AlertCircle size={15} aria-hidden="true" />
                        {notesCut
                          ? `Your note is at the ${MAX_NOTES_WORDS}-word limit, so the extra words weren't added.`
                          : `You've reached the ${MAX_NOTES_WORDS}-word limit.`}
                      </p>
                    )}
                  </section>

                  {/* Step 4: how to pay (only when the service allows online) */}
                  {onlineAllowed && (
                    <fieldset className="service-panel service-payment">
                      <legend className="service-payment-legend">
                        <span className="service-step-badge" aria-hidden="true">
                          4
                        </span>
                        How would you like to pay?
                      </legend>

                      <label
                        className={`service-payment-option${paymentChoice === "at_visit" ? " is-selected" : ""}`}
                      >
                        <input
                          type="radio"
                          name="booking-payment"
                          value="at_visit"
                          checked={paymentChoice === "at_visit"}
                          onChange={() => choosePayment("at_visit")}
                        />
                        <span>
                          <strong>Pay at your visit</strong>
                          <small>Nothing to pay now.</small>
                        </span>
                      </label>

                      <label
                        className={`service-payment-option${paymentChoice === "online" ? " is-selected" : ""}`}
                      >
                        <input
                          type="radio"
                          name="booking-payment"
                          value="online"
                          checked={paymentChoice === "online"}
                          onChange={() => choosePayment("online")}
                        />
                        <span>
                          <strong>Pay online</strong>
                          <small>
                            After the provider accepts, you pay with mobile
                            money or card before a deadline shown in My
                            Bookings.
                          </small>
                        </span>
                      </label>
                    </fieldset>
                  )}
                </aside>
              </div>

              {/* Booking feedback */}
              {(bookingNotice || droppedNotice) && (
                <div className="service-booking-feedback is-info" role="status">
                  <Info size={18} />
                  <span>{bookingNotice || droppedNotice}</span>
                </div>
              )}

              {bookingError && (
                <div className="service-booking-feedback is-error" role="alert">
                  <AlertCircle size={18} />
                  <span>{bookingError}</span>
                </div>
              )}

              {/* Compare and confirm, right aligned */}
              <div className="service-booking-actions">
                <DetailComparisonButton
                  listingType="service"
                  listingId={service.service_id}
                  listingName={service.name}
                  listingImage={service.image ?? undefined}
                  className="service-booking-submit"
                />

                <button
                  type="button"
                  className={`service-booking-submit${slotCount > 0 && !petReady ? " is-next" : ""}`}
                  onClick={handleCheckoutClick}
                  disabled={slotCount === 0 || bookingLoading || !available}
                >
                  {bookingLoading
                    ? "Submitting booking..."
                    : slotCount > 0 && !petReady
                      ? "Add your pet's details"
                      : "Confirm booking"}
                </button>
              </div>
            </>
          )}
        </section>

        {dialogDate && (
          <BookingDayDialog
            key={dialogDate}
            dateKey={dialogDate}
            state={days[dialogDate]}
            entries={byDate[dialogDate] ?? []}
            slotMinutes={slotMinutes}
            unitPrice={hasPrice ? unitPrice : null}
            remainingSlots={remainingSlots}
            onAdd={addTime}
            onRemove={(id) => removeEntries([id])}
            onClear={() =>
              removeEntries((byDate[dialogDate] ?? []).map((entry) => entry.id))
            }
            onRetry={() => refresh([dialogDate])}
            onClose={handleDialogClose}
          />
        )}

        <ReviewsSection kind="service" targetId={Number(serviceId)} />
      </div>
    </main>
  );
}

export default ServiceDetailsPage;
