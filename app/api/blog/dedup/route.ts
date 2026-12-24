import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";

// POST, staff only. This was a public GET that deletes articles: anyone could
// trigger it, and so could anything that merely fetches a URL (a crawler, a
// link preview, a browser prefetch). A destructive action must never be a GET.
export async function POST() {
  const unauth = await requireAdmin();
  if (unauth) return unauth;

  try {
    // Find all posts grouped by normalised title (lowercase, stripped punctuation)
    const allPosts = await prisma.blogPost.findMany({
      select: { id: true, title: true, content: true, createdAt: true, aiGenerated: true },
      orderBy: { createdAt: "asc" },
    });

    const seen = new Map<string, { id: string; contentLen: number; aiGenerated: boolean }>();
    const toDelete: string[] = [];

    for (const post of allPosts) {
      const key = post.title.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").trim().replace(/\s+/g, " ");
      if (!key) continue; // nothing to compare
      const existing = seen.get(key);
      if (!existing) {
        seen.set(key, { id: post.id, contentLen: post.content.length, aiGenerated: post.aiGenerated });
      } else {
        // Never delete a manually-written article (aiGenerated: false) — always keep it
        if (!post.aiGenerated && existing.aiGenerated) {
          // New post is manual, existing is AI — delete existing
          toDelete.push(existing.id);
          seen.set(key, { id: post.id, contentLen: post.content.length, aiGenerated: post.aiGenerated });
        } else if (post.aiGenerated && !existing.aiGenerated) {
          // New post is AI, existing is manual — delete new
          toDelete.push(post.id);
        } else if (!post.aiGenerated) {
          // Two articles someone wrote: which one goes is theirs to decide.
          continue;
        } else {
          // Both same type — keep the one with more content
          if (post.content.length > existing.contentLen) {
            toDelete.push(existing.id);
            seen.set(key, { id: post.id, contentLen: post.content.length, aiGenerated: post.aiGenerated });
          } else {
            toDelete.push(post.id);
          }
        }
      }
    }

    if (toDelete.length === 0) {
      return NextResponse.json({ message: "No duplicates found", removed: 0 });
    }

    await prisma.blogPost.deleteMany({ where: { id: { in: toDelete } } });

    return NextResponse.json({ message: `Removed ${toDelete.length} duplicate posts`, removed: toDelete.length });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
