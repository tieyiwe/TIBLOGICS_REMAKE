// Structured data (schema.org JSON-LD) builders and a safe serializer.
//
// Rules this file keeps:
//   - Only real data. No AggregateRating or Review without real reviews, no
//     invented addresses, founding dates, client names or statistics.
//   - One set of stable @id values (lib/seo/site.ts) so entities on different
//     pages join up into one graph for search and AI engines.
//   - Output goes through serializeJsonLd, which escapes "<", ">" and "&" so
//     text from the database can never close the <script> tag (XSS).

import { ARFA_ID, FOUNDER_ID, SHOW_FOUNDER, LOGO_URL, OG_IMAGE, ORG, ORG_ID, SITE_NAME, SITE_URL, WEBSITE_ID, absUrl } from "./site";

export type JsonLdValue = string | number | boolean | null | undefined | JsonLdNode | JsonLdValue[];
export interface JsonLdNode {
  "@type"?: string | string[];
  "@id"?: string;
  [key: string]: JsonLdValue;
}
export interface JsonLdDocument extends JsonLdNode {
  "@context": "https://schema.org";
}

/** JSON for a <script type="application/ld+json">, safe to inline in HTML. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data, (_k, v) => (v === undefined || (Array.isArray(v) && v.length === 0) ? undefined : v))
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/** Wrap one node, or several as an @graph, in a document with @context. */
export function jsonLdDocument(nodes: JsonLdNode | JsonLdNode[]): JsonLdDocument {
  const list = (Array.isArray(nodes) ? nodes : [nodes]).filter(Boolean);
  if (list.length === 1) return { "@context": "https://schema.org", ...list[0] };
  return { "@context": "https://schema.org", "@graph": list };
}

const ref = (id: string): JsonLdNode => ({ "@id": id });

/** ISO 8601 duration for a number of hours ("PT14H30M"). */
export function isoHours(hours: number): string | undefined {
  if (!Number.isFinite(hours) || hours <= 0) return undefined;
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return `PT${h ? `${h}H` : ""}${m ? `${m}M` : ""}` || undefined;
}

/** Price string for an Offer from cents ("297.00"). */
export const priceFromCents = (cents: number) => (cents / 100).toFixed(2);

// ── Site-wide entities ─────────────────────────────────────────────────────

export function organizationNode(): JsonLdNode {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: SITE_NAME,
    url: SITE_URL,
    logo: { "@type": "ImageObject", "@id": `${SITE_URL}/#logo`, url: LOGO_URL, contentUrl: LOGO_URL, width: 512, height: 512, caption: SITE_NAME },
    image: OG_IMAGE,
    description: ORG.description,
    slogan: ORG.slogan,
    email: ORG.email,
    ...(SHOW_FOUNDER ? { founder: ref(FOUNDER_ID) } : {}),
    sameAs: [...ORG.sameAs],
    areaServed: ORG.areaServed.map((a) => ({ ...a })),
    knowsLanguage: [...ORG.serviceLanguages],
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer service",
        email: ORG.email,
        url: `${SITE_URL}/contact`,
        availableLanguage: [...ORG.serviceLanguages],
        areaServed: [...ORG.contactAreas],
      },
      {
        "@type": "ContactPoint",
        contactType: "sales",
        email: ORG.founderEmail,
        url: `${SITE_URL}/book`,
        availableLanguage: [...ORG.serviceLanguages],
        areaServed: [...ORG.contactAreas],
      },
    ],
    knowsAbout: [
      "Artificial intelligence", "AI agents", "Large language model integration",
      "Retrieval-augmented generation", "Workflow automation", "AI strategy",
      "AI readiness", "AI training", "Web development", "Mobile app development",
      "Cybersecurity", "Data analytics",
      "AI visibility", "Generative engine optimization (GEO)", "Answer engine optimization (AEO)",
      "AI search optimization", "Google AI Overviews", "ChatGPT search", "AI agent readiness",
      "llms.txt", "Structured data", "Technical SEO", "Agentic commerce", "AI shopping agents",
    ],
    // What it offers, so search and AI engines can name the tools and services.
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "TIBLOGICS services and tools",
      itemListElement: [
        ["Service", "AI visibility and done-for-you fixes", "/ai-visibility", "Get found, referenced and recommended by Google AI Overviews, ChatGPT, Claude, Gemini, Perplexity and AI agents: scans, a ready-to-use fix kit, or fixes implemented by the TIBLOGICS team."],
        ["Service", "AI agents and LLM integration", "/services", "Custom AI agents, retrieval-augmented generation and large language model integration."],
        ["Service", "Workflow automation", "/services", "Automation of repetitive business processes with AI."],
        ["Service", "Web and mobile development", "/services", "Full-stack websites, web apps and mobile apps."],
        ["Service", "AI strategy, training and consulting", "/services", "AI readiness audits, strategy and training, including the ARFA AI Academy."],
        ["SoftwareApplication", "Website AI Scanner", "/tools/scanner", "Free website scan: AI readiness, SEO, speed, security and lead capture, with the fixes."],
        ["SoftwareApplication", "AI Agent Readiness check", "/tools/ai-agent-ready", "Checks whether ChatGPT, Claude, Perplexity, Google and 20 AI agents can reach, read and act on a website, with a fix kit for the website's platform."],
        ["SoftwareApplication", "Readiness Monitor", "/tools/readiness-monitor", "Weekly rescans of a website and up to three competitors, with an email when something changes."],
        ["SoftwareApplication", "AI Product Cost Calculator", "/tools/calculator", "Estimates the cost of building and running an AI product."],
        ["SoftwareApplication", "Toolkit Live and Compliance Guard", "/tools/toolkit-live", "Industry AI prompt libraries filled in with the business's details, with a compliance check."],
      ].map(([type, name, path, description]) => ({
        "@type": "Offer",
        itemOffered: { "@type": type, name, description, url: absUrl(path), ...(type === "SoftwareApplication" ? { applicationCategory: "BusinessApplication", operatingSystem: "Web" } : { provider: ref(ORG_ID) }) },
      })),
    },
    subOrganization: ref(ARFA_ID),
  };
}

export function founderNode(): JsonLdNode {
  return {
    "@type": "Person",
    "@id": FOUNDER_ID,
    name: ORG.founder.name,
    jobTitle: ORG.founder.jobTitle,
    worksFor: ref(ORG_ID),
    url: `${SITE_URL}/about`,
  };
}

export function websiteNode(): JsonLdNode {
  return {
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: SITE_URL,
    name: SITE_NAME,
    description: ORG.description,
    publisher: ref(ORG_ID),
    inLanguage: [...ORG.siteLanguages],
    // AI Times reads ?search= on load (BlogPageClient), so this is a real search.
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/ai-times?search={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

/** ARFA, the TIBLOGICS AI Academy, as an educational organisation. */
export function arfaNode(): JsonLdNode {
  return {
    "@type": "EducationalOrganization",
    "@id": ARFA_ID,
    name: "ARFA AI Academy",
    alternateName: ["ARFA", "AI Readiness For All", "TIBLOGICS AI Academy"],
    url: `${SITE_URL}/learning-box`,
    logo: LOGO_URL,
    description:
      "ARFA (AI Readiness For All) is the TIBLOGICS AI Academy: self-paced AI certificate tracks with hands-on labs, module quizzes, a timed final exam and a human-reviewed capstone, in English and French.",
    parentOrganization: ref(ORG_ID),
    email: ORG.academyEmail,
    knowsLanguage: ["English", "French"],
  };
}

// ── Page-level helpers ────────────────────────────────────────────────────

export interface Crumb { name: string; path: string }

export function breadcrumbNode(items: Crumb[]): JsonLdNode {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: absUrl(c.path) })),
  };
}

export interface QA { q: string; a: string }

/** FAQPage. Only for questions and answers that are visible on the page. */
export function faqNode(items: QA[], path?: string): JsonLdNode {
  return {
    "@type": "FAQPage",
    ...(path ? { "@id": `${absUrl(path)}#faq`, url: absUrl(path) } : {}),
    mainEntity: items.map((x) => ({
      "@type": "Question",
      name: x.q,
      acceptedAnswer: { "@type": "Answer", text: x.a },
    })),
  };
}

export function webPageNode(o: { path: string; name: string; description?: string; type?: string; about?: string; inLanguage?: string }): JsonLdNode {
  const url = absUrl(o.path);
  return {
    "@type": o.type ?? "WebPage",
    "@id": `${url}#webpage`,
    url,
    name: o.name,
    description: o.description,
    isPartOf: ref(WEBSITE_ID),
    about: o.about ? ref(o.about) : undefined,
    publisher: ref(ORG_ID),
    inLanguage: o.inLanguage,
  };
}

export function serviceNode(o: { name: string; description: string; path?: string; serviceType?: string }): JsonLdNode {
  return {
    "@type": "Service",
    name: o.name,
    description: o.description,
    serviceType: o.serviceType ?? o.name,
    url: o.path ? absUrl(o.path) : undefined,
    provider: ref(ORG_ID),
    areaServed: ORG.areaServed.map((a) => ({ ...a })),
    availableLanguage: [...ORG.serviceLanguages],
  };
}

export interface CourseInput {
  slug: string;
  name: string;
  description: string;
  level: string;
  levelEnd?: string | null;
  estimatedHours: number;
  priceCents: number;
  currency?: string;
  certificateName: string;
  outcomes?: string[];
  audience?: string | null;
  image?: string | null;
  available: boolean;
  modules?: number;
  lessons?: number;
  /** The module outline, as shown in the page's curriculum. */
  syllabus?: Array<{ name: string; description?: string | null; minutes?: number | null }>;
}

const LEVEL_NAME: Record<string, string> = {
  starter: "Beginner",
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

/** Course + CourseInstance + Offer, per Google's Course info guidelines. */
export function courseNode(c: CourseInput): JsonLdNode {
  const url = absUrl(`/learning-box/${c.slug}`);
  const level = LEVEL_NAME[c.level] ?? c.level;
  const levelEnd = c.levelEnd ? LEVEL_NAME[c.levelEnd] ?? c.levelEnd : null;
  const offer: JsonLdNode = {
    "@type": "Offer",
    category: "Paid",
    price: priceFromCents(c.priceCents),
    priceCurrency: c.currency ?? "USD",
    availability: c.available ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
    url,
    // Delivered online: free instant delivery, no returns (as for store downloads).
    ...digitalOfferTerms(c.currency),
  };
  return {
    "@type": "Course",
    "@id": `${url}#course`,
    url,
    name: c.name,
    description: c.description,
    courseCode: c.slug,
    provider: { "@type": "EducationalOrganization", "@id": ARFA_ID, name: "ARFA AI Academy", url: `${SITE_URL}/learning-box` },
    publisher: ref(ORG_ID),
    inLanguage: ["en", "fr"],
    availableLanguage: ["English", "French"],
    educationalLevel: levelEnd && levelEnd !== level ? `${level} to ${levelEnd}` : level,
    teaches: c.outcomes?.length ? c.outcomes : undefined,
    audience: c.audience ? { "@type": "Audience", audienceType: c.audience } : undefined,
    timeRequired: isoHours(c.estimatedHours),
    image: c.image ? absUrl(c.image) : OG_IMAGE,
    isAccessibleForFree: false,
    educationalCredentialAwarded: {
      "@type": "EducationalOccupationalCredential",
      name: c.certificateName,
      credentialCategory: "Certificate",
      recognizedBy: ref(ARFA_ID),
    },
    offers: [offer],
    // Google's Course info: courseMode plus courseWorkload (self-paced, so no
    // courseSchedule). No instructor: schema.org expects a Person there, and
    // naming one would not be true of a self-paced track.
    hasCourseInstance: [
      {
        "@type": "CourseInstance",
        courseMode: "Online",
        courseWorkload: isoHours(c.estimatedHours),
        inLanguage: ["en", "fr"],
        offers: offer,
      },
    ],
    // The module outline, the same titles the curriculum section shows.
    syllabusSections: c.syllabus?.length
      ? c.syllabus.map((m) => ({
          "@type": "Syllabus",
          name: m.name,
          description: m.description || undefined,
          timeRequired: m.minutes ? isoHours(m.minutes / 60) : undefined,
        }))
      : undefined,
  };
}

export function itemListNode(o: { name: string; path?: string; items: Array<{ url: string; name?: string }> }): JsonLdNode {
  return {
    "@type": "ItemList",
    name: o.name,
    url: o.path ? absUrl(o.path) : undefined,
    numberOfItems: o.items.length,
    itemListElement: o.items.map((it, i) => ({ "@type": "ListItem", position: i + 1, url: absUrl(it.url), name: it.name })),
  };
}

export interface ProductInput {
  slug: string;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  images: string[];
  category?: string;
  sku?: string | null;
  inStock: boolean;
  digital: boolean;
  /** Sale end, when a sale price applies (priceValidUntil). */
  priceValidUntil?: string;
}

/** Product + Offer. No ratings: there are no real reviews to mark up. */
export function productNode(p: ProductInput): JsonLdNode {
  const url = absUrl(`/store/${p.slug}`);
  return {
    "@type": "Product",
    "@id": `${url}#product`,
    url,
    name: p.name,
    description: p.description,
    image: p.images.length ? p.images.map((i) => absUrl(i)) : [OG_IMAGE],
    sku: p.sku ?? p.slug,
    category: p.category,
    brand: { "@type": "Brand", name: SITE_NAME },
    offers: {
      "@type": "Offer",
      url,
      price: priceFromCents(p.priceCents),
      priceCurrency: p.currency || "USD",
      availability: p.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      priceValidUntil: p.priceValidUntil,
      seller: ref(ORG_ID),
      // Digital items: delivered by download, so free and instant shipping,
      // and the store's terms (digital sales are final). Google Merchant
      // Center reads these from the page as well as from the feed
      // (app/google-merchant.xml).
      ...(p.digital ? digitalOfferTerms(p.currency) : {}),
    },
  };
}

/**
 * Digital items (store downloads, ARFA courses): delivered online, so free
 * and instant shipping, and no returns (digital sales are final, per the
 * Terms). Google Merchant Center reads these from the page as well as from
 * the feed (app/google-merchant.xml).
 */
export function digitalOfferTerms(currency?: string | null): JsonLdNode {
  return {
    shippingDetails: MERCHANT_COUNTRIES.map((c) => ({
      "@type": "OfferShippingDetails",
      shippingRate: { "@type": "MonetaryAmount", value: "0", currency: currency || "USD" },
      shippingDestination: { "@type": "DefinedRegion", addressCountry: c },
      deliveryTime: {
        "@type": "ShippingDeliveryTime",
        handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
        transitTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 0, unitCode: "DAY" },
      },
    })),
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      applicableCountry: MERCHANT_COUNTRIES,
      returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
      merchantReturnLink: absUrl("/terms"),
    },
  };
}

/**
 * Countries the store sells to in Google Merchant Center (shipping and
 * returns are declared for each). MERCHANT_COUNTRIES="US,GB,NG" overrides.
 */
export const MERCHANT_COUNTRIES: string[] = (process.env.MERCHANT_COUNTRIES || "US")
  .split(",")
  .map((c) => c.trim().toUpperCase())
  .filter((c) => /^[A-Z]{2}$/.test(c));

export function softwareAppNode(o: {
  name: string;
  description: string;
  path: string;
  /** Distinct fragment when two apps share a page ("compliance-guard"). */
  fragment?: string;
  category?: string;
  priceCents?: number | null;
  recurring?: "month" | null;
  free?: boolean;
}): JsonLdNode {
  const url = absUrl(o.path);
  const offer: JsonLdNode | undefined = o.free
    ? { "@type": "Offer", price: "0", priceCurrency: "USD", url }
    : o.priceCents && o.priceCents > 0
      ? {
          "@type": "Offer",
          price: priceFromCents(o.priceCents),
          priceCurrency: "USD",
          url,
          ...(o.recurring
            ? { priceSpecification: { "@type": "UnitPriceSpecification", price: priceFromCents(o.priceCents), priceCurrency: "USD", unitCode: "MON", referenceQuantity: { "@type": "QuantitativeValue", value: 1, unitCode: "MON" } } }
            : {}),
        }
      : undefined;
  return {
    "@type": "SoftwareApplication",
    "@id": `${url}#${o.fragment ?? "app"}`,
    name: o.name,
    description: o.description,
    url,
    applicationCategory: o.category ?? "BusinessApplication",
    operatingSystem: "Web browser",
    provider: ref(ORG_ID),
    publisher: ref(ORG_ID),
    offers: offer,
    isAccessibleForFree: o.free ? true : undefined,
  };
}

// ── Reviews (lib/reviews) ─────────────────────────────────────────────────

export interface ReviewInput {
  id: string;
  /** First name only: what the reviewer agreed to publish. */
  author: string;
  quote: string;
  rating: number;
  approvedAt: string;
  locale: string;
}

/**
 * Real, approved reviews shown on the page, each reviewing `itemId` (the
 * Organization, or ARFA on the Learning Box). An AggregateRating is added to
 * that entity only from 3 published reviews; `aggregate` covers every
 * published review in scope, not only those shown.
 */
export function reviewNodes(o: {
  itemId: string;
  itemType: string;
  reviews: ReviewInput[];
  aggregate?: { count: number; average: number } | null;
}): JsonLdNode[] {
  if (o.reviews.length === 0) return [];
  const nodes: JsonLdNode[] = o.reviews.map((r) => ({
    "@type": "Review",
    "@id": `${SITE_URL}/#review-${r.id}`,
    author: { "@type": "Person", name: r.author },
    reviewBody: r.quote,
    reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
    itemReviewed: ref(o.itemId),
    datePublished: r.approvedAt.slice(0, 10),
    inLanguage: r.locale,
    publisher: ref(ORG_ID),
  }));
  // The reviewed entity (merged by @id with the full node elsewhere on the
  // page), so the reviews always form one @graph with it.
  const item: JsonLdNode = { "@type": o.itemType, "@id": o.itemId };
  if (o.aggregate && o.aggregate.count >= 3) {
    item.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Math.round(o.aggregate.average * 10) / 10,
      reviewCount: o.aggregate.count,
      bestRating: 5,
      worstRating: 1,
    };
  }
  return [item, ...nodes];
}
