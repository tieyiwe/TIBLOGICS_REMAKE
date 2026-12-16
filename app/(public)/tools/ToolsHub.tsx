"use client";
import Link from "next/link";
import { useEffect } from "react";
import { ArrowRight, BotMessageSquare, Calculator, Check, Clock, FileText, MessagesSquare, Radar, Search, ShieldCheck, Sparkles, Wand2, X, type LucideIcon } from "lucide-react";
import SmartRecommendations from "@/components/public/SmartRecommendations";
import { trackPageVisit } from "@/lib/recommendations";
import { useT } from "@/lib/i18n/client";

// The tools hub. No "free" or "paid" labels: every card leads with what the
// tool finds for you, so people click and try. Paid tools that are not on
// sale yet (no price set) are left out, so nobody lands on a waitlist from
// here; the server page passes which ones are on sale.

export interface ToolAvailability {
  blueprint: boolean;
  monitor: boolean;
  toolkit: boolean;
}

interface Tool {
  id: "scanner" | "agentReady" | "answers" | "receptionist" | "policy" | "calculator" | "blueprint" | "monitor" | "toolkit";
  href: string;
  icon: LucideIcon;
  color: string;
  time: string;
  noSignup?: boolean;
}

const START: Tool[] = [
  { id: "scanner", href: "/tools/scanner", icon: Search, color: "#2251A3", time: "tools.hub.time.1", noSignup: true },
  { id: "answers", href: "/tools/ai-answers", icon: Sparkles, color: "#B8500A", time: "tools.hub.time.1", noSignup: true },
  { id: "agentReady", href: "/tools/ai-agent-ready", icon: BotMessageSquare, color: "#0E7C66", time: "tools.hub.time.1", noSignup: true },
];
const PLAN: Tool[] = [
  { id: "receptionist", href: "/tools/ai-receptionist", icon: MessagesSquare, color: "#2251A3", time: "tools.hub.time.2", noSignup: true },
  { id: "policy", href: "/tools/ai-policy", icon: ShieldCheck, color: "#0E7C66", time: "tools.hub.time.5", noSignup: true },
  { id: "blueprint", href: "/tools/automation-blueprint", icon: FileText, color: "#B8500A", time: "tools.hub.time.5" },
  { id: "calculator", href: "/tools/calculator", icon: Calculator, color: "#6D3FD1", time: "tools.hub.time.2", noSignup: true },
  { id: "monitor", href: "/tools/readiness-monitor", icon: Radar, color: "#B8500A", time: "tools.hub.time.weekly" },
  { id: "toolkit", href: "/tools/toolkit-live", icon: Wand2, color: "#B8500A", time: "tools.hub.time.2" },
];

const CSS = `
@keyframes tib-hub-ring { from { stroke-dashoffset: 163 } to { stroke-dashoffset: 46 } }
@keyframes tib-hub-in { from { opacity: 0; transform: translateY(6px) } to { opacity: 1; transform: none } }
.tib-hub-ring { animation: tib-hub-ring 1.6s cubic-bezier(.2,.7,.2,1) .3s both }
.tib-hub-row { animation: tib-hub-in .5s ease-out both }
@media (prefers-reduced-motion: reduce) { .tib-hub-ring, .tib-hub-row { animation: none } }
`;

/** Scanner card: a score filling up, as on a real report (illustration). */
function ScannerPreview() {
  const t = useT();
  return (
    <div aria-hidden className="flex items-center gap-4 rounded-xl border border-[#E3E9F2] bg-[#F7F9FC] p-4">
      <svg viewBox="0 0 64 64" className="h-16 w-16 shrink-0 -rotate-90">
        <circle cx="32" cy="32" r="26" fill="none" stroke="#E3E9F2" strokeWidth="7" />
        <circle className="tib-hub-ring" cx="32" cy="32" r="26" fill="none" stroke="#2251A3" strokeWidth="7" strokeLinecap="round" strokeDasharray="163" strokeDashoffset="46" />
      </svg>
      <div className="grid min-w-0 flex-1 gap-1.5">
        {[["tools.hub.demo.speed", "w-[78%]", "#0E7C66"], ["tools.hub.demo.ai", "w-[54%]", "#E8731C"], ["tools.hub.demo.fix", "w-[66%]", "#2251A3"]].map(([k, w, c], i) => (
          <div key={k} className="tib-hub-row flex items-center gap-2" style={{ animationDelay: `${0.4 + i * 0.25}s` }}>
            <span className="w-16 shrink-0 truncate font-dm text-[11px] text-[#5A6A7E]">{t(k)}</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E3E9F2]"><span className={`block h-full rounded-full ${w}`} style={{ background: c }} /></span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Answer Tracker card: a customer's question and where the business lands in the answer (illustration). */
function AnswersPreview() {
  const t = useT();
  return (
    <div aria-hidden className="grid gap-2 rounded-xl border border-[#E3E9F2] bg-[#F7F9FC] p-3">
      <div className="tib-hub-row ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-[#0D1B2A] px-3 py-1.5 font-dm text-[12px] text-white" style={{ animationDelay: "0.2s" }}>{t("tools.hub.demo.ask")}</div>
      {[1, 2, 3].map((n) => (
        <div key={n} className={`tib-hub-row flex items-center gap-2 rounded-lg px-2.5 py-1.5 ${n === 2 ? "border border-[#E8731C] bg-[#FFF6EE]" : "bg-white"}`} style={{ animationDelay: `${0.45 + n * 0.2}s` }}>
          <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-dm text-[11px] font-bold ${n === 2 ? "bg-[#E8731C] text-white" : "bg-[#EEF1F5] text-[#7A8FA6]"}`}>{n}</span>
          {n === 2 ? (
            <span className="flex min-w-0 flex-1 items-center justify-between gap-2 font-dm text-[12px] font-semibold text-[#0D1B2A]">
              <span className="truncate">{t("tools.hub.demo.you")}</span>
              <span className="shrink-0 text-[11px] text-[#B8500A]">{t("tools.hub.demo.named")}</span>
            </span>
          ) : (
            <span className="h-1.5 flex-1 rounded-full bg-[#E3E9F2]" />
          )}
        </div>
      ))}
    </div>
  );
}

/** AI agent card: assistants arriving at a site, some let in, some turned away (illustration). */
function AgentPreview() {
  const t = useT();
  const rows: [string, boolean][] = [["ChatGPT", true], ["Claude", true], ["Perplexity", false], ["Gemini", true]];
  return (
    <div aria-hidden className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#E3E9F2] bg-[#F7F9FC] p-3">
      {rows.map(([name, ok], i) => (
        <div key={name} className="tib-hub-row flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5" style={{ animationDelay: `${0.3 + i * 0.2}s` }}>
          <span className="truncate font-dm text-[12px] font-medium text-[#0D1B2A]">{name}</span>
          <span className={`inline-flex items-center gap-1 font-dm text-[11px] font-semibold ${ok ? "text-[#0E7C66]" : "text-[#C2410C]"}`}>
            {ok ? <Check size={12} /> : <X size={12} />}
            {t(ok ? "tools.hub.demo.allowed" : "tools.hub.demo.blocked")}
          </span>
        </div>
      ))}
    </div>
  );
}

function ToolCard({ tool, featured = false }: { tool: Tool; featured?: boolean }) {
  const t = useT();
  const name = t(`tools.index.${tool.id}.name`);
  return (
    <Link
      href={tool.href}
      data-testid={`tool-card-${tool.id}`}
      className="group flex flex-col gap-4 rounded-2xl border border-[#E3E9F2] bg-white p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#CBD6E4] hover:shadow-[0_18px_40px_-24px_rgba(11,23,38,0.35)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2251A3]"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${tool.color}14` }}>
          <tool.icon size={21} style={{ color: tool.color }} aria-hidden />
        </span>
        <div className="min-w-0">
          <h3 className={`font-syne font-bold text-[#0D1B2A] ${featured ? "text-xl" : "text-lg"}`}>{name}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-dm text-xs text-[#5A6A7E]">
            <span className="inline-flex items-center gap-1"><Clock size={12} aria-hidden />{t(tool.time)}</span>
            {tool.noSignup && <span>{t("tools.hub.noSignup")}</span>}
          </p>
        </div>
      </div>
      <p className="font-dm text-[15px] leading-relaxed text-[#3A4A5C]">{t(`tools.hub.${tool.id}.desc`)}</p>
      {featured && (tool.id === "scanner" ? <ScannerPreview /> : tool.id === "answers" ? <AnswersPreview /> : <AgentPreview />)}
      <div>
        <p className="font-dm text-xs font-semibold uppercase tracking-wider text-[#7A8FA6]">{t("tools.hub.youGet")}</p>
        <ul className="mt-2 grid gap-1.5">
          {[1, 2, 3].map((n) => (
            <li key={n} className="flex items-start gap-2 font-dm text-sm text-[#0D1B2A]">
              <Check size={15} className="mt-0.5 shrink-0" style={{ color: tool.color }} aria-hidden />
              {t(`tools.hub.${tool.id}.g${n}`)}
            </li>
          ))}
        </ul>
      </div>
      <span className="mt-auto inline-flex items-center gap-1.5 pt-1 font-dm text-sm font-semibold" style={{ color: tool.color }}>
        {t("tools.hub.try")}
        <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
        <span className="sr-only">: {name}</span>
      </span>
    </Link>
  );
}

export default function ToolsHub({ available }: { available: ToolAvailability }) {
  const t = useT();
  useEffect(() => {
    trackPageVisit("/tools");
  }, []);
  const plan = PLAN.filter((x) => !(x.id in available) || available[x.id as keyof ToolAvailability]);

  return (
    <div className="min-h-screen bg-[#F4F7FB] pb-16 pt-28 sm:pt-36">
      <style>{CSS}</style>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <header className="mx-auto max-w-3xl text-center">
          <span className="section-tag">{t("tools.hub.tag")}</span>
          <h1 className="mt-2 font-syne text-4xl font-extrabold text-[#0D1B2A] md:text-5xl">{t("tools.hub.title")}</h1>
          <p className="mx-auto mt-4 max-w-2xl font-dm text-lg text-[#3A4A5C]">{t("tools.hub.subtitle")}</p>
        </header>

        <section className="mt-12" aria-labelledby="hub-start">
          <h2 id="hub-start" className="font-syne text-2xl font-bold text-[#0D1B2A]">{t("tools.hub.start")}</h2>
          <p className="mt-1 font-dm text-[15px] text-[#5A6A7E]">{t("tools.hub.startSub")}</p>
          <div className="mt-5 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {START.map((x) => <ToolCard key={x.id} tool={x} featured />)}
          </div>
        </section>

        <section className="mt-14" aria-labelledby="hub-plan">
          <h2 id="hub-plan" className="font-syne text-2xl font-bold text-[#0D1B2A]">{t("tools.hub.plan")}</h2>
          <p className="mt-1 font-dm text-[15px] text-[#5A6A7E]">{t("tools.hub.planSub")}</p>
          <div className={`mt-5 grid gap-6 ${plan.length >= 3 ? "md:grid-cols-2 lg:grid-cols-3" : "md:grid-cols-2"}`}>
            {plan.map((x) => <ToolCard key={x.id} tool={x} />)}
          </div>
        </section>

        <section className="mt-14 flex flex-col items-start gap-5 rounded-2xl bg-[#0D1B2A] p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8" data-testid="hub-help">
          <div className="max-w-2xl">
            <h2 className="font-syne text-xl font-bold">{t("tools.hub.help.title")}</h2>
            <p className="mt-1 font-dm text-[15px] text-white/75">{t("tools.hub.help.body")}</p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
            <Link href="/tools/scanner" className="inline-flex items-center justify-center gap-2 rounded-full bg-[#E8731C] px-5 py-2.5 font-dm text-sm font-semibold text-white hover:bg-[#D2661A]" data-track="cta-hub-scan">
              <Search size={15} aria-hidden /> {t("tools.hub.help.scan")}
            </Link>
            <Link href="/book" className="inline-flex items-center justify-center rounded-full border border-white/30 px-5 py-2.5 font-dm text-sm font-semibold text-white hover:bg-white/10" data-track="cta-hub-book">
              {t("tools.hub.help.talk")}
            </Link>
          </div>
        </section>
      </div>
      <SmartRecommendations currentPage="/tools" compact />
    </div>
  );
}
