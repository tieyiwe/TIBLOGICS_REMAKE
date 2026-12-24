// Request bodies written to the database: only the model's own editable
// fields pass (never ids, creation or system dates). The Prisma enum of
// scalar fields is the list, so a new column is editable without a change
// here. Prisma still checks each value's type; callers turn a bad value
// into a 400.

const SYSTEM = new Set(["id", "createdAt", "updatedAt", "transferredAt"]);

export function writable(fields: Record<string, string>, body: unknown): Record<string, unknown> | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const allowed = new Set(Object.values(fields));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(body as Record<string, unknown>)) {
    if (allowed.has(k) && !SYSTEM.has(k)) out[k] = v;
  }
  return out;
}
