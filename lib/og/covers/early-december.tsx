import { CYAN, ORANGE, accent, byline, frame, stars, words } from "./october-feature";

// Covers for the early December 2026 AI Times articles
// (lib/blog/content/curated-early-december.ts), in the same drawn style.
// Rendered once to public/covers/*.png; kept here to redraw.

// ── Data centers in space: Earth's curve, solar-winged compute satellites,
// laser links between them ─────────────────────────────────────────────────
export function spaceDatacentersCover() {
  const sat = (x: number, y: number, s: number, k: string) => (
    <g key={k} transform={`translate(${x} ${y}) scale(${s})`}>
      {/* solar wings */}
      <rect x="-190" y="-34" width="130" height="68" rx="6" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="3" />
      <rect x="60" y="-34" width="130" height="68" rx="6" fill="#1D4ED8" stroke="#93C5FD" strokeWidth="3" />
      {[0, 1, 2, 3].map((i) => <line key={`a${i}`} x1={-190 + i * 32 + 32} y1="-34" x2={-190 + i * 32 + 32} y2="34" stroke="#93C5FD" strokeWidth="2" opacity="0.6" />)}
      {[0, 1, 2, 3].map((i) => <line key={`b${i}`} x1={60 + i * 32 + 32} y1="-34" x2={60 + i * 32 + 32} y2="34" stroke="#93C5FD" strokeWidth="2" opacity="0.6" />)}
      <rect x="-60" y="-6" width="120" height="12" fill="#94A3B8" />
      {/* the compute rack */}
      <rect x="-48" y="-62" width="96" height="124" rx="10" fill="#0F172A" stroke="#E2E8F0" strokeWidth="4" />
      {[0, 1, 2, 3, 4].map((i) => <rect key={`r${i}`} x="-36" y={-50 + i * 22} width="72" height="14" rx="3" fill={i === 2 ? ORANGE : "#334155"} />)}
      {/* radiator fin */}
      <rect x="-14" y="62" width="28" height="70" rx="4" fill="#CBD5E1" />
    </g>
  );
  return frame(
    "linear-gradient(170deg, #02030A 0%, #07122B 55%, #0B2A4A 100%)",
    <g>
      {stars(73, 160, 0.7)}
      <defs>
        <radialGradient id="earthGlow" cx="0.5" cy="0" r="0.6">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="earth" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E5AA8" />
          <stop offset="100%" stopColor="#0B2545" />
        </linearGradient>
      </defs>
      {/* Earth's limb at the bottom right */}
      <ellipse cx="1250" cy="1500" rx="900" ry="760" fill="url(#earthGlow)" />
      <ellipse cx="1250" cy="1520" rx="820" ry="720" fill="url(#earth)" />
      <path d="M 640 880 C 820 820 1000 800 1180 806" stroke="#4ADE80" strokeWidth="18" fill="none" opacity="0.35" strokeLinecap="round" />
      {/* laser links */}
      <line x1="1010" y1="300" x2="1360" y2="210" stroke={CYAN} strokeWidth="4" strokeDasharray="14 10" opacity="0.9" />
      <line x1="1360" y1="210" x2="1420" y2="520" stroke={CYAN} strokeWidth="4" strokeDasharray="14 10" opacity="0.9" />
      <line x1="1010" y1="300" x2="1420" y2="520" stroke={CYAN} strokeWidth="3" strokeDasharray="10 12" opacity="0.5" />
      {sat(1010, 300, 0.9, "s1")}
      {sat(1360, 210, 0.62, "s2")}
      {sat(1420, 520, 0.75, "s3")}
      {/* the sun's light */}
      <circle cx="1540" cy="70" r="46" fill="#FDE68A" />
    </g>,
    <>
      {words("AI TIMES · ADVANCED TECH", "Data centers in space", accent("Nvidia, SpaceX, Google and China are putting |AI chips in orbit|"), ["Orbit", "Solar", "GPUs"], { width: 760, size: 92 })}
      {byline()}
    </>,
  );
}

// ── Encryption and AI: a padlock with hairline cracks, a steady new lock ───
export function encryptionAiCover() {
  return frame(
    "linear-gradient(160deg, #05070D 0%, #0E1424 55%, #1A2240 100%)",
    <g>
      {stars(19, 60, 0.5)}
      <defs>
        <radialGradient id="lockGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="1180" cy="460" r="420" fill="url(#lockGlow)" />
      {/* the old lock, with cracks */}
      <g transform="translate(1110 470)">
        <path d="M-110 -40 L -110 -130 C -110 -230 110 -230 110 -130 L 110 -40" fill="none" stroke="#CBD5E1" strokeWidth="40" strokeLinecap="round" />
        <rect x="-170" y="-50" width="340" height="270" rx="34" fill="#E2E8F0" />
        <circle cx="0" cy="60" r="34" fill="#1E293B" />
        <rect x="-12" y="70" width="24" height="76" rx="8" fill="#1E293B" />
        <path d="M -60 -50 L -30 20 L -70 70 L -40 140" fill="none" stroke="#EF4444" strokeWidth="6" strokeLinejoin="round" />
        <path d="M 80 -50 L 60 0 L 100 40" fill="none" stroke="#EF4444" strokeWidth="5" strokeLinejoin="round" />
      </g>
      {/* AI pattern scanning it */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <line key={i} x1="820" y1={250 + i * 70} x2="930" y2={250 + i * 70} stroke={CYAN} strokeWidth="4" opacity={0.25 + i * 0.1} strokeDasharray="8 8" />
      ))}
      {/* the new, quantum-safe lock */}
      <g transform="translate(1430 640) scale(0.55)">
        <path d="M-110 -40 L -110 -130 C -110 -230 110 -230 110 -130 L 110 -40" fill="none" stroke="#4ADE80" strokeWidth="40" strokeLinecap="round" />
        <rect x="-170" y="-50" width="340" height="270" rx="34" fill="#16A34A" />
        <path d="M-60 80 L -15 125 L 70 30" fill="none" stroke="#FFFFFF" strokeWidth="26" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    </g>,
    <>
      {words("AI TIMES · CYBERSECURITY", "Is encryption cooked?", accent("AI found cracks in the math. |What it means| and what to do now"), ["NSA", "Anthropic", "OpenAI"], { width: 760, size: 96 })}
      {byline()}
    </>,
  );
}

export const EARLY_DECEMBER_COVERS = {
  "space-datacenters": spaceDatacentersCover,
  "encryption-ai": encryptionAiCover,
} as const;
