import { createHash, randomBytes } from "crypto";
import { SITE } from "./config";

// A check's private link: 32 random bytes in base64url (43 characters). Only
// its sha256 is stored, so the database alone cannot open a result.

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const looksLikeToken = (t: unknown): t is string => typeof t === "string" && /^[A-Za-z0-9_-]{43}$/.test(t);

export const resultPath = (token: string) => `/tools/ai-answers/r/${token}`;
export const resultLink = (token: string) => `${SITE()}${resultPath(token)}`;

/** Visitor addresses are kept only as a keyed hash. */
export const hashIp = (ip: string) =>
  createHash("sha256").update(`${process.env.NEXTAUTH_SECRET ?? ""}:answers:${ip}`).digest("hex").slice(0, 32);
