import { translatorFor } from "@/lib/i18n/server";
import { mostSensitive, TOOL_BRANDS, type Answers, type ToolId } from "./answers";
import type { PolicyPreview } from "./kit";

// The free preview: no model call. The table of contents, the five key rules
// and a sample of the staff guide, built from the answers with fixed,
// translated sentences (lib/i18n/messages/tool-policy.ts), in the kit's
// language.

/** The tool names as staff would say them, in the kit's language. */
export function toolNames(a: Pick<Answers, "tools" | "otherTool" | "locale">): string[] {
  const t = translatorFor(a.locale);
  return a.tools.flatMap((id: ToolId) => {
    if (TOOL_BRANDS[id]) return [TOOL_BRANDS[id]!];
    if (id === "other") return a.otherTool ? [a.otherTool] : [];
    return [t(`tools.policy.tool.${id}`)];
  });
}

export function listOf(items: string[], locale: string): string {
  try {
    return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(items);
  } catch {
    return items.join(", ");
  }
}

export function buildPreview(a: Answers): PolicyPreview {
  const t = translatorFor(a.locale);
  const tools = toolNames(a);
  const toolList = listOf(tools, a.locale);
  const sensitive = mostSensitive(a.data);
  const facing = a.publicFacing !== "no";
  const v = {
    org: a.orgName,
    approver: a.approver,
    region: a.region,
    list: toolList,
    aud: t(`tools.policy.aud.${a.orgType}`),
    audPl: t(`tools.policy.audPl.${a.orgType}`),
    data: sensitive ? t(`tools.policy.dataPhrase.${sensitive}`) : "",
    cycle: t(a.size === "1-10" ? "tools.policy.cycle.small" : "tools.policy.cycle.large"),
    disclosure: t(`tools.policy.toc.disclosure.${a.disclosure}`),
  };

  const toc = [
    t("tools.policy.toc.purpose", v),
    t("tools.policy.toc.definitions", v),
    t(tools.length ? "tools.policy.toc.tools" : "tools.policy.toc.toolsNone", v),
    t(sensitive ? "tools.policy.toc.data" : "tools.policy.toc.dataPublic", v),
    t("tools.policy.toc.uses", v),
    t("tools.policy.toc.review", v),
    ...(facing ? [t("tools.policy.toc.public", v)] : []),
    t("tools.policy.toc.disclosureLine", v),
    t("tools.policy.toc.law", v),
    t("tools.policy.toc.security", v),
    t("tools.policy.toc.incidents", v),
    t("tools.policy.toc.training", v),
    t("tools.policy.toc.roles", v),
    t("tools.policy.toc.cycle", v),
    t("tools.policy.toc.signoff", v),
  ];

  const rules = [
    t(sensitive ? `tools.policy.rule.data.${sensitive}` : "tools.policy.rule.data.public", v),
    t(tools.length ? "tools.policy.rule.tools" : "tools.policy.rule.noTools", v),
    t(facing ? "tools.policy.rule.reviewBot" : "tools.policy.rule.review", v),
    t(`tools.policy.rule.disclose.${a.disclosure}`, v),
    t("tools.policy.rule.report", v),
  ];

  const guide = {
    do: [
      t(tools.length ? "tools.policy.guide.do1" : "tools.policy.guide.do1None", v),
      t("tools.policy.guide.do2", v),
      t("tools.policy.guide.do3", v),
    ],
    dont: [
      t(sensitive ? "tools.policy.guide.dont1" : "tools.policy.guide.dont1Public", v),
      t("tools.policy.guide.dont2", v),
      t("tools.policy.guide.dont3", v),
    ],
  };

  return { toc, rules, guide };
}
