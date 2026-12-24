"use client";

import { useEffect, useState } from "react";
import ReceptionistChat, { type ChatContact } from "./ReceptionistChat";

// The chat page's own frame. Inside the iframe on a customer's site it talks
// to the embed script: "ready" once it can be used, "close" from its close
// button or Escape. Nothing private is ever sent, so the messages carry no
// target origin (the page is only frameable by the owner's sites anyway).
// Opened directly (the shared chat link), it is a centred page.

function tell(type: "ready" | "close") {
  if (window.parent !== window) window.parent.postMessage({ tib: "rcp", type }, "*");
}

/** Tells the embed the page is there, for the pages with no chat on them. */
export function EmbedReady() {
  useEffect(() => tell("ready"), []);
  return null;
}

export default function EmbedShell({
  publicId, lang, businessName, assistantName, greeting, contact, site, color, suggestions, footer,
}: {
  publicId: string;
  lang: string;
  businessName: string;
  assistantName: string;
  greeting: string;
  contact: ChatContact;
  site: string;
  color: string;
  suggestions: string[];
  footer: React.ReactNode;
}) {
  const [framed, setFramed] = useState(false);
  const [focus, setFocus] = useState(0);

  useEffect(() => {
    const inFrame = window.parent !== window;
    setFramed(inFrame);
    if (!inFrame) {
      setFocus(window.matchMedia("(hover: hover)").matches ? 1 : 0);
      return;
    }
    const onMessage = (e: MessageEvent) => {
      // Only from the page that frames us, and only to place the cursor
      // (on a phone that would throw the keyboard up unasked).
      if (e.source === window.parent && e.data?.tib === "rcp" && e.data.type === "open" && window.matchMedia("(hover: hover)").matches) setFocus((n) => n + 1);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") tell("close");
    };
    window.addEventListener("message", onMessage);
    window.addEventListener("keydown", onKey);
    tell("ready");
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-[#E9EEF5] md:p-8" lang={lang}>
      <div className="h-full w-full md:max-h-[820px] md:max-w-[760px] md:overflow-hidden md:rounded-[24px] md:shadow-[0_0_0_1px_rgba(13,27,42,0.07),0_40px_90px_-40px_rgba(13,27,42,0.45)]">
        <ReceptionistChat
          publicId={publicId}
          surface="embed"
          lang={lang}
          businessName={businessName}
          assistantName={assistantName}
          greeting={greeting}
          contact={contact}
          site={site}
          color={color}
          suggestions={suggestions}
          size="fill"
          focusKey={focus}
          onClose={framed ? () => tell("close") : undefined}
          footer={footer}
        />
      </div>
    </div>
  );
}
