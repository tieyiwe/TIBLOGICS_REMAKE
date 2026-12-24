"use client";

import { adminSave } from "@/lib/admin/save";
import { useState, useRef, useEffect } from "react";
import { Send, Loader2, Bot, Zap, RefreshCw, FileText, ArrowLeft, Mail } from "lucide-react";
import Link from "next/link";

type Message = { role: "user" | "assistant"; content: string };

const QUICK_ACTIONS = [
  { label: "Fetch latest AI news", icon: RefreshCw, msg: "Fetch the latest AI news from Hacker News and DEV.to. Show me what's trending." },
  { label: "Generate a tips post", icon: FileText, msg: "Generate a practical tips post: '5 Ways Small Businesses Can Use AI to Save 10 Hours a Week'" },
  { label: "Draft AI newsletter", icon: Mail, msg: "Draft a newsletter about the top AI mistakes small businesses make and how to avoid them. Make it practical and engaging." },
  { label: "Set breaking news", icon: Zap, msg: "Help me set breaking news. What's the biggest AI news today that deserves a breaking alert?" },
];

// Titles and headlines come from the model, which writes from public news
// pages: escaped before they go into the feedback HTML.
function esc(v: unknown): string {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

export default function NewsAgentPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "👋 I'm your Blog News Agent. I can fetch the latest AI news, generate blog posts, set breaking news alerts, and help you keep the TIBLOGICS blog fresh.\n\nTry one of the quick actions below or type a command.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function executeAction(action: { type: string; data: Record<string, unknown> }) {
    setActionFeedback("Executing action…");
    try {
      if (action.type === "FETCH_NEWS") {
        const res = await fetch("/api/blog/auto-refresh?force=true");
        const data = await res.json();
        setActionFeedback(`✅ Fetched news: ${data.postsAdded ?? 0} new posts added to blog`);
      } else if (action.type === "GENERATE_POST_FROM_TITLE") {
        setActionFeedback("✍️ Generating full post with AI…");
        const res = await fetch("/api/blog/generate-post", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: action.data.title,
            sourceUrl: action.data.sourceUrl,
            source: action.data.source,
          }),
        });
        if (res.ok) {
          const d = await res.json();
          setActionFeedback(`✅ Post created: "${esc(d.post?.title)}" — <a href="/ai-times/${encodeURIComponent(String(d.post?.slug ?? ""))}" target="_blank" class="underline">View →</a>`);
        } else {
          setActionFeedback("❌ Failed to generate post.");
        }
      } else if (action.type === "CREATE_POST") {
        const res = await fetch("/api/blog/posts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...action.data, aiGenerated: true }),
        });
        if (res.ok) {
          const d = await res.json();
          setActionFeedback(`✅ Post created: "${esc(d.post?.title)}" — <a href="/ai-times/${encodeURIComponent(String(d.post?.slug ?? ""))}" target="_blank" class="underline">View →</a>`);
        } else {
          setActionFeedback("❌ Failed to create post.");
        }
      } else if (action.type === "SET_BREAKING_NEWS") {
        const res = await fetch("/api/blog/breaking-news", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action.data),
        });
        if (res.ok) {
          setActionFeedback(`✅ Breaking news set: "${esc(action.data.headline)}"`);
        } else {
          setActionFeedback("❌ Failed to set breaking news.");
        }
      } else if (action.type === "CLEAR_BREAKING_NEWS") {
        const ok = await adminSave("/api/blog/breaking-news", { method: "DELETE" });
        setActionFeedback(ok ? "✅ Breaking news cleared." : "❌ Failed to clear breaking news.");
      } else if (action.type === "DRAFT_NEWSLETTER") {
        const res = await fetch("/api/newsletter/campaigns", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...action.data, sentBy: "Echelon" }),
        });
        if (res.ok) {
          setActionFeedback(`✅ Newsletter drafted: "${esc(action.data.title)}" — <a href="/admin_pro/newsletter" class="underline">View in Newsletter →</a>`);
        } else {
          setActionFeedback("❌ Failed to draft newsletter.");
        }
      } else if (action.type === "SEND_NEWSLETTER") {
        // Irreversible and goes to every subscriber: the model may propose
        // it, but a person must confirm.
        if (!window.confirm("Send the newsletter to every subscriber now? This cannot be undone.")) {
          setActionFeedback("Newsletter not sent.");
          setTimeout(() => setActionFeedback(null), 8000);
          return;
        }
        const res = await fetch("/api/newsletter/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action.data.campaignId ? { campaignId: action.data.campaignId } : {}),
        });
        if (res.ok) {
          const d = await res.json();
          setActionFeedback(`✅ Newsletter sent to ${esc(d.sent ?? "all")} subscribers!`);
        } else {
          setActionFeedback("❌ Failed to send newsletter.");
        }
      }
    } catch {
      setActionFeedback("❌ Action failed. Please try again.");
    }
    setTimeout(() => setActionFeedback(null), 8000);
  }

  async function sendMessage(text?: string) {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    setInput("");
    const updated: Message[] = [...messages, { role: "user", content }];
    setMessages(updated);
    setLoading(true);

    try {
      const res = await fetch("/api/blog/news-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updated }),
      });
      const data = await res.json();
      const text2 = data.text ?? "I'm having trouble responding. Please try again.";
      setMessages((m) => [...m, { role: "assistant", content: text2 }]);
      if (data.action) {
        await executeAction(data.action);
      }
    } catch {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: "Connection error. Please try again." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)]">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        <div className="flex items-center gap-3">
          <Link
            href="/admin_pro/blog"
            aria-label="Back to the blog"
            className="-m-3 shrink-0 p-3 text-[var(--a-ink-3)] hover:text-[var(--a-navy)] transition-colors"
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="w-9 h-9 rounded-[var(--a-radius-control)] bg-gradient-to-br from-[var(--a-navy)] to-[var(--a-blue)] flex items-center justify-center">
            <Bot size={18} className="text-white" />
          </div>
          <div>
            <h1 className="font-syne font-bold text-xl text-[var(--a-ink)]">Blog News Agent</h1>
            <p className="font-dm text-xs text-[var(--a-ink-3)]">
              Fetch news · Generate posts · Draft &amp; send newsletters
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-green-500" />
          <span className="whitespace-nowrap text-xs font-dm text-[var(--a-ink-3)]">Connected</span>
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-4 flex-shrink-0">
        {QUICK_ACTIONS.map((qa) => (
          <button
            key={qa.label}
            onClick={() => sendMessage(qa.msg)}
            disabled={loading}
            className="flex items-center gap-2 bg-white border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 text-xs font-dm font-medium text-[var(--a-ink-2)] hover:border-[var(--a-blue)] hover:text-[var(--a-blue)] hover:bg-[var(--a-info-bg)] transition-all disabled:opacity-50 text-left"
          >
            <qa.icon size={13} className="flex-shrink-0" />
            {qa.label}
          </button>
        ))}
      </div>

      {/* Action feedback */}
      {actionFeedback && (
        <div
          className="bg-[var(--a-info-bg)] border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-4 py-2.5 text-sm font-dm text-[var(--a-navy)] mb-3 flex-shrink-0"
          dangerouslySetInnerHTML={{ __html: actionFeedback }}
        />
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] p-5 space-y-4">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {msg.role === "assistant" && (
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[var(--a-navy)] to-[var(--a-blue)] flex items-center justify-center flex-shrink-0 mr-2 mt-0.5">
                <Bot size={13} className="text-white" />
              </div>
            )}
            <div
              className={`max-w-[80%] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] px-4 py-3 text-sm font-dm leading-relaxed whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-[var(--a-navy)] text-white rounded-tr-sm"
                  : "bg-[var(--a-surface-2)] text-[var(--a-ink)] rounded-tl-sm border border-[var(--a-border)]"
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[var(--a-navy)] to-[var(--a-blue)] flex items-center justify-center mr-2 mt-0.5">
              <Bot size={13} className="text-white" />
            </div>
            <div className="bg-[var(--a-surface-2)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] rounded-tl-sm px-4 py-3 border border-[var(--a-border)] flex items-center gap-1">
              <Loader2 size={14} className="animate-spin text-[var(--a-ink-3)]" />
              <span className="text-xs text-[var(--a-ink-3)] font-dm">Thinking…</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="mt-3 flex gap-2 flex-shrink-0">
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              sendMessage();
            }
          }}
          placeholder="Tell the agent what to do… e.g. 'Fetch AI news and create 3 posts'"
          disabled={loading}
          className="flex-1 bg-white border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-4 py-3 text-sm font-dm text-[var(--a-ink)] placeholder:text-[var(--a-ink-3)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/20 focus:border-[var(--a-blue)] disabled:opacity-50"
        />
        <button
          onClick={() => sendMessage()}
          disabled={loading || !input.trim()}
          aria-label="Send"
          className="w-12 h-12 rounded-[var(--a-radius-control)] bg-[var(--a-navy)] flex items-center justify-center hover:bg-[var(--a-blue)] disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex-shrink-0"
        >
          {loading ? (
            <Loader2 size={16} className="text-white animate-spin" />
          ) : (
            <Send size={16} className="text-white" />
          )}
        </button>
      </div>
    </div>
  );
}
