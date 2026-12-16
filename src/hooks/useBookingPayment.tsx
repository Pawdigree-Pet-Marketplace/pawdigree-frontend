import { useCallback } from "react";
import { useFeedback } from "../components/feedback";
import {
  startBookingPayment,
  type BookingPaymentMethod,
} from "../services/bookings/bookingPaymentApi";
import "./bookingPayment.css";

const METHODS: { code: BookingPaymentMethod; label: string; hint: string }[] = [
  { code: "mtn_momo", label: "MTN MoMo", hint: "Pay with your MTN number" },
  {
    code: "airtel_money",
    label: "Airtel Money",
    hint: "Pay with your Airtel number",
  },
  { code: "card", label: "Card", hint: "Pay with a Visa or Mastercard" },
];

/**
 * Returns a function that asks the customer how they want to pay, starts the
 * payment and sends them to the payment page. Errors from the server, such as
 * a missed deadline, are shown in a popup.
 */
export function useBookingPayment() {
  const feedback = useFeedback();

  return useCallback(
    (bookingId: number) => {
      async function choose(method: BookingPaymentMethod) {
        feedback.setModalBusy(true);
        try {
          const payment = await startBookingPayment(bookingId, method);
          if (!payment.payment_url) {
            throw new Error(
              "The payment page is not available yet. Please try again.",
            );
          }
          // Keep the dialog busy: the browser is leaving this page.
          window.location.assign(payment.payment_url);
        } catch (error) {
          feedback.setModalBusy(false);
          feedback.closeModal();
          void feedback.alert({
            title: "Payment could not start",
            description:
              error instanceof Error
                ? error.message
                : "We couldn't start the payment. Please try again.",
            variant: "error",
          });
        }
      }

      feedback.openModal({
        title: "How would you like to pay?",
        description: `Booking #${bookingId}. You'll finish the payment on the next page.`,
        content: (
          <div className="booking-pay-methods">
            {METHODS.map((method) => (
              <button
                key={method.code}
                type="button"
                className="booking-pay-method"
                onClick={() => void choose(method.code)}
              >
                <strong>{method.label}</strong>
                <span>{method.hint}</span>
              </button>
            ))}
          </div>
        ),
      });
    },
    [feedback],
  );
}
