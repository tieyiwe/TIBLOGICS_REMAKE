import { jsonObject } from "@/lib/http/body";
import { staffAiLimit } from "@/lib/rate-limit";
export const maxDuration = 120;
import { translateArticleSoon } from "@/lib/i18n/sources/blog";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { streamChat } from "@/lib/claude";
import { requireAdmin } from "@/lib/require-admin";
import { assignCoverImage } from "@/lib/blog-cover";
import { escapeAiText, sanitizeAiHtml } from "@/lib/ai-html";
import { INDEXNOW_SECTIONS, indexNowSoon } from "@/lib/seo/indexnow";

const CATEGORY_MAP: Record<string, { emoji: string; gradient: string }> = {
  "breaking":    { emoji: "⚡", gradient: "from-red-600 to-orange-500" },
  "ai-business": { emoji: "💼", gradient: "from-[#1B3A6B] to-[#2251A3]" },
  "tips":        { emoji: "💡", gradient: "from-purple-600 to-violet-500" },
  "tools":       { emoji: "🔧", gradient: "from-teal-600 to-emerald-500" },
  "case-studies":{ emoji: "📊", gradient: "from-[#F47C20] to-yellow-500" },
  "industry":    { emoji: "🌐", gradient: "from-slate-600 to-gray-500" },
  "advanced-tech": { emoji: "🚀", gradient: "from-indigo-700 to-cyan-500" },
};

const VALID_CATEGORIES = new Set(Object.keys(CATEGORY_MAP));

export async function POST(req: NextRequest) {
  // Staff only. This was public: anyone could send a title and it would write
  // an article with a paid model and publish it live on AI Times under the
  // TIBLOGICS name. Its only real caller is the admin News Agent page.
  const unauth = await requireAdmin();
  if (unauth) return unauth;
  const slow = await staffAiLimit("blog-generate");
  if (slow) return slow;

  try {
    const body = await jsonObject(req);
    const { title, sourceUrl, source } = body;

    // Input validation with strict length limits
    if (!title || typeof title !== "string") {
      return NextResponse.json({ error: "title required" }, { status: 400 });
    }
    if (title.length > 300) {
      return NextResponse.json({ error: "title too long (max 300 chars)" }, { status: 400 });
    }
    if (sourceUrl !== undefined && (typeof sourceUrl !== "string" || sourceUrl.length > 500)) {
      return NextResponse.json({ error: "sourceUrl too long" }, { status: 400 });
    }
    if (source !== undefined && (typeof source !== "string" || source.length > 200)) {
      return NextResponse.json({ error: "source too long" }, { status: 400 });
    }

    const prompt = `Write an informative, engaging blog post for TIBLOGICS (an AI consultancy blog) based on this topic:

Title: "${title}"
${source ? `Source: ${source}` : ""}

Requirements:
- 450-600 words
- Opening paragraph (no heading needed at start)
- 3-4 subheadings using <h2> tags
- Include a "What This Means for Small Businesses" section
- End with one actionable takeaway
- Tone: expert but accessible
- Use HTML tags: <h2>, <p>, <ul>, <li>, <strong>
- Do NOT use markdown — only HTML tags

Return ONLY a valid JSON object (no markdown fences, no extra text):
{
  "excerpt": "One compelling sentence, max 160 chars",
  "content": "<p>...</p><h2>...</h2>...",
  "category": "ai-business",
  "tags": ["ai", "business"],
  "imageQuery": "2-3 keywords for a relevant cover photo (e.g. 'artificial intelligence robot', 'business technology laptop')"
}

category must be one of: breaking, ai-business, tips, tools, case-studies, industry, advanced-tech
Use "advanced-tech" for frontier technology beyond AI software (chips and semiconductors, quantum computing, robotics, autonomous vehicles and drones, space, biotech and health tech, energy and climate tech, AR/VR, next-generation networks, brain-computer interfaces). If the topic is advanced tech, replace the small-business section with "What This Means for Businesses and People".`

    let generated: { excerpt: string; content: string; category: string; tags: string[]; imageQuery?: string };

    try {
      const raw = await streamChat(
        [{ role: "user", content: prompt }],
        "You are a professional AI technology journalist. Return only valid JSON — no markdown, no extra commentary.",
        3000,
        "article-admin",
      );
      const clean = raw.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
      const jsonMatch = clean.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON found");
      generated = JSON.parse(jsonMatch[0]);
      if (typeof generated.content !== "string" || generated.content.length < 100) throw new Error("Content too short");
      // Model-written HTML is published as-is on the public article page.
      generated.content = sanitizeAiHtml(generated.content);
      // Enforce category whitelist
      if (!VALID_CATEGORIES.has(generated.category)) generated.category = "industry";
    } catch (err) {
      // Nothing is saved: a made-up two-line stub used to be published here.
      console.error("[blog/generate-post]", err instanceof Error ? err.message : err);
      return NextResponse.json({ error: "The article could not be written. Nothing was published. Try again." }, { status: 502 });
    }

    const meta = CATEGORY_MAP[generated.category] ?? CATEGORY_MAP["industry"];

    const baseSlug = title
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 70);

    // Every candidate (`baseSlug`, `baseSlug-1`, …) shares the prefix, so one
    // query covers them all instead of a findUnique per attempt.
    const takenSlugs = new Set(
      (await prisma.blogPost.findMany({ where: { slug: { startsWith: baseSlug } }, select: { slug: true } }))
        .map((p) => p.slug),
    );
    let slug = baseSlug;
    let i = 1;
    while (takenSlugs.has(slug)) {
      slug = `${baseSlug}-${i++}`;
    }

    // Cover image. The old source.unsplash.com endpoint was retired by
    // Unsplash, so this fetch always failed and every generated article was
    // saved with no cover. Now drawn from a fixed pool, and guaranteed not to
    // collide with an image another article is already using.
    const cover = await assignCoverImage(slug);
    const coverImage = cover.url;

    const wordCount = generated.content.replace(/<[^>]*>/g, "").split(/\s+/).length;

    const post = await prisma.blogPost.create({
      data: {
        slug,
        title: title.slice(0, 300),
        excerpt: (generated.excerpt ?? "").slice(0, 300),
        content: generated.content,
        category: generated.category,
        tags: (Array.isArray(generated.tags) ? generated.tags : []).slice(0, 10),
        coverImage,
        coverEmoji: meta.emoji,
        coverGradient: meta.gradient,
        author: "Echelon AI",
        readingTime: Math.max(1, Math.ceil(wordCount / 200)),
        featured: false,
        published: true,
        aiGenerated: true,
        sourceUrl: sourceUrl ? sourceUrl.slice(0, 500) : null,
        sourceTitle: source ? source.slice(0, 200) : null,
      },
    });
    translateArticleSoon(post);
    // Tell Bing/ChatGPT search and other IndexNow engines (no-op without INDEXNOW_KEY).
    indexNowSoon(INDEXNOW_SECTIONS.article(post.slug));

    return NextResponse.json({ post }, { status: 201 });
  } catch (err) {
    console.error("Generate post error:", err);
    return NextResponse.json({ error: "Failed to generate post" }, { status: 500 });
  }
}
