// The message an admin sees for a failed action: the app's own messages pass
// through ("This lead has no email"), database and network internals do not
// (they go to the server log instead).

const INTERNAL = /prisma|invalid `|database|column|relation|constraint|ECONN|ETIMEDOUT|ENOTFOUND|fetch failed|socket|at \S+ \(/i;

export function safeErrorMessage(err: unknown, fallback: string, where: string): string {
  const msg = err instanceof Error ? err.message : "";
  if (!msg || INTERNAL.test(msg) || msg.length > 300) {
    console.error(`[${where}]`, err instanceof Error ? err.message : err);
    return fallback;
  }
  return msg;
}
