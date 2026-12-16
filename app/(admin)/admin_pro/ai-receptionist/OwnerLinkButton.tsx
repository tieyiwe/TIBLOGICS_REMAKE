"use client";
import { useState } from "react";
import { KeyRound } from "lucide-react";
import { Button, useConfirm, useToast } from "@/components/admin/ui";

// Issues a new owner (manage) link. Only a hash of the old one is stored, so
// it cannot be shown; the new one replaces it and the old one stops working.
export default function OwnerLinkButton({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const confirm = useConfirm();
  const toast = useToast();

  async function issue() {
    const ok = await confirm({
      title: "Issue a new owner link?",
      body: "The owner's current private link stops working. Send them the new one.",
      confirmLabel: "Issue new link",
      danger: true,
    });
    if (!ok) return;
    setBusy(true);
    const res = await fetch(`/api/admin/ai-receptionist/${encodeURIComponent(id)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "new-link" }),
    }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok || typeof d.url !== "string") toast.error("That didn't work", d.error ?? "Please try again.");
    else {
      setUrl(d.url);
      toast.success("New owner link issued");
    }
  }

  if (url) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-[12.5px] font-medium text-[var(--a-blue)] hover:underline">
        Open owner page
      </a>
    );
  }
  return (
    <Button size="sm" variant="ghost" icon={KeyRound} loading={busy} disabled={busy} onClick={issue}>
      Owner link
    </Button>
  );
}
