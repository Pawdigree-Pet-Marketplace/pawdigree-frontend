// Pet details a customer gives when booking a service, so the provider knows
// what to prepare for. One pet per booking. Vet-type services also ask for
// signs and symptoms.

export const PET_TYPES = [
  { value: "dog", label: "Dog" },
  { value: "cat", label: "Cat" },
  { value: "rabbit", label: "Rabbit" },
  { value: "bird", label: "Bird" },
  { value: "fish", label: "Fish" },
  { value: "other", label: "Other" },
] as const;

export const MAX_SYMPTOM_WORDS = 300;

export type AgeUnit = "years" | "months";

export interface PetDetails {
  name: string;
  type: string;
  breed: string;
  ageValue: string;
  ageUnit: AgeUnit;
  symptoms: string;
}

export type PetDetailsErrors = Partial<Record<"type" | "age" | "symptoms", string>>;

/** The pet fields of the booking request (flat, as the backend expects). */
export interface PetBookingFields {
  pet_type: string;
  pet_name?: string;
  pet_breed?: string;
  pet_age_months?: number;
  symptoms?: string;
}

export function createPet(partial: Partial<PetDetails> = {}): PetDetails {
  return {
    name: "",
    type: "",
    breed: "",
    ageValue: "",
    ageUnit: "years",
    symptoms: "",
    ...partial,
  };
}

// The service API sends `requires_health_details` (set on the category). The
// pattern below is only a fallback for older responses without it.
const VET_PATTERN =
  /vet|clinic|medical|health|treatment|vaccin|check-?up|surgery|deworm|consult|diagnos/i;

export function isVetService(service: {
  category_name?: string | null;
  service_type?: string | null;
  requires_health_details?: boolean;
}): boolean {
  if (typeof service.requires_health_details === "boolean") {
    return service.requires_health_details;
  }

  return VET_PATTERN.test(`${service.category_name ?? ""} ${service.service_type ?? ""}`);
}

export function countSymptomWords(value: string): number {
  return value.trim() ? value.trim().split(/\s+/).length : 0;
}

/** Age as whole months, or null when it is empty or not a usable number. */
export function ageInMonths(pet: PetDetails): number | null {
  const value = Number(pet.ageValue);

  if (!pet.ageValue.trim() || !Number.isFinite(value) || value <= 0) return null;

  return Math.round(pet.ageUnit === "years" ? value * 12 : value);
}

function formatAge(pet: PetDetails): string {
  const value = Number(pet.ageValue);
  const unit = pet.ageUnit === "years" ? "year" : "month";

  return `${pet.ageValue.trim()} ${unit}${value === 1 ? "" : "s"}`;
}

export function validatePet(pet: PetDetails, needsSymptoms: boolean): PetDetailsErrors {
  const errors: PetDetailsErrors = {};

  if (!pet.type) errors.type = "Choose your pet's type.";

  const months = ageInMonths(pet);

  if (months === null) {
    errors.age = "Enter your pet's age. Use months for young pets.";
  } else if (months > 600) {
    errors.age = "Please check your pet's age.";
  }

  if (needsSymptoms && !pet.symptoms.trim()) {
    errors.symptoms = "Describe the signs and symptoms so the provider can prepare.";
  }

  return errors;
}

export function hasPetErrors(errors: PetDetailsErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** Flat pet fields for the booking request. Empty optional fields are left out. */
export function petToBookingFields(pet: PetDetails, needsSymptoms: boolean): PetBookingFields {
  const months = ageInMonths(pet);

  return {
    pet_type: pet.type,
    ...(pet.name.trim() && { pet_name: pet.name.trim() }),
    ...(pet.breed.trim() && { pet_breed: pet.breed.trim() }),
    ...(months !== null && { pet_age_months: months }),
    ...(needsSymptoms && pet.symptoms.trim() && { symptoms: pet.symptoms.trim() }),
  };
}

/**
 * The same details as readable text at the top of the booking notes. Keep it
 * on until the pet fields show up on the booking lists, then set it to false.
 */
export const SEND_PET_DETAILS_IN_NOTES = true;

function describePet(pet: PetDetails): string {
  const typeLabel = PET_TYPES.find((option) => option.value === pet.type)?.label ?? pet.type;
  const descriptor = [
    typeLabel,
    pet.breed.trim(),
    ageInMonths(pet) !== null ? formatAge(pet) : "",
  ]
    .filter(Boolean)
    .join(", ");

  return pet.name.trim() ? `${pet.name.trim()} (${descriptor})` : descriptor;
}

export function petToNotes(pet: PetDetails, needsSymptoms: boolean, notes: string): string {
  const lines = [`Pet: ${describePet(pet)}`];

  if (needsSymptoms && pet.symptoms.trim()) {
    lines.push(`Signs and symptoms: ${pet.symptoms.trim()}`);
  }

  const body = lines.join("\n");
  return notes.trim() ? `${body}\n\nNotes: ${notes.trim()}` : body;
}