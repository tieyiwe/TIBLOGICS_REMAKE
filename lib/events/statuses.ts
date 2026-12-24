/** Every status a registration can have (EventRegistration.status is free text). */
export const REGISTRATION_STATUSES = ["pending", "paid", "confirmed", "waitlisted", "cancelled", "refunded"] as const;
export const isRegistrationStatus = (v: unknown): v is string => typeof v === "string" && (REGISTRATION_STATUSES as readonly string[]).includes(v);

/**
 * Registrations holding a seat: paid, or confirmed by hand. One list for seats
 * left, messages and reminders, so confirming a paid person in admin does not
 * free their seat or stop their emails.
 */
export const SEAT_STATUSES = ["paid", "confirmed"];
