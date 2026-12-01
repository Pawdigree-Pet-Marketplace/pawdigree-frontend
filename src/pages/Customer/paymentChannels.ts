export const DEMO_PAYMENT_CHANNELS = [
  { value: "credit_debit_card", label: "Credit/Debit Card" },
  { value: "mtn_mobile_money", label: "MTN Mobile Money" },
  { value: "airtel_money", label: "Airtel Money" },
] as const;

export type DemoPaymentChannel =
  (typeof DEMO_PAYMENT_CHANNELS)[number]["value"];

export function isDemoPaymentChannel(
  value: string | null,
): value is DemoPaymentChannel {
  return DEMO_PAYMENT_CHANNELS.some((channel) => channel.value === value);
}

export function getDemoPaymentChannelLabel(
  value: string | null,
): string | null {
  return (
    DEMO_PAYMENT_CHANNELS.find((channel) => channel.value === value)?.label ??
    null
  );
}
