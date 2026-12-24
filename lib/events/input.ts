/** What is wrong with an event sent by the admin form, or null. */
export function eventInputError(b: Record<string, unknown>, creating: boolean): string | null {
  const str = (k: string, max: number) => b[k] == null || (typeof b[k] === "string" && (b[k] as string).length <= max);
  const int = (k: string) => b[k] == null || (Number.isInteger(b[k]) && (b[k] as number) >= 0 && (b[k] as number) <= 100_000_000);
  if ((creating || "title" in b) && (typeof b.title !== "string" || !b.title.trim() || b.title.length > 300)) return "A title is required.";
  for (const [k, max] of [["description", 20_000], ["content", 200_000], ["type", 40], ["currency", 8], ["location", 300], ["timezone", 64], ["timeSlot", 200], ["coverImage", 2048], ["stripePaymentLink", 2048], ["zoomLink", 2048]] as const)
    if (!str(k, max)) return `Invalid ${k}.`;
  // Null is not a value for these columns.
  if (!creating) for (const k of ["description", "type", "price", "currency", "location", "timezone", "tags"]) if (k in b && b[k] === null) return `Invalid ${k}.`;
  for (const k of ["price", "capacity", "spots"]) if (!int(k)) return `Invalid ${k}.`;
  for (const k of ["featured", "published", "registrationOpen"]) if (k in b && typeof b[k] !== "boolean") return `Invalid ${k}.`;
  if (b.tags != null && !(Array.isArray(b.tags) && b.tags.length <= 50 && b.tags.every((t) => typeof t === "string"))) return "Invalid tags.";
  // Emailed to participants as a button, so only a web address.
  for (const k of ["zoomLink", "stripePaymentLink"]) if (b[k] && !/^https?:\/\//i.test(String(b[k]))) return "Links must start with https://";
  for (const k of ["date", "endDate"]) if (b[k] && Number.isNaN(new Date(String(b[k])).getTime())) return "Invalid date.";
  return null;
}
