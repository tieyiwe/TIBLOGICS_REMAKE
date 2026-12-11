import { Check } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { accent } from "@/components/public/accent";

// Sign-up and sign-in (app/learn/signup, app/learn/login): on larger screens,
// the ARFA promise beside the form. Phones keep the form alone, focused.
export default async function AuthSplit({ children }: { children: React.ReactNode }) {
  const t = await getT();
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="relative hidden overflow-hidden bg-[#0B1726] px-12 py-14 text-white lg:flex lg:flex-col lg:justify-center" data-testid="auth-side">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(55% 50% at 90% 5%, rgba(232,115,28,0.25), transparent 70%), radial-gradient(50% 50% at 0% 100%, rgba(34,81,163,0.35), transparent 70%)" }}
        />
        <div className="relative max-w-md">
          <p className="font-dm text-[22px] font-bold tracking-[0.08em]">
            AR<span className="text-[#F9A96B]">FA</span>
            <span className="ml-2 align-middle font-dm text-[11px] font-semibold uppercase tracking-[0.2em] text-white/50">AI Readiness For All</span>
          </p>
          <p className="mt-8 font-syne text-[2.4rem] font-semibold leading-[1.1] tracking-[-0.02em]">
            {accent(t("arfa.p.auth.side.title"), (w, i) => (
              <span key={i} className="font-display italic text-[#F9A96B]">
                {w}
              </span>
            ))}
          </p>
          <ul className="mt-9 space-y-4">
            {[1, 2, 3, 4].map((n) => (
              <li key={n} className="flex items-start gap-3 text-[15px] text-white/80">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[#F9A96B]">
                  <Check size={14} aria-hidden />
                </span>
                {t(`arfa.p.auth.side.${n}`)}
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
