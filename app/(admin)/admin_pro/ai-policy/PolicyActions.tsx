"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, RotateCcw } from "lucide-react";
import { Button, buttonClasses, useToast } from "@/components/admin/ui";

export default function PolicyActions({ id, canRetry }: { id: string; canRetry: boolean }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function retry() {
    setBusy(true);
    const res = await fetch(`/api/admin/ai-policy/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "retry" }),
    }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) toast.error("That didn't work", d.error ?? "Please try again.");
    else toast.success("Writing started", "It takes a few minutes; the customer is emailed when it is ready.");
    start(() => router.refresh());
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      <Link href={`/admin_pro/ai-policy/${id}`} className={`${buttonClasses("ghost", "sm")} gap-1.5`}>
        <ExternalLink size={14} aria-hidden /> Open
      </Link>
      {canRetry && (
        <Button size="sm" variant="secondary" icon={RotateCcw} loading={busy} disabled={busy} onClick={retry}>
          {busy ? "Starting" : "Retry generation"}
        </Button>
      )}
    </div>
  );
}
