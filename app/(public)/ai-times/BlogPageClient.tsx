"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import CoverImg from "@/components/blog/CoverImg";
import Link from "next/link";
import { Search, Clock, Zap, RefreshCw, Send, MessageCircle } from "lucide-react";
import { trackPageVisit } from "@/lib/recommendations";
import SmartRecommendations from "@/components/public/SmartRecommendations";
import { useLocale, useT } from "@/lib/i18n/client";

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  tags: string[];
  coverImage?: string;
  coverEmoji: string;
  coverGradient: string;
  author: string;
  readingTime: number;
  featured: boolean;
  aiGenerated: boolean;
  createdAt: string;
  /** Published reader comments (lib/blog/engage). */
  comments?: number;
}

interface BreakingNews {
  id: string;
  headline: string;
  summary: string;
  sourceUrl?: string;
  source?: string;
}

const CATEGORIES = ["all", "breaking", "ai-business", "tips", "tools", "case-studies", "industry", "advanced-tech"];

type T = (key: string, vars?: Record<string, string | number>) => string;
type Summaries = Record<string, { title: string; excerpt: string }>;

const GRADIENT_MAP: Record<string, string> = {
  "from-red-600 to-orange-500": "bg-gradient-to-br from-red-600 to-orange-500",
  "from-[#1B3A6B] to-[#2251A3]": "bg-gradient-to-br from-[#1B3A6B] to-[#2251A3]",
  "from-purple-600 to-violet-500": "bg-gradient-to-br from-purple-600 to-violet-500",
  "from-teal-600 to-emerald-500": "bg-gradient-to-br from-teal-600 to-emerald-500",
  "from-[#F47C20] to-yellow-500": "bg-gradient-to-br from-[#F47C20] to-yellow-500",
  "from-slate-600 to-gray-500": "bg-gradient-to-br from-slate-600 to-gray-500",
  "from-indigo-700 to-cyan-500": "bg-gradient-to-br from-indigo-700 to-cyan-500",
};

// Card badge colours. Categories not listed keep the default blue chip.
const BADGE_CLASS: Record<string, string> = {
  "advanced-tech": "bg-indigo-50 text-indigo-700",
};

function gradientClass(g: string): string {
  return GRADIENT_MAP[g] ?? "bg-gradient-to-br from-[#1B3A6B] to-[#2251A3]";
}

function timeAgo(dateStr: string, locale: string, t: T): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const h = Math.floor(diff / 3600000);
  const d = Math.floor(h / 24);
  if (h < 1) return t("pages.aiTimes.justNow");
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "always", style: "narrow" });
  if (h < 24) return rtf.format(-h, "hour");
  if (d < 7) return rtf.format(-d, "day");
  return new Date(dateStr).toLocaleDateString(locale, { month: "short", day: "numeric" });
}

export default function BlogPageClient({
  initialPosts,
  initialTotal,
  translations = {},
  commentCounts = {},
}: {
  initialPosts: BlogPost[];
  /** Published articles in all (the page loads the newest 100). */
  initialTotal?: number;
  /** Cached titles/excerpts in the visitor's language, by slug. */
  translations?: Summaries;
  /** Published comments per article, by slug. */
  commentCounts?: Record<string, number>;
}) {
  const t = useT();
  const locale = useLocale();
  // Show a post's translated title and excerpt when the server found one.
  // Applies to posts fetched later (category, search) too, since they come
  // from the same set.
  const tr = useCallback(
    (p: BlogPost): BlogPost => ({ ...p, ...(translations[p.slug] ?? {}), comments: commentCounts[p.slug] ?? 0 }),
    [translations, commentCounts],
  );
  const [rawPosts, setPosts] = useState<BlogPost[]>(initialPosts);
  const posts = rawPosts.map(tr);
  const [breaking, setBreaking] = useState<BreakingNews | null>(null);
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [featuredImgFailed, setFeaturedImgFailed] = useState(false);
  const [featured2ImgFailed, setFeatured2ImgFailed] = useState(false);
  const [visibleCount, setVisibleCount] = useState(9);
  // How many match in all (the list, a category or a search): pages of 100
  // are fetched as "Load more" reaches the end of what is loaded, so older
  // articles stay reachable by browsing, not only by search.
  const [total, setTotal] = useState(initialTotal ?? initialPosts.length);
  const [loadingMore, setLoadingMore] = useState(false);

  // Skip the first fetchPosts call on mount when SSR already provided posts.
  const skipInitialFetch = useRef(initialPosts.length > 0);

  useEffect(() => {
    trackPageVisit("/ai-times");
    // /ai-times?search=… opens with that search (the site's SearchAction in
    // app/layout.tsx points here). Read once on mount, not via
    // useSearchParams, so the page stays statically cacheable.
    const q = new URLSearchParams(window.location.search).get("search");
    if (q) setSearch(q.slice(0, 100));
  }, []);

  // The request in flight: a newer one (the next keystroke) cancels it.
  const inFlight = useRef<AbortController | null>(null);

  const fetchPosts = useCallback(async (silent = false) => {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    if (!silent) setLoading(true);
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (category !== "all") params.set("category", category);
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/blog/posts?${params}`, { signal: controller.signal });
      if (!res.ok) throw new Error(String(res.status)); // keep the list shown
      const data = await res.json();
      if (inFlight.current === controller) {
        setPosts(data.posts ?? []);
        setTotal(typeof data.total === "number" ? data.total : (data.posts ?? []).length);
        setVisibleCount(9);
      }
    } catch {
      // timeout, network error or replaced by a newer request: leave posts as-is
    } finally {
      clearTimeout(timer);
      if (!silent && inFlight.current === controller) setLoading(false);
    }
  }, [category, search]);

  useEffect(() => {
    if (skipInitialFetch.current) {
      skipInitialFetch.current = false;
      return;
    }
    // Typing waits for a short pause; a category change loads at once.
    const id = setTimeout(() => void fetchPosts(), search ? 300 : 0);
    return () => clearTimeout(id);
  }, [fetchPosts, search]);

  useEffect(() => {
    fetch("/api/blog/breaking-news")
      .then((r) => r.json())
      .then((d) => setBreaking(d.news))
      .catch(() => {});
  }, []);

  const showFeatured = category === "all" && !search;
  const featuredPosts = showFeatured
    ? (() => {
        const marked = posts.filter((p) => p.featured);
        if (marked.length >= 2) return marked.slice(0, 2);
        const fillers = posts.filter((p) => !marked.some((m) => m.id === p.id));
        return [...marked, ...fillers].slice(0, 2);
      })()
    : [];
  const featuredIds = new Set(featuredPosts.map((p) => p.id));
  const grid = posts.filter((p) => !featuredIds.has(p.id));
  const visibleGrid = grid.slice(0, visibleCount);
  const notLoaded = Math.max(0, total - rawPosts.length);
  const hiddenCount = Math.max(0, grid.length - visibleCount) + notLoaded;

  async function loadMore() {
    setVisibleCount((c) => c + 9);
    // Fetch the next page before the loaded ones run out.
    if (notLoaded === 0 || grid.length - visibleCount > 18 || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({ limit: "100", page: String(Math.floor(rawPosts.length / 100) + 1) });
      if (category !== "all") params.set("category", category);
      if (search.trim()) params.set("search", search.trim());
      const query = inFlight.current;
      const res = await fetch(`/api/blog/posts?${params}`);
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      if (inFlight.current !== query) return; // the category or search changed
      const more: BlogPost[] = data.posts ?? [];
      setPosts((prev) => {
        const have = new Set(prev.map((p) => p.id));
        return [...prev, ...more.filter((p) => !have.has(p.id))];
      });
      if (typeof data.total === "number") setTotal(data.total);
    } catch {
      /* offline: the button stays, try again */
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="pt-28 sm:pt-36 pb-36 sm:pb-20 min-h-screen bg-[#F4F7FB]">
      {/* Breaking news ticker */}
      {breaking && (
        <div className="bg-red-600 text-white py-2.5 px-4 flex items-center gap-3">
          <span className="flex-shrink-0 bg-white text-red-600 text-xs font-extrabold font-syne px-2 py-0.5 rounded flex items-center gap-1">
            <Zap size={11} /> {t("pages.aiTimes.breaking")}
          </span>
          <p className="text-sm font-dm font-medium truncate flex-1">{breaking.headline}</p>
          {breaking.sourceUrl && (
            <a
              href={breaking.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-shrink-0 text-white/80 text-xs underline hover:text-white"
            >
              {t("pages.aiTimes.source")}
            </a>
          )}
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center py-12">
          <span className="section-tag">TIBLOGICS</span>
          <h1
            className="text-4xl sm:text-5xl md:text-7xl text-[#0D1B2A] mt-3 tracking-widest font-bold"
            style={{ fontFamily: "var(--font-masthead)" }}
          >
            AI TIMES
          </h1>
          <p className="font-syne font-bold text-[#B8500A] text-xl md:text-2xl mt-2 tracking-wide">
            {t("pages.aiTimes.tagline")}
          </p>
          <p className="font-dm text-[#3A4A5C] text-base mt-2 max-w-xl mx-auto">
            {t("pages.aiTimes.intro")}
          </p>
        </div>

        {/* Search */}
        <div className="relative max-w-md mx-auto mb-8">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#7A8FA6]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={t("pages.aiTimes.searchLabel")}
            placeholder={t("pages.aiTimes.searchPlaceholder")}
            className="w-full pl-11 pr-4 py-3 bg-white border border-[#D2DCE8] rounded-2xl text-sm font-dm text-[#0D1B2A] placeholder:text-[#7A8FA6] focus:outline-none focus:ring-2 focus:ring-[#2251A3]/20 focus:border-[#2251A3] shadow-sm"
          />
        </div>

        {/* Category filter */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-8 scrollbar-hide">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-dm font-medium transition-all duration-200 ${
                category === cat
                  ? "bg-[#1B3A6B] text-white shadow-sm"
                  : "bg-[#EBF0FA] border border-[#D2DCE8] text-[#3A4A5C] hover:bg-[#1B3A6B] hover:border-[#1B3A6B] hover:text-white"
              }`}
            >
              {t(`pages.aiTimes.cat.${cat}`)}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white rounded-2xl overflow-hidden border border-[#D2DCE8] animate-pulse">
                <div className="h-44 bg-[#E8EFF8]" />
                <div className="p-5 space-y-3">
                  <div className="h-3 bg-[#E8EFF8] rounded w-1/3" />
                  <div className="h-5 bg-[#E8EFF8] rounded w-4/5" />
                  <div className="h-3 bg-[#E8EFF8] rounded w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-5xl mb-4">📰</p>
            <h3 className="font-syne font-bold text-xl text-[#0D1B2A] mb-2">{t("pages.aiTimes.empty.title")}</h3>
            <p className="font-dm text-[#7A8FA6] text-sm max-w-xs mx-auto">
              {t("pages.aiTimes.empty.body")}
            </p>
          </div>
        ) : (
          <>
            {/* Featured posts — 2 rotating articles */}
            {featuredPosts.length > 0 && showFeatured && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-10">
                {featuredPosts.map((fp, idx) => {
                  const imgFailed = idx === 0 ? featuredImgFailed : featured2ImgFailed;
                  const setImgFailed = idx === 0 ? setFeaturedImgFailed : setFeatured2ImgFailed;
                  return (
                    <Link key={fp.id} href={`/ai-times/${fp.slug}`} className="group block">
                      <div className="bg-white border border-[#D2DCE8] rounded-3xl overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 h-full flex flex-col">
                        <div className="h-52 flex-shrink-0 overflow-hidden relative">
                          {fp.coverImage && !imgFailed ? (
                            <CoverImg src={fp.coverImage} sizes="(max-width:768px) 100vw, 600px" alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" loading="eager" fetchPriority="high" decoding="sync" onError={() => setImgFailed(true)} />
                          ) : (
                            <div className={`${gradientClass(fp.coverGradient)} w-full h-full flex items-center justify-center`}>
                              <span className="text-7xl">{fp.coverEmoji}</span>
                            </div>
                          )}
                        </div>
                        <div className="p-6 flex flex-col flex-1 justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 mb-3">
                              <span className="bg-[#B8500A] text-white text-xs font-extrabold font-syne px-2.5 py-1 rounded-full uppercase tracking-wide">
                                {t("pages.aiTimes.featured")}
                              </span>
                              <CategoryBadge category={fp.category} />
                            </div>
                            <h2 className="font-syne font-extrabold text-xl text-[#0D1B2A] mb-2 group-hover:text-[#2251A3] transition-colors leading-tight line-clamp-2">
                              {fp.title}
                            </h2>
                            <p className="font-dm text-[#3A4A5C] text-sm leading-relaxed line-clamp-2">
                              {fp.excerpt}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-dm text-[#7A8FA6] mt-4">
                            <span className="flex items-center gap-1"><Clock size={12} /> {t("pages.aiTimes.minRead", { n: fp.readingTime })}</span>
                            <span>·</span>
                            <span>{timeAgo(fp.createdAt, locale, t)}</span>
                            {!!fp.comments && <><span>·</span><span className="flex items-center gap-1"><MessageCircle size={12} aria-hidden="true" /> {fp.comments === 1 ? t("pages.article.talk.countOne") : t("pages.article.talk.countOther", { n: fp.comments })}</span></>}
                            {fp.aiGenerated && <><span>·</span><span className="text-[#2251A3]">{t("pages.aiTimes.aiCurated")}</span></>}
                          </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Tips spotlight */}
            {showFeatured && (
              <TipsSpotlight posts={posts.filter((p) => p.category === "tips").slice(0, 3)} />
            )}

            {/* Post grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleGrid.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>

            {/* Load more */}
            {hiddenCount > 0 && (
              <div className="mt-10 text-center">
                <div className="flex items-center gap-4 mb-6">
                  <div className="flex-1 h-px bg-[#D2DCE8]" />
                  <span className="font-dm text-sm text-[#7A8FA6]">{hiddenCount === 1 ? t("pages.aiTimes.moreOne") : t("pages.aiTimes.moreMany", { n: hiddenCount })}</span>
                  <div className="flex-1 h-px bg-[#D2DCE8]" />
                </div>
                <button
                  onClick={() => void loadMore()}
                  disabled={loadingMore}
                  data-testid="ai-times-load-more"
                  className="inline-flex items-center gap-2 bg-white border border-[#D2DCE8] hover:border-[#2251A3] hover:text-[#2251A3] text-[#3A4A5C] font-dm font-medium text-sm px-8 py-3 rounded-2xl shadow-sm transition-all duration-200"
                >
                  {t("pages.aiTimes.loadMore", { n: Math.min(9, hiddenCount) })}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Newsletter signup */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16">
        <NewsletterSignup />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
        <SmartRecommendations currentPage="/ai-times" compact />
      </div>
    </div>
  );
}

function CategoryBadge({ category }: { category: string }) {
  const t = useT();
  const label = t(`pages.aiTimes.badge.${category}`);
  return (
    <span className={`${BADGE_CLASS[category] ?? "bg-[#EBF0FA] text-[#2251A3]"} text-xs font-medium font-dm px-2.5 py-1 rounded-full`}>
      {label.startsWith("pages.") ? category : label}
    </span>
  );
}

function PostCard({ post }: { post: BlogPost }) {
  const t = useT();
  const locale = useLocale();
  const [imgFailed, setImgFailed] = useState(false);
  return (
    <Link href={`/ai-times/${post.slug}`} className="group">
      <article className="bg-white border border-[#D2DCE8] rounded-2xl overflow-hidden hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 h-full flex flex-col">
        <div className="h-44 overflow-hidden relative">
          {post.coverImage && !imgFailed ? (
            <CoverImg
              src={post.coverImage}
              sizes="(max-width:640px) 100vw, (max-width:1024px) 50vw, 400px"
              alt=""
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              loading="lazy"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <div className={`${gradientClass(post.coverGradient)} w-full h-full flex items-center justify-center`}>
              <span className="text-6xl group-hover:scale-110 transition-transform duration-300">
                {post.coverEmoji}
              </span>
            </div>
          )}
        </div>
        <div className="p-5 flex flex-col flex-1">
          <CategoryBadge category={post.category} />
          <h3 className="font-syne font-bold text-base text-[#0D1B2A] mt-3 mb-2 group-hover:text-[#2251A3] transition-colors leading-snug line-clamp-2">
            {post.title}
          </h3>
          <p className="font-dm text-sm text-[#7A8FA6] leading-relaxed line-clamp-3 flex-1">
            {post.excerpt}
          </p>
          <div className="flex items-center gap-2 mt-4 text-xs font-dm text-[#7A8FA6]">
            <Clock size={11} />
            <span>{t("pages.aiTimes.min", { n: post.readingTime })}</span>
            <span>·</span>
            <span>{timeAgo(post.createdAt, locale, t)}</span>
            {!!post.comments && (
              <>
                <span>·</span>
                <span className="flex items-center gap-1" data-testid="card-comments" aria-label={post.comments === 1 ? t("pages.article.talk.countOne") : t("pages.article.talk.countOther", { n: post.comments })}>
                  <MessageCircle size={11} aria-hidden="true" /> {post.comments}
                </span>
              </>
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}

function NewsletterSignup() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email) return;
    setStatus("loading");
    setErrorMsg("");
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, firstName: firstName || undefined, source: "blog_page" }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(typeof data?.error === "string" ? data.error : "");
      }
      setStatus(res.ok ? "success" : "error");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="bg-gradient-to-br from-[#1B3A6B] to-[#2251A3] rounded-3xl px-5 py-10 sm:p-10 text-center">
      <span className="inline-block bg-[#F47C20]/20 text-[#F47C20] text-xs font-dm font-semibold px-3 py-1 rounded-full mb-4 uppercase tracking-wide">
        {t("pages.newsletter.badge")}
      </span>
      <h2 className="font-syne font-extrabold text-2xl md:text-3xl text-white mb-3">
        {t("pages.newsletter.title")}
      </h2>
      <p className="font-dm text-white/70 text-base max-w-lg mx-auto mb-7">
        {t("pages.newsletter.body")}
      </p>
      {status === "success" ? (
        <div className="inline-flex items-center gap-2 bg-white/10 text-white font-dm text-sm px-6 py-3 rounded-2xl">
          {t("pages.newsletter.success")}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
          <input
            type="text"
            placeholder={t("pages.newsletter.firstName")}
            aria-label={t("pages.newsletter.firstName")}
            value={firstName}
            onChange={e => setFirstName(e.target.value)}
            className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-white/40 font-dm text-sm focus:outline-none focus:border-white/50"
          />
          <input
            type="email"
            placeholder={t("pages.newsletter.email")}
            aria-label={t("pages.newsletter.email")}
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            className="flex-[2] min-w-0 px-4 py-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder:text-white/40 font-dm text-sm focus:outline-none focus:border-white/50"
          />
          <button type="submit" disabled={status === "loading"}
            className="flex items-center justify-center gap-2 bg-[#B8500A] hover:bg-[#9A4308] text-white font-dm font-semibold px-5 py-3 rounded-xl transition-colors disabled:opacity-70 flex-shrink-0"
          >
            {status === "loading" ? (
              <RefreshCw size={15} className="animate-spin" />
            ) : (
              <><Send size={14} /> {t("pages.newsletter.subscribe")}</>
            )}
          </button>
        </form>
      )}
      {status === "error" && (
        <p className="text-red-300 text-xs font-dm mt-3">{errorMsg || t("pages.newsletter.error")}</p>
      )}
      <p className="text-white/40 text-xs font-dm mt-4">{t("pages.newsletter.noSpam")}</p>
    </div>
  );
}

function TipsSpotlight({ posts }: { posts: BlogPost[] }) {
  const t = useT();
  if (posts.length === 0) return null;
  return (
    <div className="mb-10">
      <div className="flex items-center gap-2 mb-4">
        <span className="text-xl">💡</span>
        <h2 className="font-syne font-bold text-lg text-[#0D1B2A]">{t("pages.aiTimes.tips.title")}</h2>
        <Link href="#" onClick={() => {}} className="ml-auto shrink-0 text-xs text-[#2251A3] font-dm hover:underline">
          {t("pages.aiTimes.tips.viewAll")}
        </Link>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {posts.map((p) => (
          <Link key={p.id} href={`/ai-times/${p.slug}`} className="group bg-gradient-to-br from-purple-50 to-violet-50 border border-purple-100 rounded-2xl p-5 hover:shadow-md transition-all duration-200">
            <p className="font-syne font-bold text-sm text-[#0D1B2A] group-hover:text-purple-700 line-clamp-2 mb-2">
              {p.title}
            </p>
            <p className="font-dm text-xs text-[#7A8FA6] line-clamp-2">{p.excerpt}</p>
            <p className="text-xs text-purple-500 font-dm mt-3">{t("pages.aiTimes.tips.read", { n: p.readingTime })}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
