/**
 * The JSON object a request carries, or `{}`. An empty, broken or non-object
 * body (null, a list, a number) used to throw while being unpacked and answer
 * 500; as an empty object it reaches the route's own "field required" checks.
 */
export async function readBody<T extends object = Record<string, unknown>>(req: Request): Promise<Partial<T>> {
  const v: unknown = await req.json().catch(() => null);
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Partial<T>) : {};
}

/** readBody for handlers that check each field themselves: typed like `req.json()`. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const jsonObject = (req: Request): Promise<any> => readBody(req);
