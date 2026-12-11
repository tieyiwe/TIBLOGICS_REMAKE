import ClientMessages from "@/components/i18n/ClientMessages";

// Client texts for this area (lib/i18n/client-messages.ts).
export default function ArfaLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClientMessages area="learn">
      {/* The ARFA palette (globals.css .arfa-theme); "contents" adds no box. */}
      <div className="arfa-theme contents">{children}</div>
    </ClientMessages>
  );
}
