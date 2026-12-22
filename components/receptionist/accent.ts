/** The chat's colour, and white or dark writing on it (whichever reads better). */
export const DEFAULT_ACCENT = "#0F2A4A";

export function accentOf(color?: string | null): { bg: string; ink: string } {
  const bg = /^#[0-9a-fA-F]{6}$/.test(color ?? "") ? (color as string) : DEFAULT_ACCENT;
  const n = parseInt(bg.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return { bg, ink: 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.36 ? "#0D1B2A" : "#FFFFFF" };
}
