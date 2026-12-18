import { CYAN, ORANGE, accent, byline, frame, seeded, stars, words } from "./october-feature";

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

// Chip shown over the art (absolute, in the text layer)
const chip = (t: string, x: number, y: number, bg = "#FFFFFF", fg = "#0F172A", size = 28) => (
  <div key={t} style={{ position: "absolute", left: x, top: y, display: "flex", padding: "10px 20px", borderRadius: 22, background: bg, color: fg, fontSize: size, fontWeight: 700 }}>
    {t}
  </div>
);

// ── Cyber Week: a shopping bag with an AI agent chat bubble ───────────────
export function cyberWeekAgentsCover() {
  return frame(
    "linear-gradient(160deg, #0A0614 0%, #1E0B33 55%, #3B0F4A 100%)",
    <g>
      {stars(41, 70, 0.6)}
      <defs>
        <radialGradient id="bagGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor={ORANGE} stopOpacity="0.45" />
          <stop offset="100%" stopColor={ORANGE} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="1200" cy="500" r="420" fill="url(#bagGlow)" />
      {/* bag */}
      <path d="M1110 330 C1110 250 1290 250 1290 330" fill="none" stroke="#FDE68A" strokeWidth="26" strokeLinecap="round" />
      <rect x="1030" y="330" width="340" height="380" rx="30" fill={ORANGE} />
      <rect x="1030" y="330" width="340" height="60" rx="30" fill="#FB923C" />
      {/* agent bubble */}
      <rect x="1300" y="170" width="230" height="130" rx="34" fill="#FFFFFF" />
      <path d="M1340 300 L1320 350 L1390 300 Z" fill="#FFFFFF" />
      <circle cx="1370" cy="235" r="14" fill="#7C3AED" />
      <circle cx="1415" cy="235" r="14" fill="#7C3AED" />
      <circle cx="1460" cy="235" r="14" fill="#7C3AED" />
      {/* cursor sparks */}
      {[[930, 260], [960, 720], [1470, 640]].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y - 26} L${x + 8} ${y - 8} L${x + 26} ${y} L${x + 8} ${y + 8} L${x} ${y + 26} L${x - 8} ${y + 8} L${x - 26} ${y} L${x - 8} ${y - 8} Z`} fill={CYAN} />
      ))}
    </g>,
    <>
      {chip("AI picks", 1120, 500, "#FFFFFF", "#7C2D12", 34)}
      {words("AI TIMES · AI & BUSINESS", "AI agents went shopping", accent("Cyber Week: |$77.5 billion| in online sales influenced by AI"), ["Cyber Week", "Agents", "Retail"], { width: 780, size: 92 })}
      {byline()}
    </>,
  );
}

// ── Google AI Search: a search bar, an AI answer card and a click chart ──
export function googleAiSearchCover() {
  const bars = [120, 170, 150, 230, 290, 360];
  return frame(
    "linear-gradient(160deg, #04101F 0%, #0B2140 55%, #12305A 100%)",
    <g>
      {stars(7, 40, 0.5)}
      {/* search bar */}
      <rect x="930" y="170" width="600" height="96" rx="48" fill="#FFFFFF" />
      <circle cx="990" cy="218" r="20" fill="none" stroke="#64748B" strokeWidth="6" />
      <line x1="1004" y1="232" x2="1020" y2="248" stroke="#64748B" strokeWidth="6" strokeLinecap="round" />
      <rect x="1040" y="206" width="300" height="22" rx="11" fill="#CBD5E1" />
      {/* AI answer card */}
      <rect x="930" y="300" width="600" height="250" rx="28" fill="#0F172A" stroke="#334155" strokeWidth="3" />
      <path d="M975 345 L985 370 L1010 380 L985 390 L975 415 L965 390 L940 380 L965 370 Z" fill={CYAN} />
      {[0, 1, 2].map((i) => <rect key={i} x="1030" y={350 + i * 40} width={i === 2 ? 280 : 440} height="18" rx="9" fill="#334155" />)}
      {/* clicks chart */}
      {bars.map((h, i) => <rect key={i} x={960 + i * 92} y={820 - h * 0.6} width="60" height={h * 0.6} rx="10" fill={i === bars.length - 1 ? ORANGE : "#3B82F6"} />)}
    </g>,
    <>
      {chip("yourbusiness.com", 960, 478, ORANGE, "#FFFFFF", 22)}
      {words("AI TIMES · TIPS", "Google now counts your AI clicks", accent("New |Search Console| data, and how to show up in AI answers"), ["AI Overviews", "AI Mode", "SEO"], { width: 760, size: 88 })}
      {byline()}
    </>,
  );
}

// ── Africa, December: network of nodes, a rule book, a plan ──────────────
export function africaAiDecemberCover() {
  const r = seeded(53);
  const nodes = Array.from({ length: 20 }, () => [1000 + r() * 440, 220 + r() * 480] as const);
  return frame(
    "linear-gradient(160deg, #0A0702 0%, #2B1A05 55%, #3F2A07 100%)",
    <g>
      <defs>
        <radialGradient id="sun3" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="1220" cy="460" r="440" fill="url(#sun3)" />
      {nodes.map(([x, y], i) => nodes.slice(i + 1, i + 3).map(([x2, y2], j) => <line key={`${i}-${j}`} x1={x} y1={y} x2={x2} y2={y2} stroke="rgba(255,255,255,0.18)" strokeWidth="2" />))}
      {nodes.map(([x, y], i) => <circle key={`n${i}`} cx={x} cy={y} r={i % 4 === 0 ? 11 : 6} fill={i % 4 === 0 ? "#22C55E" : "#FDE68A"} />)}
      {/* rule book */}
      <g transform="translate(1420 690) rotate(-8)">
        <rect x="-90" y="-110" width="180" height="220" rx="12" fill="#15803D" />
        <rect x="-70" y="-80" width="140" height="16" rx="8" fill="#BBF7D0" />
        <rect x="-70" y="-50" width="100" height="12" rx="6" fill="#86EFAC" />
      </g>
    </g>,
    <>
      {chip("Kenya", 1000, 150)}
      {chip("South Africa", 1250, 560)}
      {chip("Nigeria", 960, 690)}
      {words("AI TIMES · AFRICA", "Rules, plans and a funding squeeze", accent("Kenya's new |AI guidance| and South Africa's 90-day plan, with less money"), ["Kenya", "South Africa", "Startups"], { width: 780, size: 82 })}
      {byline()}
    </>,
  );
}

// ── OpenAI retirements: a calendar with December 11 and 15 circled ───────
export function openaiRetirementsCover() {
  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  // December 2026 starts on a Tuesday: day d sits in column d % 7 (Monday first)
  return frame(
    "linear-gradient(160deg, #030712 0%, #0F172A 55%, #1E293B 100%)",
    <g>
      {stars(11, 40, 0.5)}
      <rect x="950" y="150" width="560" height="600" rx="32" fill="#F8FAFC" />
      <rect x="950" y="150" width="560" height="110" rx="32" fill="#EF4444" />
      <rect x="950" y="220" width="560" height="40" fill="#EF4444" />
      {[11, 15].map((d) => {
        const x = 990 + (d % 7) * 74;
        const y = 320 + Math.floor(d / 7) * 80;
        return <circle key={d} cx={x + 20} cy={y - 14} r="34" fill="none" stroke={ORANGE} strokeWidth="7" />;
      })}
    </g>,
    <>
      <div style={{ position: "absolute", left: 950, top: 172, width: 560, display: "flex", justifyContent: "center", color: "#FFFFFF", fontSize: 48, fontWeight: 800, letterSpacing: 4 }}>DECEMBER</div>
      {days.map((d) => {
        const x = 990 + (d % 7) * 74;
        const y = 320 + Math.floor(d / 7) * 80;
        const hot = d === 11 || d === 15;
        return (
          <div key={d} style={{ position: "absolute", left: x - 10, top: y - 38, width: 60, display: "flex", justifyContent: "center", fontSize: 32, fontWeight: hot ? 800 : 500, color: hot ? "#C2410C" : "#334155" }}>
            {String(d)}
          </div>
        );
      })}
      {chip("Voice modes off", 1300, 790, ORANGE, "#FFFFFF", 26)}
      {words("AI TIMES · TIPS", "OpenAI switches things off", accent("GPT-5, o3, old voice modes and fine-tuning: |check your tools|"), ["ChatGPT", "API", "Deadlines"], { width: 760, size: 88 })}
      {byline()}
    </>,
  );
}

export const EARLY_DECEMBER_COVERS = {
  "space-datacenters": spaceDatacentersCover,
  "encryption-ai": encryptionAiCover,
  "cyber-week-agents": cyberWeekAgentsCover,
  "google-ai-search": googleAiSearchCover,
  "africa-ai-december": africaAiDecemberCover,
  "openai-retirements": openaiRetirementsCover,
} as const;
