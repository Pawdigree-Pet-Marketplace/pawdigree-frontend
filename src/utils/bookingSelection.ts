// What a customer has chosen so far: one entry per booked time, plus the one
// pet and notes for the booking. Saved so a refresh or a login trip loses nothing.

import { createPet, type PetDetails } from "./bookingPetDetails";
import { toDateKey } from "./bookingSchedule";

export interface BookingEntry {
  // Local id. Never sent.
  id: string;
  dateKey: string;
  startMs: number;
  // Back-to-back sessions starting at startMs.
  count: number;
}

let entryCounter = 0;

export function createEntry(input: Omit<BookingEntry, "id" | "dateKey">): BookingEntry {
  entryCounter += 1;

  return {
    ...input,
    id: `entry-${entryCounter}`,
    dateKey: toDateKey(new Date(input.startMs)),
  };
}

export function entryEndMs(entry: BookingEntry, slotMinutes: number): number {
  return entry.startMs + entry.count * slotMinutes * 60_000;
}

/** Start time of every session in the entry. */
export function entrySlotStarts(entry: BookingEntry, slotMinutes: number): number[] {
  return Array.from(
    { length: entry.count },
    (_, index) => entry.startMs + index * slotMinutes * 60_000,
  );
}

export function entriesByDate(entries: BookingEntry[]): Record<string, BookingEntry[]> {
  const grouped: Record<string, BookingEntry[]> = {};

  [...entries]
    .sort((a, b) => a.startMs - b.startMs)
    .forEach((entry) => {
      (grouped[entry.dateKey] ??= []).push(entry);
    });

  return grouped;
}

/* ------------------------------------------------------------------ */
/* Draft saved in this browser tab                                     */
/* ------------------------------------------------------------------ */

export interface SelectionDraft {
  entries: BookingEntry[];
  pet: PetDetails;
  notes: string;
  month: string;
}

interface StoredDraft {
  v: 3;
  month: string;
  notes: string;
  pet: Partial<PetDetails>;
  entries: { startMs: number; count: number }[];
}

const draftKey = (serviceId: string | undefined) =>
  `pawdigree:booking-draft:v3:${serviceId ?? ""}`;

function petIsEmpty(pet: PetDetails): boolean {
  return !pet.name.trim() && !pet.type && !pet.breed.trim() && !pet.ageValue.trim() && !pet.symptoms.trim();
}

export function saveSelectionDraft(serviceId: string | undefined, draft: SelectionDraft): void {
  try {
    if (draft.entries.length === 0 && !draft.notes.trim() && petIsEmpty(draft.pet)) {
      sessionStorage.removeItem(draftKey(serviceId));
      return;
    }

    const stored: StoredDraft = {
      v: 3,
      month: draft.month,
      notes: draft.notes,
      pet: draft.pet,
      entries: draft.entries.map((entry) => ({ startMs: entry.startMs, count: entry.count })),
    };

    sessionStorage.setItem(draftKey(serviceId), JSON.stringify(stored));
  } catch {
    // Storage can be blocked; the page still works, it just can't remember.
  }
}

/** Saved choices, with any time that has already passed left out. */
export function loadSelectionDraft(
  serviceId: string | undefined,
  nowMs: number = Date.now(),
): SelectionDraft | null {
  try {
    const raw = sessionStorage.getItem(draftKey(serviceId));
    if (!raw) return null;

    const data = JSON.parse(raw) as Partial<StoredDraft>;
    if (!data || data.v !== 3 || !Array.isArray(data.entries)) return null;

    const entries = data.entries
      .filter(
        (item) =>
          Number.isFinite(item?.startMs) &&
          item.startMs > nowMs &&
          Number.isInteger(item.count) &&
          item.count >= 1,
      )
      .map((item) => createEntry({ startMs: item.startMs, count: item.count }));

    const notes = typeof data.notes === "string" ? data.notes : "";
    const pet = createPet(data.pet && typeof data.pet === "object" ? data.pet : {});

    if (entries.length === 0 && !notes.trim() && petIsEmpty(pet)) return null;

    return {
      entries,
      pet,
      notes,
      month: typeof data.month === "string" ? data.month : "",
    };
  } catch {
    return null;
  }
}

export function clearSelectionDraft(serviceId: string | undefined): void {
  try {
    sessionStorage.removeItem(draftKey(serviceId));
  } catch {
    // Nothing to clear.
  }
}