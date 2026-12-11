import { startPayment } from "./paymentApi";

export async function startPaymentAndRedirect(
  orderId: number,
  methodCode: string,
  navigateTo: (path: string) => void,
): Promise<void> {
  const result = await startPayment(orderId, methodCode);
  if (result.order !== orderId) {
    throw new Error(
      "The payment returned by the backend does not match this order.",
    );
  }
  if (!result.payment_url.trim()) {
    throw new Error("The backend did not return a payment URL.");
  }

  let paymentUrl: URL;
  try {
    paymentUrl = new URL(result.payment_url, window.location.origin);
  } catch {
    throw new Error("The backend returned an invalid payment URL.");
  }
  if (paymentUrl.protocol !== "http:" && paymentUrl.protocol !== "https:") {
    throw new Error("The backend returned an unsupported payment URL.");
  }

  if (!result.gateway_reference.trim()) {
    throw new Error("The backend did not return a payment reference.");
  }

  if (paymentUrl.origin === window.location.origin) {
    navigateTo(`${paymentUrl.pathname}${paymentUrl.search}${paymentUrl.hash}`);
  } else {
    window.location.assign(paymentUrl.toString());
  }
}
