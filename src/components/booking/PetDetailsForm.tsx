import { useState } from "react";

import {
  countSymptomWords,
  MAX_SYMPTOM_WORDS,
  PET_TYPES,
  type AgeUnit,
  type PetDetails,
  type PetDetailsErrors,
} from "../../utils/bookingPetDetails";

interface PetDetailsFormProps {
  pet: PetDetails;
  // What is still missing, worked out live by the page.
  errors: PetDetailsErrors;
  // Show every error now (for example after "Add your pet's details" is pressed).
  showErrors: boolean;
  // Vet-type services also ask for signs and symptoms.
  needsSymptoms: boolean;
  step?: number;
  onChange: (pet: PetDetails) => void;
}

export function PetDetailsForm({
  pet,
  errors,
  showErrors,
  needsSymptoms,
  step,
  onChange,
}: PetDetailsFormProps) {
  // A field's error appears once the customer has left it, or when forced.
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const shown = (key: "type" | "age" | "symptoms") =>
    showErrors || touched[key] ? errors[key] : undefined;
  const touch = (key: string) =>
    setTouched((prev) => ({ ...prev, [key]: true }));

  function update(patch: Partial<PetDetails>) {
    onChange({ ...pet, ...patch });
  }

  // Keep symptoms inside the word limit, the same way the notes field does.
  function setSymptoms(text: string) {
    const words = text.trim().split(/\s+/).filter(Boolean);

    update({
      symptoms:
        words.length > MAX_SYMPTOM_WORDS
          ? words.slice(0, MAX_SYMPTOM_WORDS).join(" ")
          : text,
    });
  }

  return (
    <section
      id="booking-pet-details"
      className="service-pet"
      aria-labelledby="service-pet-heading"
    >
      <div className="service-pet-heading">
        {step !== undefined && (
          <span className="service-step-badge" aria-hidden="true">
            {step}
          </span>
        )}

        <div>
          <h3 id="service-pet-heading" className="service-booking-subheading">
            About your pet
          </h3>
          <p>Required so the provider can prepare.</p>
        </div>
      </div>

      <div className="service-pet-grid">
        <div className="service-pet-field">
          <label htmlFor="pet-name">
            Pet name <span className="service-pet-optional">(Optional)</span>
          </label>
          <input
            id="pet-name"
            type="text"
            maxLength={60}
            autoComplete="off"
            placeholder="e.g. Max"
            value={pet.name}
            onChange={(event) => update({ name: event.target.value })}
          />
        </div>

        <div className="service-pet-field">
          <label htmlFor="pet-type" className="is-required">
            Pet type
          </label>
          <select
            id="pet-type"
            value={pet.type}
            aria-invalid={Boolean(shown("type"))}
            aria-describedby={shown("type") ? "pet-type-error" : undefined}
            onBlur={() => touch("type")}
            onChange={(event) => update({ type: event.target.value })}
          >
            <option value="">Select type</option>
            {PET_TYPES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {shown("type") && (
            <small
              id="pet-type-error"
              className="service-pet-error"
              role="alert"
            >
              {shown("type")}
            </small>
          )}
        </div>

        <div className="service-pet-field">
          <label htmlFor="pet-breed">
            Breed <span className="service-pet-optional">(Optional)</span>
          </label>
          <input
            id="pet-breed"
            type="text"
            maxLength={80}
            autoComplete="off"
            placeholder="e.g. Labrador, or Local breed"
            value={pet.breed}
            onChange={(event) => update({ breed: event.target.value })}
          />
        </div>

        <div className="service-pet-field">
          <label htmlFor="pet-age" className="is-required">
            Age
          </label>
          <div className="service-pet-age">
            <input
              id="pet-age"
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              placeholder="e.g. 2"
              value={pet.ageValue}
              aria-invalid={Boolean(shown("age"))}
              aria-describedby={shown("age") ? "pet-age-error" : undefined}
              onBlur={() => touch("age")}
              onChange={(event) => update({ ageValue: event.target.value })}
            />
            <select
              aria-label="Age unit"
              value={pet.ageUnit}
              onChange={(event) =>
                update({ ageUnit: event.target.value as AgeUnit })
              }
            >
              <option value="years">Years</option>
              <option value="months">Months</option>
            </select>
          </div>
          {shown("age") && (
            <small
              id="pet-age-error"
              className="service-pet-error"
              role="alert"
            >
              {shown("age")}
            </small>
          )}
        </div>
      </div>

      {needsSymptoms && (
        <div className="service-pet-field service-pet-symptoms">
          <label htmlFor="pet-symptoms" className="is-required">
            Signs and symptoms
          </label>
          <textarea
            id="pet-symptoms"
            rows={3}
            placeholder="What have you noticed, and for how long? e.g. not eating for 2 days, limping on the left leg"
            value={pet.symptoms}
            aria-invalid={Boolean(shown("symptoms"))}
            aria-describedby={
              shown("symptoms") ? "pet-symptoms-error" : undefined
            }
            onBlur={() => touch("symptoms")}
            onChange={(event) => setSymptoms(event.target.value)}
          />
          <div className="service-pet-symptoms-foot">
            {shown("symptoms") ? (
              <small
                id="pet-symptoms-error"
                className="service-pet-error"
                role="alert"
              >
                {shown("symptoms")}
              </small>
            ) : (
              <span />
            )}
            <small aria-live="polite">
              {countSymptomWords(pet.symptoms)}/{MAX_SYMPTOM_WORDS} words
            </small>
          </div>
        </div>
      )}
    </section>
  );
}
