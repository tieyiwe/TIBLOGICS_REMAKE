import { getT } from "@/lib/i18n/server";
import ToolsHub, { type ToolAvailability } from "./ToolsHub";
import JsonLd from "@/components/seo/JsonLd";
import { FaqBlock, KeyTakeaways } from "@/components/seo/AnswerBlocks";
import { breadcrumbNode, itemListNode } from "@/lib/seo/jsonld";
import { blueprintPrice } from "@/lib/blueprint/config";
import { monitorPricing } from "@/lib/monitor/config";
import { toolkitPlans } from "@/lib/toolkit/config";

// The tool cards are interactive (ToolsHub, a client component). The short
// answers below are rendered on the server so crawlers and AI engines that
// do not run JavaScript still read what each tool does. Paid tools show
// only once they are on sale (their price is set), so the hub never sends
// anyone to a waitlist.
export const dynamic = "force-dynamic";

const LISTED = [
  { id: "scanner", href: "/tools/scanner" },
  { id: "answers", href: "/tools/ai-answers" },
  { id: "agentReady", href: "/tools/ai-agent-ready" },
  { id: "receptionist", href: "/tools/ai-receptionist" },
  { id: "policy", href: "/tools/ai-policy" },
  { id: "blueprint", href: "/tools/automation-blueprint" },
  { id: "calculator", href: "/tools/calculator" },
  { id: "monitor", href: "/tools/readiness-monitor" },
  { id: "toolkit", href: "/tools/toolkit-live" },
] as const;

export default async function ToolsPage() {
  const t = await getT();
  const available: ToolAvailability = {
    blueprint: blueprintPrice() !== null,
    monitor: monitorPricing() !== null,
    toolkit: toolkitPlans().toolkit.amount !== null,
  };
  const shown = LISTED.filter((x) => !(x.id in available) || available[x.id as keyof ToolAvailability]);
  return (
    <>
      <ToolsHub available={available} />
      <div className="bg-[#F4F7FB] pb-20">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:px-6 lg:px-8">
          <KeyTakeaways title={t("seo.takeaways")} items={[t("tools.hub.tldr.1"), t("tools.hub.tldr.2")]} />
          <FaqBlock
            title={t("seo.faq")}
            path="/tools"
            items={[
              { q: t("tools.hub.faq.which.q"), a: t("tools.hub.faq.which.a") },
              { q: t("tools.hub.faq.try.q"), a: t("tools.hub.faq.try.a") },
              { q: t("seo.tools.faq.scanner.q"), a: t("seo.tools.faq.scanner.a") },
              ...(available.monitor ? [{ q: t("seo.tools.faq.monitor.q"), a: t("seo.tools.faq.monitor.a") }] : []),
              ...(available.blueprint ? [{ q: t("seo.bp.faq.get.q"), a: t("tools.index.blueprint.desc") }] : []),
            ]}
          />
        </div>
      </div>
      <JsonLd
        data={[
          itemListNode({
            name: t("tools.meta.title"),
            path: "/tools",
            items: shown.map((x) => ({ url: x.href, name: t(`tools.index.${x.id}.name`) })),
          }),
          breadcrumbNode([
            { name: t("seo.home"), path: "/" },
            { name: t("seo.tools"), path: "/tools" },
          ]),
        ]}
      />
    </>
  );
}
