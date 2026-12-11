"use client";

import { useId, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Bot, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";

// One box for both scanners: pick a scan, type the website, "Scan now". It
// only hands the address to the scanner's own page (/tools/ai-agent-ready?url=
// or /tools/scanner?url=), which runs the scan with its own limits and rules.

type Kind = "agent" | "site";
const DEST: Record<Kind, string> = { agent: "/tools/ai-agent-ready", site: "/tools/scanner" };

/** Light syntax check only: the scanner validates and normalises the address itself. */
function looksLikeSite(v: string) {
  const s = v.trim().replace(/^https?:\/\//i, "");
  return s.length >= 4 && s.length < 400 && /^[^\s/?#]+\.[^\s/?#]{2,}/.test(s);
}

export default function ScanLauncher({ variant = "hero", onGo }: { variant?: "hero" | "dialog"; onGo?: () => void }) {
  const t = useT();
  const router = useRouter();
  const id = useId();
  const [kind, setKind] = useState<Kind>("agent");
  const [url, setUrl] = useState("");
  const [error, setError] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!looksLikeSite(url)) {
      setError(true);
      return;
    }
    onGo?.();
    router.push(`${DEST[kind]}?url=${encodeURIComponent(url.trim())}`);
  }

  const kinds: { k: Kind; Icon: typeof Bot }[] = [
    { k: "agent", Icon: Bot },
    { k: "site", Icon: ShieldCheck },
  ];

  return (
    <form
      onSubmit={submit}
      noValidate
      data-testid={`scan-launcher-${variant}`}
      className={cn(
        "relative",
        variant === "hero" && "rounded-[1.4rem] border border-[#E7E0D5] bg-white/95 p-3 shadow-[0_24px_60px_-30px_rgba(11,23,38,0.35)] backdrop-blur sm:p-4",
      )}
    >
      {/* Which scan */}
      <div role="radiogroup" aria-label={t("site.scan.which")} className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F6F2EC] p-1">
        {kinds.map(({ k, Icon }) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            onClick={() => setKind(k)}
            data-testid={`scan-kind-${k}`}
            className={cn(
              "flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 font-dm text-[13px] font-semibold transition-all sm:text-[13.5px]",
              kind === k ? "bg-white text-[#0B1726] shadow-[0_2px_8px_-2px_rgba(11,23,38,0.18)]" : "text-[#5A6A7E] hover:text-[#0B1726]",
            )}
          >
            <Icon size={15} aria-hidden className={kind === k ? "text-[#C2611A]" : ""} />
            <span className="truncate">{t(`site.scan.kind.${k}`)}</span>
          </button>
        ))}
      </div>
      <p className="mt-2.5 px-1 font-dm text-[12.5px] leading-snug text-[#5A6A7E]">{t(`site.scan.kind.${kind}.desc`)}</p>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <label htmlFor={`${id}-url`} className="sr-only">
          {t("site.scan.label")}
        </label>
        <input
          id={`${id}-url`}
          type="text"
          inputMode="url"
          autoComplete="url"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={400}
          value={url}
          onChange={(e) => {
            setUrl(e.target.value);
            if (error) setError(false);
          }}
          placeholder={t("site.scan.placeholder")}
          aria-invalid={error || undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          data-testid={`scan-url-${variant}`}
          className={cn(
            "min-w-0 flex-1 rounded-full border bg-white px-4 py-3 font-dm text-[15px] text-[#0B1726] outline-none transition-colors placeholder:text-[#9AA6B5] focus:border-[#C2611A] focus:ring-2 focus:ring-[#E8731C]/20",
            error ? "border-[#C2412B]" : "border-[#DDD5C8]",
          )}
        />
        <button
          type="submit"
          data-track={`cta-scan-${variant}`}
          data-testid={`scan-go-${variant}`}
          className="btn-accent inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 py-3 font-dm text-[15px] font-semibold"
        >
          {t("site.scan.go")} <ArrowRight size={16} aria-hidden />
        </button>
      </div>
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-2 px-1 font-dm text-[12.5px] font-medium text-[#C2412B]">
          {t("site.scan.invalid")}
        </p>
      )}
    </form>
  );
}
