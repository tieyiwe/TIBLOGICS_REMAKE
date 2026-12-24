// Social platforms (audience channels, campaign channels, utm_source labels)
// and content languages. Client-safe: no server imports.

export const PLATFORMS = ["linkedin", "x", "facebook", "instagram", "whatsapp"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const LANGUAGES = ["en", "fr", "sw"] as const;
export type Language = (typeof LANGUAGES)[number];
export const LANGUAGE_LABEL: Record<Language, string> = { en: "English", fr: "French", sw: "Swahili" };

export interface PlatformInfo {
  id: Platform;
  label: string;
  color: string;
}

export const PLATFORM_INFO: Record<Platform, PlatformInfo> = {
  linkedin: { id: "linkedin", label: "LinkedIn", color: "#0A66C2" },
  x: { id: "x", label: "X", color: "#0D1B2A" },
  facebook: { id: "facebook", label: "Facebook", color: "#1877F2" },
  instagram: { id: "instagram", label: "Instagram", color: "#C13584" },
  whatsapp: { id: "whatsapp", label: "WhatsApp Status", color: "#25D366" },
};

export function isPlatform(v: unknown): v is Platform {
  return typeof v === "string" && (PLATFORMS as readonly string[]).includes(v);
}
export function isLanguage(v: unknown): v is Language {
  return typeof v === "string" && (LANGUAGES as readonly string[]).includes(v);
}
