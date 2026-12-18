"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Bot, GraduationCap, HeartHandshake, Layers, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

// The home spotlight: a few things worth a click (the AI agent scan, ARFA,
// the Tilo Vision Scholarship, our services), one slide at a time. Swipe or
// scroll on touch (scroll-snap), arrows and dots on any screen. It advances on
// its own every few seconds, pauses on hover, focus or the pause button, and
// never moves for visitors who ask for reduced motion.

export interface SpotSlide {
  id: "agent" | "arfa" | "tilo" | "services";
  kicker: string;
  title: string;
  body: string;
  cta: string;
  href: string;
  points: string[];
}

const LOOK: Record<SpotSlide["id"], { bg: string; dark: boolean; Icon: typeof Bot; glow: string }> = {
  agent: { bg: "linear-gradient(135deg, #0B1726 0%, #13294B 60%, #1B3A6B 100%)", dark: true, Icon: Bot, glow: "rgba(232,115,28,0.28)" },
  arfa: { bg: "linear-gradient(135deg, #FFF8F1 0%, #FCEBDA 100%)", dark: false, Icon: GraduationCap, glow: "rgba(232,115,28,0.22)" },
  tilo: { bg: "linear-gradient(135deg, #F3F6FB 0%, #E3ECF8 100%)", dark: false, Icon: HeartHandshake, glow: "rgba(34,81,163,0.18)" },
  services: { bg: "linear-gradient(135deg, #F7F3EC 0%, #EFE7DA 100%)", dark: false, Icon: Layers, glow: "rgba(194,97,26,0.18)" },
};

const INTERVAL = 7000;

export default function Spotlight({ slides, labels }: { slides: SpotSlide[]; labels: { region: string; prev: string; next: string; pause: string; play: string; slide: string } }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [hold, setHold] = useState(false); // hover or focus
  const [paused, setPaused] = useState(false); // the visitor's choice
  const [still, setStill] = useState(true); // reduced motion (until known)

  useEffect(() => setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);

  const go = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    const n = slides.length;
    const to = ((i % n) + n) % n;
    el.scrollTo({ left: to * el.clientWidth, behavior: still ? "auto" : "smooth" });
  }, [slides.length, still]);

  // The slide in view (swipes included) is the current one.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (still || paused || hold) return;
    const id = setTimeout(() => go(index + 1), INTERVAL);
    return () => clearTimeout(id);
  }, [index, still, paused, hold, go]);

  return (
    <section className="py-14 sm:py-20" data-testid="home-spotlight" aria-roledescription="carousel" aria-label={labels.region}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          className="relative"
          onMouseEnter={() => setHold(true)}
          onMouseLeave={() => setHold(false)}
          onFocus={() => setHold(true)}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setHold(false)}
        >
          <div
            ref={track}
            className="flex snap-x snap-mandatory overflow-x-auto rounded-[1.75rem] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            aria-live={still || paused ? "polite" : "off"}
          >
            {slides.map((s, i) => {
              const look = LOOK[s.id];
              const { Icon } = look;
              return (
                <div
                  key={s.id}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={labels.slide.replace("{n}", String(i + 1)).replace("{total}", String(slides.length))}
                  aria-hidden={i !== index || undefined}
                  inert={i !== index ? true : undefined}
                  className="relative w-full shrink-0 snap-start overflow-hidden"
                  style={{ background: look.bg }}
                  data-testid={`spot-${s.id}`}
                >
                  <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full blur-3xl" style={{ background: look.glow }} />
                  <div className="relative grid min-h-[22rem] grid-cols-1 items-center gap-8 p-7 sm:p-10 md:grid-cols-[1.4fr_1fr] lg:p-14">
                    <div>
                      <p className={cn("font-dm text-[11.5px] font-bold uppercase tracking-[0.18em]", look.dark ? "text-[#F9A96B]" : "text-[#C2611A]")}>{s.kicker}</p>
                      <h3 className={cn("mt-3 font-syne text-[1.75rem] font-semibold leading-[1.12] tracking-[-0.015em] [text-wrap:balance] sm:text-[2.3rem]", look.dark ? "text-white" : "text-[#0B1726]")}>
                        {s.title}
                      </h3>
                      <p className={cn("mt-4 max-w-xl font-dm text-[15.5px] leading-relaxed", look.dark ? "text-white/75" : "text-[#4A5A6E]")}>{s.body}</p>
                      <Link
                        href={s.href}
                        data-track={`spotlight-${s.id}`}
                        className={cn(
                          "mt-7 inline-flex items-center gap-2 rounded-full px-6 py-3 font-dm text-[15px] font-semibold transition-colors",
                          look.dark ? "bg-[#E8731C] text-white hover:bg-[#D2651A]" : "bg-[#0B1726] text-white hover:bg-[#13294B]",
                        )}
                      >
                        {s.cta} <ArrowRight size={16} aria-hidden />
                      </Link>
                    </div>
                    {/* The visual: an icon medallion and three short points */}
                    <div className="hidden md:block">
                      <div className={cn("rounded-3xl border p-6 backdrop-blur", look.dark ? "border-white/10 bg-white/[0.06]" : "border-white/70 bg-white/60")}>
                        <span className={cn("flex h-14 w-14 items-center justify-center rounded-2xl", look.dark ? "bg-[#E8731C]/15 text-[#F9A96B]" : "bg-white text-[#C2611A] shadow-sm")}>
                          <Icon size={26} aria-hidden />
                        </span>
                        <ul className="mt-5 space-y-3">
                          {s.points.map((p) => (
                            <li key={p} className={cn("flex items-start gap-2.5 font-dm text-[14px] leading-snug", look.dark ? "text-white/85" : "text-[#0B1726]")}>
                              <span className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", look.dark ? "bg-[#F9A96B]" : "bg-[#C2611A]")} aria-hidden />
                              {p}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Controls */}
          <div className="mt-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={labels.slide.replace("{n}", String(i + 1)).replace("{total}", String(slides.length)) + ": " + s.kicker}
                  aria-current={i === index || undefined}
                  className="group flex h-6 items-center"
                  data-testid={`spot-dot-${i}`}
                >
                  <span className={cn("block h-1.5 rounded-full transition-all duration-300", i === index ? "w-8 bg-[#C2611A]" : "w-3 bg-[#D9D2C6] group-hover:bg-[#B9AE9E]")} />
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              {!still && (
                <button type="button" onClick={() => setPaused((v) => !v)} aria-label={paused ? labels.play : labels.pause} className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E2DBD0] bg-white text-[#0B1726] transition-colors hover:bg-[#F6F2EC]">
                  {paused ? <Play size={15} aria-hidden /> : <Pause size={15} aria-hidden />}
                </button>
              )}
              <button type="button" onClick={() => go(index - 1)} aria-label={labels.prev} className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E2DBD0] bg-white text-[#0B1726] transition-colors hover:bg-[#F6F2EC]" data-testid="spot-prev">
                <ChevronLeft size={18} aria-hidden />
              </button>
              <button type="button" onClick={() => go(index + 1)} aria-label={labels.next} className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E2DBD0] bg-white text-[#0B1726] transition-colors hover:bg-[#F6F2EC]" data-testid="spot-next">
                <ChevronRight size={18} aria-hidden />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
