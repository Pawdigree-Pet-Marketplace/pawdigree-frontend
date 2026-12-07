import { PawPrint } from "lucide-react";
import { formatAgeMonths } from "../../utils/petAge";

import "./VendorBookingPet.css";

/** The pet fields on a booking, as the vendor, customer and admin lists return them. */
export interface BookingPetFields {
  pet_type?: string | null;
  pet_name?: string | null;
  pet_breed?: string | null;
  pet_age_months?: number | null;
  symptoms?: string | null;
}

const TYPE_LABELS: Record<string, string> = {
  dog: "Dog",
  cat: "Cat",
  rabbit: "Rabbit",
  bird: "Bird",
  fish: "Fish",
  other: "Other",
};

/**
 * The pet on one booking. Drop it into each booking card on the vendor
 * bookings page: <VendorBookingPet booking={booking} />.
 * Older bookings have no pet details, so it renders nothing for them.
 */
export default function VendorBookingPet({
  booking,
}: {
  booking: BookingPetFields;
}) {
  if (!booking.pet_type) return null;

  const facts = [
    TYPE_LABELS[booking.pet_type] ?? booking.pet_type,
    booking.pet_breed,
    formatAgeMonths(booking.pet_age_months),
  ].filter(Boolean);

  return (
    <section className="vendor-booking-pet" aria-label="Pet for this booking">
      <span className="vendor-booking-pet-icon" aria-hidden="true">
        <PawPrint size={17} />
      </span>

      <div>
        <strong>{booking.pet_name?.trim() || "Pet"}</strong>
        <span>{facts.join(" · ")}</span>

        {booking.symptoms?.trim() && (
          <p>
            <b>Signs and symptoms:</b> {booking.symptoms.trim()}
          </p>
        )}
      </div>
    </section>
  );
}
