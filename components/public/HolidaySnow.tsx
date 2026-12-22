"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Snowflake } from "lucide-react";
import { useT } from "@/lib/i18n/client";

// Holiday season only (1 December to 6 January, the visitor's own date): a
// light snowfall over the public site. Decorative and inert: it never takes
// clicks, is hidden from screen readers, stays off for visitors who ask for
// reduced motion, and a small button turns it off (remembered on the device).
// Outside the season it renders nothing, so it needs no removal in January.

const KEY = "tib_snow_off";

function inSeason(d = new Date()) {
  const m = d.getMonth();
  return m === 11 || (m === 0 && d.getDate() <= 6);
}

interface Flake { left: number; size: number; dur: number; delay: number; drift: number; op: number; glyph: boolean }

function makeFlakes(n: number): Flake[] {
  return Array.from({ length: n }, () => ({
    left: Math.random() * 100,
    size: 4 + Math.random() * 9,
    dur: 11 + Math.random() * 14,
    delay: -Math.random() * 25,
    drift: (Math.random() - 0.5) * 80,
    op: 0.35 + Math.random() * 0.45,
    glyph: Math.random() < 0.3,
  }));
}

export default function HolidaySnow() {
  const t = useT();
  const [ready, setReady] = useState(false);
  const [on, setOn] = useState(true);
  const [flakes, setFlakes] = useState<Flake[]>([]);
  // Not over a tool someone is working or paying in.
  const working = usePathname()?.startsWith("/tools/ai-receptionist");

  useEffect(() => {
    if (!inSeason()) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (localStorage.getItem(KEY) === "1") setOn(false);
    } catch {
      /* storage blocked */
    }
    setFlakes(makeFlakes(window.innerWidth < 640 ? 18 : 34));
    setReady(true);
  }, []);

  if (!ready || working) return null;

  function toggle() {
    setOn((v) => {
      try {
        localStorage.setItem(KEY, v ? "1" : "0");
      } catch {
        /* storage blocked */
      }
      return !v;
    });
  }

  return (
    <>
      {on && (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden" data-testid="holiday-snow">
          {flakes.map((f, i) => (
            <span
              key={i}
              className="snowflake"
              style={
                {
                  left: `${f.left}%`,
                  width: f.glyph ? undefined : f.size,
                  height: f.glyph ? undefined : f.size,
                  fontSize: f.glyph ? f.size + 6 : undefined,
                  opacity: f.op,
                  animationDuration: `${f.dur}s`,
                  animationDelay: `${f.delay}s`,
                  "--drift": `${f.drift}px`,
                } as React.CSSProperties
              }
              data-glyph={f.glyph ? "" : undefined}
            >
              {f.glyph ? "❄" : null}
            </span>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={toggle}
        aria-pressed={on}
        data-testid="holiday-snow-toggle"
        title={on ? t("site.holiday.off") : t("site.holiday.on")}
        aria-label={on ? t("site.holiday.off") : t("site.holiday.on")}
        className="fixed bottom-4 left-4 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-[#E7E0D5] bg-white/85 shadow-[0_8px_24px_-12px_rgba(11,23,38,0.35)] backdrop-blur transition-colors hover:bg-white"
      >
        <Snowflake size={16} aria-hidden className={on ? "text-[#5B86C5]" : "text-[#B4BDC8]"} />
      </button>
    </>
  );
}
