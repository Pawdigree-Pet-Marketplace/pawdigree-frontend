/** 24 -> "2 years", 18 -> "1 year 6 months", 6 -> "6 months". */
export function formatAgeMonths(months: number | null | undefined): string {
  if (!months || months <= 0) return "";

  const years = Math.floor(months / 12);
  const rest = months % 12;
  const parts: string[] = [];

  if (years > 0) parts.push(`${years} ${years === 1 ? "year" : "years"}`);
  if (rest > 0) parts.push(`${rest} ${rest === 1 ? "month" : "months"}`);

  return parts.join(" ");
}