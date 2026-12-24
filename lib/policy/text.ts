import type { PolicyDocument } from "./kit";

// The policy as plain text, for "Copy policy as text" (pasting into a word
// processor). Labels come in the kit's language.

export interface TextLabels {
  prepared: string;
  never: string;
  care: string;
  fine: string;
  laws: string;
  notLegal: string;
  approved: string;
  name: string;
  role: string;
  signature: string;
  date: string;
  staff: string;
  staffLine: string;
}

export function policyAsText(doc: PolicyDocument, l: TextLabels): string {
  const out: string[] = [doc.title.toUpperCase(), l.prepared, "", doc.intro, ""];
  doc.sections.forEach((s, i) => {
    out.push(`${i + 1}. ${s.heading}`, "");
    for (const p of s.paragraphs) out.push(p, "");
    if (s.bullets.length) {
      for (const b of s.bullets) out.push(`- ${b}`);
      out.push("");
    }
    if (s.id === "data") {
      out.push(`${l.never}:`, ...doc.dataTable.never.map((x) => `- ${x}`), "");
      out.push(`${l.care}:`, ...doc.dataTable.care.map((x) => `- ${x}`), "");
      out.push(`${l.fine}:`, ...doc.dataTable.fine.map((x) => `- ${x}`), "");
    }
    if (s.id === "law") {
      if (doc.laws.length) {
        out.push(`${l.laws}:`, ...doc.laws.map((x) => `- ${x.name}: ${x.note}`), "");
      }
      out.push(`${l.notLegal}: ${doc.disclaimer}`, "");
    }
    if (s.id === "signoff") {
      out.push(doc.signOff.statement, "");
      out.push(`${l.approved}`, `${l.name}: ____________________`, `${l.role}: ____________________`, `${l.signature}: ____________________`, `${l.date}: ____________________`, "");
      out.push(l.staff, l.staffLine, `${l.name} / ${l.signature} / ${l.date}`, "");
    }
  });
  if (!doc.sections.some((s) => s.id === "law")) out.push(`${l.notLegal}: ${doc.disclaimer}`, "");
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}
