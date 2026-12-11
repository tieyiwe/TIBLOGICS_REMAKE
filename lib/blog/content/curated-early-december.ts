// Researched articles for early December 2026 (news of November 25 to
// December 5). Same rules as curated.ts: every factual claim checked against
// at least two outlets or the organisation's own statement; single-source
// claims are attributed; where outlets disagree, the article says so. Every
// article carries an ARFA Academy ad (the owner's standing request).

import type { CuratedArticle } from "./curated";
import { arfaAd } from "./arfa-ad";

const ARTICLES: CuratedArticle[] = [
  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "ai-data-centers-in-space-nvidia-spacex-google-china-december-2026",
    title: "AI Data Centers Are Heading to Space. Nvidia, SpaceX, Google and China Just Made It Real.",
    excerpt:
      "In one week, Nvidia unveiled a space-qualified AI supercomputer built with SpaceX, and US regulators cleared SpaceX's plan for up to a million compute satellites. Google already has a chip answering from orbit and China runs a computing constellation. What is real, what is hype, and what it means for your business.",
    category: "advanced-tech",
    featured: true,
    coverImage: "/covers/space-datacenters.png",
    newsDate: "2026-12-02",
    tags: ["data centers", "space", "nvidia", "spacex", "google", "starcloud", "china", "ai infrastructure", "energy"],
    content: `<p>For two years, "data centers in space" sounded like a pitch deck joke. Over the last week of November and the first days of December 2026 it became an industry plan with names, hardware and a regulator's signature. AI needs electricity and cooling on a scale the ground is struggling to supply, and a growing list of companies now believes part of the answer is in orbit. Here is what actually happened, who is doing what, and what is still unproven.</p>

<div class="art-stats">
<div class="art-stat"><span class="art-stat-num">72</span><span class="art-stat-label">Rubin GPUs in Nvidia's space system</span></div>
<div class="art-stat"><span class="art-stat-num">1M</span><span class="art-stat-label">satellites the FCC conditionally cleared for SpaceX</span></div>
<div class="art-stat"><span class="art-stat-num">4</span><span class="art-stat-label">Google TPUs already working in orbit</span></div>
</div>

<h2>Nvidia and SpaceX: a supercomputer built for orbit</h2>
<p>On December 1, at its GTC conference in Washington, Nvidia announced a <strong>Space Computing</strong> platform developed with SpaceX. Its centrepiece, called <strong>Kyber Galaxy</strong>, is a space-qualified version of Nvidia's top Vera Rubin NVL72 system: 72 Rubin GPUs and 36 Vera CPUs, with liquid-cooling loops, deployable radiators to shed heat into space and solar power. Developers would use the same CUDA software they use on Earth, which matters: it means AI code would not need to be rewritten to run in orbit.</p>
<p>Two cautions. Nvidia describes the products as in development and available "when-and-if-available", and it gave <strong>no timetable, no unit count and no pricing</strong>. Some outlets report a 2027 target; Nvidia itself has not confirmed a date.</p>

<h2>The regulator says yes: up to a million satellites</h2>
<p>A week earlier, on November 25, the US Federal Communications Commission <strong>conditionally approved</strong> SpaceX's plan to launch up to one million satellites for orbital data centers. The approval is not a blank cheque: SpaceX's plans for handling debris for satellites above 600 km have not yet been approved, and the company must still satisfy those conditions. SpaceX's first AI satellite is known as "AI1", and Elon Musk has said the solar and radiator technology comes from the company's Starlink V3 satellites. SpaceX announced in February that it had acquired Musk's AI company xAI, which gives it its own demand for the compute.</p>

<h2>Google: a chip that already answers from orbit</h2>
<p>Google's research effort, <strong>Project Suncatcher</strong>, is further along than most people realise. A prototype satellite built with Planet and carrying four of Google's TPU AI chips launched on October 1 on SpaceX's Transporter-18 mission. On October 30, Google CEO Sundar Pichai said it had produced its first complete response from orbit: a haiku written by a Gemma model running on the TPU.</p>
<p>That is a first step, not a data center. Google has not yet published results on how the chips cope with radiation or how well they are cooled. Its next planned step is a pair of satellites linked by lasers in 2027; the much larger 81-satellite cluster described in its research paper remains a concept.</p>

<h2>Starcloud: the start-up that went first</h2>
<p>Starcloud, a start-up backed by Nvidia, launched <strong>Starcloud-1</strong> in November 2025 with an Nvidia H100 GPU on board and, according to CNBC, trained the first AI model in orbit the following month. In August 2026 it raised $250 million at a $2.3 billion valuation, with Nvidia taking part, and it plans to use Nvidia's Space-1 Vera Rubin module, which Nvidia says delivers 25 times the in-space compute of an H100. Its long-term plan is huge (up to 88,000 satellites and 20 gigawatts) and its FCC application was accepted for review in March. The launch date of Starcloud-2 has not been confirmed.</p>

<h2>China is not waiting</h2>
<p>China's <strong>Three-Body Computing Constellation</strong>, run by Zhejiang Lab and the company ADA Space, put its first 12 satellites in orbit in May 2025 and completed in-orbit testing early in 2026. In July, China Daily reported a combined capacity of 5 POPS (peta-operations per second) and 20 AI models on board, including an 8-billion-parameter model for analysing satellite imagery. A satellite tracker reports eight more satellites joined in October; Chinese officials have not given a full count.</p>

<h2>Why put computers in space at all?</h2>
<ul>
<li><strong>Power:</strong> in the right orbit, solar panels get sunlight almost all the time, with no night, no clouds and no fight for a connection to a crowded power grid.</li>
<li><strong>Cooling:</strong> heat can be radiated into space instead of using millions of litres of water.</li>
<li><strong>Space on the ground:</strong> no land to buy, no local opposition, no years of permits.</li>
</ul>

<h2>The hard part</h2>
<ul>
<li><strong>Heat:</strong> space is cold, but there is no air to carry heat away. Everything must be radiated, which needs very large radiators. This is the engineering problem most experts point to first.</li>
<li><strong>Radiation:</strong> cosmic rays flip bits and wear out chips. Results from Google and others will show how much protection costs.</li>
<li><strong>Launch cost:</strong> the economics depend on rockets becoming far cheaper, which is why SpaceX's Starship is central to the story.</li>
<li><strong>Repairs:</strong> a broken server on Earth is a technician's morning. In orbit, it is usually a write-off.</li>
<li><strong>Latency and debris:</strong> orbit adds delay for some uses, and a million new satellites raise real questions about collisions and space junk, which is exactly where the FCC attached conditions.</li>
</ul>

<h2>What it means for a small business</h2>
<p>Nothing changes for your business this year. You will not be renting a server in orbit in 2027. But three things are worth watching:</p>
<ul>
<li><strong>The price of AI.</strong> The biggest cost of AI is energy. If orbital power works at scale, it adds supply and should keep pressure on the price of AI tools and cloud services.</li>
<li><strong>Satellite data.</strong> The first real uses are processing satellite images in orbit and sending down only the answer: crop health, flood maps, shipping and construction tracking. Services built on that will get faster and cheaper, which matters for agriculture, insurance, logistics and property businesses.</li>
<li><strong>Where your data lives.</strong> Data protection rules assume data sits in a country. Orbit will test that, so expect new questions in contracts with AI providers in a few years.</li>
</ul>
<p>The honest summary: the hardware is announced, the regulator has opened the door, and a few chips are already working in orbit. Whether space data centers become cheaper than ground ones is still unproven, and the first answers will come from the test missions planned for 2027.</p>

${arfaAd({
  hook: "Orbit, chips, energy: AI's next chapter is infrastructure. Understand how it works.",
  body: "ARFA's AI and Machine Learning Fundamentals track explains how AI models are trained and run, why they need so much computing power and energy, and what that means for the cost and choice of the tools your business uses.",
  track: { slug: "ai-ml-fundamentals", label: "AI and Machine Learning Fundamentals" },
})}`,
    sources: [
      { label: "Nvidia newsroom: Nvidia launches Vera Rubin NVL72 Space Computing platform", url: "https://nvidianews.nvidia.com/news/nvidia-launches-vera-rubin-nvl72-space-computing-platform" },
      { label: "Forbes: Nvidia and SpaceX unveil Kyber Galaxy to put 72 Rubin GPUs in orbit", url: "https://www.forbes.com/sites/jonmarkman/2026/12/02/nvidia--spacex-unveil-kyber-galaxy-to-put-72-rubin-gpus-in-orbit/" },
      { label: "DCD: Nvidia and SpaceX collaborate on orbital data center compute platform", url: "https://datacenterdynamics.com/en/news/nvidia-and-spacex-collaborate-on-orbital-data-center-compute-platform-dubbed-space-computing" },
      { label: "TechCrunch: FCC approves SpaceX plan to put AI data centers in space", url: "https://techcrunch.com/2026/11/25/fcc-approves-spacex-plan-to-put-ai-data-centers-in-space/" },
      { label: "Light Reading: SpaceX's orbital AI data center plan", url: "https://www.lightreading.com/data-centers/musk-magic-not-needed-for-spacex-s-orbital-ai-data-center-plan" },
      { label: "Unite.AI: Project Suncatcher's orbiting TPU delivers its first AI-generated haiku", url: "https://www.unite.ai/project-suncatchers-orbiting-tpu-delivers-its-first-ai-generated-haiku/" },
      { label: "OfficeChai: Google runs inference from a TPU in space under Project Suncatcher", url: "https://officechai.com/ai/google-successfully-runs-inference-from-a-tpu-in-space-under-project-suncatcher/" },
      { label: "CNBC: Nvidia-backed Starcloud trains first AI model in space", url: "https://www.cnbc.com/2025/12/10/nvidia-backed-starcloud-trains-first-ai-model-in-space-orbital-data-centers.html" },
      { label: "TechCrunch: Starcloud raises money for orbital data centers", url: "https://techcrunch.com/2026/08/21/starcloud-raises-200-million-for-orbital-data-centers-as-launch-options-dry-up/" },
      { label: "Business Wire: Starcloud raises $250 million at a $2.3 billion valuation", url: "https://www.businesswire.com/news/home/20260821884035/en/Starcloud-Raises-%24250-Million-at-%242.3-Billion-Valuation-to-Scale-AI-with-Orbital-Data-Centers" },
      { label: "SatNews: China completes in-orbit testing of Three-Body AI computing constellation", url: "https://satnews.com/2026/02/16/china-completes-in-orbit-testing-of-three-body-ai-computing-constellation/" },
      { label: "China Daily: space computing constellation", url: "http://europe.chinadaily.com.cn/a/202607/29/WS6a6951fea310986e2b467d72.html" },
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "is-encryption-cooked-ai-cryptography-findings-what-businesses-should-do",
    title: "\"Encryption Is Cooked\"? What AI Really Found, and What Your Business Should Do Now",
    excerpt:
      "AI models from Anthropic and OpenAI found new mathematical weaknesses in cryptography, and the NSA, CISA and eight tech giants told everyone to upgrade. Your data is not exposed today. Here is what was found, what officials say, and the five steps to take.",
    category: "breaking",
    featured: true,
    coverImage: "/covers/encryption-ai.png",
    newsDate: "2026-12-05",
    tags: ["cybersecurity", "encryption", "post-quantum", "anthropic", "openai", "nsa", "cisa", "nist", "small business"],
    content: `<p>"Encryption is cooked." That phrase spread fast in the first week of December 2026, after AI companies revealed that their newest models had found new weaknesses in the mathematics that protects the internet. Bitcoin fell, rumours flew, and the US government issued a joint warning. The real story is more measured, but it is also a clear signal that every business should start a job most have been putting off. Here is what happened, separated from the noise.</p>

<div class="art-stats">
<div class="art-stat"><span class="art-stat-num">0</span><span class="art-stat-label">practical attacks on today's systems, per officials</span></div>
<div class="art-stat"><span class="art-stat-num">8</span><span class="art-stat-label">tech companies backing a fast upgrade</span></div>
<div class="art-stat"><span class="art-stat-num">2030</span><span class="art-stat-label">when NIST starts retiring old algorithms</span></div>
</div>

<h2>What Anthropic's models found</h2>
<p>Around November 30, Anthropic published four research papers. Unreleased Claude models had found a new theoretical attack on the <strong>structured lattice problems</strong> that underpin ML-KEM and ML-DSA, the new "post-quantum" standards that are supposed to protect data against future quantum computers.</p>
<p>The details matter more than the headline:</p>
<ul>
<li>The attack needs a <strong>large quantum computer that does not exist</strong>, and it would be far more costly than attacks already known.</li>
<li>It does <strong>not</strong> make attacks with ordinary computers any easier.</li>
<li>Anthropic said the findings "do not have practical, real-world consequences for today's security systems". A 21-member review group of cryptographers that examined them found no significant compromise.</li>
<li>The UK's National Cyber Security Centre said on December 1 that the finding "does not represent a threat". Cryptographer Daniele Micciancio of UC San Diego called it a significant discovery, but not an imminent threat.</li>
</ul>
<p>The practical advice that came out of it: where you can choose, pick the strongest setting, for example ML-KEM-1024 rather than ML-KEM-512.</p>

<h2>The joint warning: upgrade, and quickly</h2>
<p>On December 2, the NSA, the US cybersecurity agency CISA and the White House Office of the National Cyber Director said AI companies had disclosed discoveries affecting "some cryptography currently in use". They said these "do not present an immediate and widespread threat", but that industry and government must upgrade quickly. The NSA separately told operators of national security systems to "immediately accelerate" their move to quantum-resistant encryption.</p>
<p>Eight companies (Amazon, Anthropic, Apple, Cloudflare, Google, Microsoft, OpenAI and Oracle) publicly backed a fast migration to NIST's post-quantum standards. Germany's federal security office, the BSI, also said it saw no immediate large-scale threat.</p>

<h2>OpenAI's findings, and the part nobody agrees on</h2>
<p>On December 5, OpenAI and Anthropic said their researchers had <strong>independently</strong> found mathematical weaknesses in some of the cryptography used on the internet while testing unreleased models. Both said the findings are not an immediate threat and that they reported them to the US government, with access to the details restricted.</p>
<p>This is where reporting gets murky. Outlets disagree on whether the older, widely used systems <strong>RSA and elliptic-curve cryptography</strong> are among those affected; neither company has said so publicly. Cloudflare's CEO suggested in a public reply that businesses should treat RSA and elliptic-curve keys as possibly affected, then deleted the reply. Until the details are published, nobody outside the companies and the government knows exactly which systems are concerned. Treat any article that claims to know for certain with caution.</p>
<p>Some context explains the alarm. The week before, rumours circulated that an AI system had cracked the famous P versus NP problem, which Axios reported; nothing of the kind has been shown. Bitcoin fell the day after the joint statement, The Free Press reported. And Time reported that OpenAI had told researchers to stop using its AI for mathematics aimed at breaking cryptography.</p>

<h2>Why this matters even if nothing is broken today</h2>
<p>The real lesson is speed. AI is now finding results in advanced mathematics that would have taken human researchers years. Encryption depends on certain mathematical problems staying hard. If AI keeps chipping away at them, the safe window for old algorithms shrinks, and so does the time you have to upgrade.</p>
<p>There is also the "harvest now, decrypt later" risk: attackers can copy encrypted data today and keep it until they can open it. Anything that must stay secret for ten years or more (contracts, medical records, intellectual property, customer data) is already exposed to that risk if it travels with old encryption.</p>

<h2>The deadlines were already set</h2>
<ul>
<li><strong>NIST</strong> (the US standards body), in its report IR 8547: public-key algorithms that quantum computers can break are deprecated after 2030 and disallowed after 2035.</li>
<li><strong>US federal agencies</strong> must use post-quantum key exchange by December 31, 2030 and post-quantum signatures by December 31, 2031.</li>
<li><strong>The European Union</strong> asks member states for national plans by the end of 2026 and for high-risk systems to move by 2030.</li>
</ul>
<p>This week's news did not move those dates, but officials are now plainly asking everyone to move faster than them.</p>

<h2>Five steps for a small business</h2>
<ol>
<li><strong>Do not panic, and do not buy "AI-proof encryption" from a cold call.</strong> Your bank, email and website are not open today. Scammers will use this story.</li>
<li><strong>Update everything.</strong> Browsers, operating systems, VPNs, routers and your website's server software. Chrome, Firefox, Safari and Cloudflare already use hybrid post-quantum encryption for many connections, but only on up-to-date software.</li>
<li><strong>Make a short list of where you use encryption:</strong> your website's HTTPS certificate, VPN, remote access, email, backups, payment systems, and any data you store for customers.</li>
<li><strong>Ask your providers one question:</strong> "When will you support post-quantum encryption (ML-KEM or hybrid TLS), and can we choose the strongest setting?" Hosting, VPN, backup and software vendors should have an answer.</li>
<li><strong>Protect long-lived secrets first.</strong> Data that must stay private for years deserves priority, and new systems should be "crypto-agile": able to switch algorithms without being rebuilt.</li>
</ol>
<p>So, is encryption cooked? No. Is it time to start the upgrade instead of waiting for 2030? Every government agency and major tech company involved this week said yes.</p>

${arfaAd({
  hook: "AI is changing cybersecurity faster than most teams can follow. Get ahead of it.",
  body: "ARFA's AI Systems Expert track covers how modern AI and software systems are built, where they break and how they are kept safe, so you can ask your IT provider the right questions and make sound security decisions for your business.",
  track: { slug: "ai-systems-expert", label: "AI Systems Expert" },
})}`,
    sources: [
      { label: "The Hacker News: Anthropic's AI discovers new attack on post-quantum cryptography", url: "https://thehackernews.com/2026/12/anthropics-ai-discovers-new-attack-on.html" },
      { label: "TechTarget: Anthropic's AI quantum findings put future encryption under scrutiny", url: "https://www.techtarget.com/news/anthropics-ai-quantum-findings-put-future-encryption-under-scrutiny/876011/" },
      { label: "The Next Web: Claude finds a theoretical attack on post-quantum encryption", url: "https://thenextweb.com/news/anthropic-claude-theoretical-attack-post-quantum-encryption" },
      { label: "The Record: CISA, ONCD and NSA cryptography warnings", url: "https://therecord.media/cisa-oncd-nsa-cryptography-warnings-quantum-resistance-guidance" },
      { label: "Cybersecurity Dive: AI, encryption and the NSA, CISA, ONCD warning", url: "https://www.cybersecuritydive.com/news/ai-encryption-quantum-nsa-cisa-oncd-cryptography-warnings/876273/" },
      { label: "NBC News: Tech giants' statement on upgrading encryption", url: "https://www.nbcnews.com/tech/tech-news/tech-giants-statement-upgrade-encryption-ai-advances-anthropic-nsa-rcna612556" },
      { label: "Al Jazeera: Tech giants sound alarm over encryption: what you need to know", url: "https://www.aljazeera.com/news/2026/12/4/tech-giants-sound-alarm-over-encryption-tech-what-you-need-to-know" },
      { label: "TechCrunch: OpenAI and Anthropic say cryptography vulnerabilities aren't an immediate threat", url: "https://techcrunch.com/2026/12/05/openai-and-anthropic-say-newfound-cryptography-vulnerabilities-arent-an-immediate-threat/" },
      { label: "Axios: OpenAI, Anthropic and AI encryption fears", url: "https://www.axios.com/2026/12/05/openai-anthropic-odni-ai-encryption-fears" },
      { label: "Time: Encryption, AI and cybersecurity concerns", url: "https://time.com/article/2026/12/03/encryption-ai-cybersecurity-concerns/" },
      { label: "Science: Does AI threaten cryptography? What you need to know", url: "https://www.science.org/content/article/does-ai-threaten-cryptography-here-s-what-you-need-know" },
      { label: "NIST IR 8547: Transition to post-quantum cryptography standards", url: "https://nvlpubs.nist.gov/nistpubs/ir/2026/NIST.IR.8547.pdf" },
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "cyber-week-2026-ai-agents-77-billion-sales-what-small-shops-should-do",
    title: "AI Agents Influenced $77.5 Billion of Cyber Week Shopping. Is Your Shop Ready for Them?",
    excerpt:
      "Salesforce says AI and agents touched nearly one in four dollars spent online during Cyber Week 2026, and one retailer in three now has its own shopping agent. What the numbers show, what they don't, and how a small online business can be found and bought from by AI.",
    category: "ai-business",
    featured: true,
    coverImage: "/covers/cyber-week-agents.png",
    newsDate: "2026-12-03",
    tags: ["ecommerce", "cyber week", "ai agents", "salesforce", "black friday", "small business", "agentic commerce"],
    content: `<p>Every holiday season brings a new record for online sales. This year the more interesting number is not how much people spent, but how much of it passed through artificial intelligence. Salesforce, which tracks shopping on the e-commerce sites of thousands of retailers, says AI and AI agents influenced <strong>$77.5 billion</strong> of global online sales during Cyber Week 2026, the days from Thanksgiving to Cyber Monday. That is close to one dollar in every four spent online.</p>

<div class="art-stats">
<div class="art-stat"><span class="art-stat-num">$77.5B</span><span class="art-stat-label">online sales influenced by AI and agents (Salesforce)</span></div>
<div class="art-stat"><span class="art-stat-num">1 in 3</span><span class="art-stat-label">retailers with an AI shopping agent on their site</span></div>
<div class="art-stat"><span class="art-stat-num">$352.4B</span><span class="art-stat-label">total global online Cyber Week sales</span></div>
</div>

<h2>What the numbers say</h2>
<ul>
<li><strong>AI's share is growing.</strong> Salesforce put the AI-influenced total at $67 billion in 2025. This year's $77.5 billion is also above the company's own forecast of $75.8 billion, made before the holidays.</li>
<li><strong>Total spending grew more slowly.</strong> Global online sales reached a record $352.4 billion, up 4.7% on last year, but below Salesforce's forecast of $357 billion. In other words, AI took a bigger slice of a pie that grew less than expected.</li>
<li><strong>Brand agents are now common.</strong> One retailer in three has an AI shopping assistant live on its website. Salesforce says those retailers grew sales 69% faster than those without, and that shoppers who talked to a brand's agent spent 54% more.</li>
</ul>

<h2>What the numbers don't say</h2>
<p>Two cautions before you rebuild your shop. First, these figures come from Salesforce's own data and have not been independently checked. Other trackers measure differently: Adobe, for example, put US Black Friday online sales at $13.1 billion, up 11%, as AP reported, and noted that its methods differ from Salesforce's. Second, "influenced by AI" is a broad label that includes product recommendations and AI search, not only autonomous agents placing orders. And the comparison between retailers with and without agents is a correlation: the companies that already invest in agents are often the ones that were growing faster anyway.</p>

<h2>Two kinds of AI shopping, two things to prepare</h2>
<p>The holiday numbers mix two different changes, and a small business should think about both.</p>
<ol>
<li><strong>Shoppers asking AI where to buy.</strong> More purchases now start in ChatGPT, Gemini, Perplexity or Google's AI answers instead of a classic search. Salesforce reported earlier this year that agentic search had grown 200% and that more purchase journeys begin in AI chats. If the AI cannot read your products, prices and stock, it will recommend someone else.</li>
<li><strong>Agents on your own site.</strong> A shopping assistant that answers "Does this come in size 12?" or "Which one is best for a beginner?" at 11 p.m. is now normal for big retailers. Tools to add one are within reach of smaller shops, but only if your product information is complete and accurate.</li>
</ol>

<h2>A checklist before the next big sale</h2>
<ul>
<li><strong>Make every product readable by machines:</strong> clear names, prices, stock status, sizes and shipping times in structured data (schema.org Product markup), not only in images.</li>
<li><strong>Write the answers people ask:</strong> returns, delivery times, sizing, compatibility. AI tools quote pages that answer plainly.</li>
<li><strong>Let AI crawlers in on purpose:</strong> check that your robots.txt does not block the assistants you want to be recommended by.</li>
<li><strong>Keep checkout simple:</strong> guest checkout, common payment methods and no surprises in the last step. Agents and humans both abandon complicated carts.</li>
<li><strong>Test it:</strong> ask ChatGPT or Gemini for "the best [your product] in [your city]" and see whether you appear and whether the facts are right.</li>
</ul>
<p>You can check in about 30 seconds whether AI assistants and agents can read and buy from your website with our <a href="/tools/ai-agent-ready">AI agent readiness check</a>, and see how AI search engines describe your business on our <a href="/ai-visibility">AI visibility</a> page.</p>

${arfaAd({
  hook: "Your next customer may send an AI to shop for them. Learn how to welcome it.",
  body: "ARFA's AI for Small Business track shows owners and teams how to use AI in sales, marketing and customer service, and how to make a business easy for AI assistants to find and recommend, with practical steps you can apply the same week.",
  track: { slug: "ai-small-business", label: "AI for Small Business" },
})}`,
    sources: [
      { label: "Salesforce: Cyber Week 2026 AI sales", url: "https://www.salesforce.com/news/stories/cyber-week-ai-sales-2026/" },
      { label: "PPC Land: Salesforce's AI Cyber Week forecast of $75.8B", url: "https://ppc.land/salesforces-ai-cyber-week-forecast-75-8bn-after-last-years-ran-6bn-high/" },
      { label: "Agile Brand Guide: Record Cyber Week expected to deliver $75.8B in AI-driven sales", url: "https://agilebrandguide.com/salesforce-data-record-cyber-week-expected-to-deliver-75-8b-in-ai-driven-sales/" },
      { label: "Salesforce investor news: Cyber Week 2025 results ($67B AI-influenced)", url: "https://investor.salesforce.com/news/news-details/2025/Salesforce-Data-AI-and-Agents-Propel-Cyber-Week-to-Record-336-6B-in-Global-Spend/" },
      { label: "CX Today: Salesforce reports record Cyber Week as AI agents drive $67bn in sales (2025)", url: "https://cxtoday.com/salesforce-reports-record-cyber-week-as-ai-agents-drive-67bn-in-sales" },
      { label: "Salesforce retail news: agentic search grows 200%", url: "https://www.salesforce.com/news/industries/retail/" },
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "google-search-console-ai-clicks-ai-overviews-how-to-show-up-in-ai-answers",
    title: "Google Now Shows How Many Clicks You Get From AI Answers. Here Is How to Read It, and How to Get More.",
    excerpt:
      "Since December 1, Search Console reports clicks from AI Overviews and AI Mode, and a new card shows which conversational questions your site appears for. What changed, what it can't tell you, and Google's own advice for showing up in AI answers.",
    category: "tips",
    newsDate: "2026-12-04",
    coverImage: "/covers/google-ai-search.png",
    tags: ["google", "search console", "ai overviews", "ai mode", "seo", "ai visibility", "small business"],
    content: `<p>For two years, business owners have asked the same question: "Is Google's AI sending me customers, or stealing them?" Until now Google's own tools could not really answer it. That changed this month. Google's Search Console, the free dashboard that shows how your website performs in Google Search, now reports <strong>clicks</strong> from its AI features, and a new card groups the conversational questions where your site appears in AI answers.</p>

<h2>What changed</h2>
<ul>
<li><strong>Clicks and click rate for AI features.</strong> On December 1, Google added clicks and average click-through rate to the generative AI reports for Search (AI Overviews and AI Mode) and for Discover. Until then, those reports showed only impressions: how often you appeared, not how often anyone visited.</li>
<li><strong>A new "Generative AI features" card in Insights.</strong> The Insights section is now split into two cards: all search results, and generative AI features. The new card groups similar conversational questions into "query groups" and shows, for each group, the share of AI answers that linked to your site.</li>
<li><strong>Rolling out gradually.</strong> Google says the card reaches a subset of sites first. Reporting on the share of AI answers appears only for query groups with enough impressions, so a small site may not see it yet.</li>
</ul>

<h2>What it can't tell you</h2>
<p>These numbers are useful, but read them carefully. The AI data is also included in the main Performance report under web search, so the new report is a separate view of totals you already had, not extra traffic. It shows Google's AI only, not ChatGPT, Perplexity or other assistants. And it reports ranges rather than exact positions for your share of AI answers. Treat it as a direction, not a precise score.</p>

<h2>Google's own advice: no tricks</h2>
<p>Google's guide to its generative AI features says to put the basics of good SEO first and to ignore "AEO" or "GEO" hacks that promise to game AI answers. In practice, that means:</p>
<ul>
<li><strong>Be indexable.</strong> A page that Google cannot crawl and index cannot appear in an AI answer. Check the Pages report in Search Console for errors.</li>
<li><strong>Answer real questions clearly.</strong> The new query groups show the conversational questions people ask. Write pages that answer them directly, near the top, in plain language.</li>
<li><strong>Show who you are.</strong> Name, address, opening hours, services, prices and reviews, consistent across your site and your Google Business Profile.</li>
<li><strong>Use structured data</strong> for your business, products, services, events and FAQs, so machines can read the facts without guessing.</li>
<li><strong>Keep pages fast and mobile-friendly.</strong></li>
</ul>

<h2>Five minutes this week</h2>
<ol>
<li>Open Search Console, go to Performance, and look at the AI features view. Note the clicks for the last month.</li>
<li>If the new Insights card is there, read the top query groups. Each one is a list of questions you should answer on your site.</li>
<li>Pick the group with many impressions but few clicks, and improve the page that should answer it.</li>
<li>Check again in four weeks.</li>
</ol>
<p>Not set up in Search Console yet? It is free, and it is the single best source of truth about how Google sees your website. If you want a quick outside view of how AI search engines and assistants see your business, run our <a href="/tools/scanner">free website scan</a> and see our <a href="/ai-visibility">AI visibility</a> service, which includes ready-made fixes we can implement for you.</p>

${arfaAd({
  hook: "Search is becoming a conversation. Learn to be the answer.",
  body: "ARFA's Practical Prompt Engineering track teaches how AI assistants read, summarise and recommend, so you can write content they understand and quote, and use the same tools to work faster yourself.",
  track: { slug: "practical-prompt-engineering", label: "Practical Prompt Engineering" },
})}`,
    sources: [
      { label: "Google Search Central Blog: Deeper insights into your Search generative AI performance in Search Console", url: "https://developers.google.com/search/blog/2026/12/search-generative-ai-insights" },
      { label: "Google: Guide to optimizing for generative AI features on Google Search", url: "https://developers.google.com/search/docs/fundamentals/ai-optimization-guide" },
      { label: "Search Engine Journal: Google breaks out AI Overview and AI Mode clicks in Search Console", url: "https://www.searchenginejournal.com/google-search-console-ai-overviews-ai-mode-clicks/599547/" },
      { label: "Search Engine Land: Google's new AI search metrics, what they can and can't tell you", url: "https://searchengineland.com/google-put-ai-clicks-search-console-kpi-503569" },
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "africa-ai-december-2026-kenya-ai-guidance-south-africa-plan-funding-squeeze",
    title: "Africa's AI Month: Kenya Writes the Rules, South Africa Sets a Deadline, and Start-up Money Dries Up",
    excerpt:
      "Kenya's data regulator now expects every organisation to keep a register of the AI it uses. South Africa's Cabinet backed a 90-day national AI plan. And disclosed investment in African AI start-ups fell sharply. What it means for businesses on the continent.",
    category: "industry",
    newsDate: "2026-12-04",
    coverImage: "/covers/africa-ai-december.png",
    tags: ["africa", "kenya", "south africa", "nigeria", "ai regulation", "startups", "funding", "data protection"],
    content: `<p>While the world watched AI companies race to space and argue about encryption, African governments and founders had a busy few weeks of their own. The picture is mixed: clearer rules in Kenya, a political deadline in South Africa, and a funding squeeze that hits young AI companies hardest.</p>

<h2>Kenya: if you use AI, write it down</h2>
<p>Kenya's Office of the Data Protection Commissioner (ODPC) has issued guidance on how the Data Protection Act applies to artificial intelligence. It is aimed at every organisation that handles personal data, not only tech companies. The main expectations, as reported by Kenyan outlets and set out in the ODPC's guidance note:</p>
<ul>
<li><strong>Keep a register of the AI systems you use,</strong> including AI built into software you already run, such as a CRM or an office suite. Control staff use of unapproved "shadow" AI tools.</li>
<li><strong>Name a senior person accountable</strong> for each AI system, who reports to the board.</li>
<li><strong>Sending personal data to an AI hosted abroad counts as a cross-border transfer,</strong> even if it is only a prompt. That brings the Act's transfer rules into play.</li>
<li><strong>Report AI-related breaches within 72 hours</strong> when people are likely to be harmed. Fines under the Act can reach KES 5 million.</li>
</ul>
<p>Sources differ on the document's status: one describes a July 2026 draft put out for consultation, another a final note dated November. Check the ODPC website for the current version before relying on any detail. Separately, Kenya's proposed Artificial Intelligence Bill is <strong>not law</strong>; it was reported sent back for redrafting in October.</p>

<h2>South Africa: a plan within 90 days</h2>
<p>After a working visit to Silicon Valley, President Cyril Ramaphosa said South Africa "must develop a concrete national AI action plan within the next 90 days". The Cabinet, at its meeting of November 25, recorded the directive: a multi-sector plan focused on practical AI projects, setting out who is responsible, how start-ups will be funded, and investment partnerships in areas such as healthcare, education and public administration. Reports list four priorities: better public services, AI infrastructure investment, local AI skills and preparing for the risks.</p>
<p>What is missing so far is a budget. No funding figure has been published, and some outlets expect the plan's main points around the State of the Nation Address in February 2027.</p>

<h2>The money: more founders, fewer cheques</h2>
<p>African start-ups as a whole raised roughly $1.2 billion to $1.5 billion in the first half of 2026, depending on which tracker you read. AI companies did much worse. Launch Base Africa reports that <strong>disclosed</strong> investment in African AI start-ups fell by more than 90%, from at least $170 million across 28 companies in 2025 to about $16 million in the first half of 2026, with South Africa, Kenya, Nigeria and Egypt taking roughly 97% of it. Africa: The Big Deal counted 190 start-ups raising at least $100,000, the lowest number since 2021. Several reports describe the same pattern: more AI founders than ever, but fewer first cheques, and those cheques going mostly to founders with Big Tech experience.</p>
<p>A word of caution: many African deals are never disclosed, and trackers use different methods, so these numbers are not directly comparable.</p>

<h2>Data centres: a gap the numbers can't agree on</h2>
<p>The continent's computing capacity remains small for its population, but estimates vary. The African Data Centres Association puts active capacity at about 360 megawatts, with more under construction; another industry report says operational capacity has passed 500 megawatts. Forecasts for 2030 range from about 1.2 gigawatts to 2.2 gigawatts. All agree that most capacity sits in South Africa, and that much of what is built outside it is not yet fully used.</p>

<h2>What it means for a business in Africa</h2>
<ul>
<li><strong>In Kenya, start your AI register now.</strong> List the AI tools your team uses, what data goes into them, and where they are hosted. It is good practice everywhere, and it is now the regulator's expectation in Kenya.</li>
<li><strong>Be careful with customer data in prompts.</strong> Pasting customer names, ID numbers or health details into a foreign chatbot may be a cross-border transfer. Use business plans with data controls, or remove personal details first.</li>
<li><strong>In South Africa, watch February.</strong> If the plan brings start-up funding or public procurement of AI, the businesses with working products and clear results will be first in line.</li>
<li><strong>For founders, revenue beats pitch decks.</strong> With scarce early money, AI companies that solve a paying customer's problem, cheaply and reliably, are the ones still getting funded.</li>
</ul>

${arfaAd({
  hook: "Africa needs people who can build and govern AI, not just use it.",
  body: "ARFA's AI Governance track explains how to use AI responsibly: data protection, risk, documentation and accountability, with practical templates your organisation can adapt to rules like Kenya's new AI guidance.",
  track: { slug: "ai-governance", label: "AI Governance" },
})}`,
    sources: [
      { label: "ODPC Kenya: Guidance note on AI and data protection", url: "https://www.odpc.go.ke/wp-content/uploads/2026/07/AI-Guidance-Note.July-2026.pdf" },
      { label: "TechTrends Kenya: Kenya's data regulator issues AI guidance, treats offshore AI prompts as data transfers", url: "https://techtrendske.co.ke/2026/12/02/kenyas-data-regulator-issues-ai-guidance/" },
      { label: "EY Tax News: Kenya publishes Artificial Intelligence Bill, 2026", url: "https://taxnews.ey.com/news/2026-1293-kenya-publishes-artificial-intelligence-bill-2026-proposing-a-formal-framework-for-ai-governance" },
      { label: "GCIS: Statement on the Cabinet meeting of 25 November 2026", url: "https://www.gcis.gov.za/statement-on-the-cabinet-meeting-of-wednesday-25-november-2026" },
      { label: "ITWeb: President gives government 90 days to develop AI action plan", url: "https://www.itweb.co.za/article/president-gives-govt-90-days-to-develop-ai-action-plan/KzQenMjy1667Zd2r" },
      { label: "Politicsweb: Ramaphosa orders a national AI action plan within 90 days", url: "https://www.politicsweb.co.za/news/cyril-ramaphosa-orders-a-national-ai-action-plan-within-90-days" },
      { label: "Launch Base Africa: Ex-Big Tech founders corner scarce capital in African AI funding squeeze", url: "https://launchbaseafrica.com/2026/11/26/african-ai-founders/" },
      { label: "TechCabal: $1.44 billion raised in the first half of 2026", url: "https://techcabal.com/2026/07/03/1-44-billion-raised-in-the-first-half-of-2026/" },
      { label: "BusinessDay: African AI startups exist, but few are getting the first $100,000", url: "https://businessday.ng/technology/article/african-ai-startups-exist-but-few-are-getting-the-first-100000/" },
      { label: "ITWeb: Africa's data centre capacity on the back foot despite investment push", url: "https://www.itweb.co.za/article/africas-data-centre-capacity-on-back-foot-despite-investment-push/dgp45MaBbknqX9l8" },
      { label: "Nairametrics: Africa's data centre capacity exceeds 500 MW", url: "https://nairametrics.com/2026/07/27/africas-data-centre-capacity-exceeds-500-mw-with-890-mw-in-pipeline-report/" },
    ],
  },

  // ───────────────────────────────────────────────────────────────────────────
  {
    slug: "openai-december-2026-gpt-5-o3-shutdown-voice-modes-fine-tuning-what-to-check",
    title: "OpenAI Switches Off GPT-5, o3 and the Old Voice Modes on December 11. A Checklist So Nothing Breaks.",
    excerpt:
      "On December 11, OpenAI shuts down GPT-5 and o3 in its API and retires ChatGPT's Advanced and Standard voice. On December 15, new self-serve fine-tuning jobs end. If your website chatbot, automation or app uses OpenAI, here is what to check this week.",
    category: "tips",
    newsDate: "2026-12-05",
    coverImage: "/covers/openai-retirements.png",
    tags: ["openai", "chatgpt", "api", "gpt-5", "deprecation", "automation", "small business", "voice"],
    content: `<p>AI models do not live forever. In the next two weeks OpenAI turns off several models and features that many small business tools still rely on, often without the business owner knowing. A chatbot on your website, an automation that writes product descriptions or a plugin in your online shop may be calling one of them behind the scenes. Here is what is changing and what to check.</p>

<div class="art-stats">
<div class="art-stat"><span class="art-stat-num">Dec 11</span><span class="art-stat-label">GPT-5 and o3 shut down in the API; old ChatGPT voice retired</span></div>
<div class="art-stat"><span class="art-stat-num">Dec 15</span><span class="art-stat-label">no new self-serve fine-tuning jobs</span></div>
</div>

<h2>In the API: GPT-5 and o3 shut down on December 11</h2>
<p>OpenAI's official deprecations page lists <strong>December 11, 2026</strong> as the shutdown date for the GPT-5 family and the o3 reasoning models. It names newer models as replacements; for example, it recommends gpt-6.2-sol in place of gpt-5, and gpt-6-luna in place of gpt-5-nano. Developer guides covering the change say requests that still use an old model name will simply return an error: there is no automatic switch to a newer model.</p>
<p>That is the risk for small businesses. A tool built a year ago and never touched since may stop working overnight, and the first sign may be an angry customer or an empty report.</p>

<h2>Fine-tuning: no new jobs after December 15</h2>
<p>OpenAI has brought forward the end of self-serve fine-tuning. Creating new fine-tuning jobs ends on <strong>December 15, 2026</strong> instead of the January 6, 2027 date announced earlier. Fine-tuned models you already have keep working until the model they are based on is retired. If you were planning to train a custom model, do it before the 15th or plan another approach.</p>

<h2>In ChatGPT: the old voice modes are retired on December 11</h2>
<p>ChatGPT's Advanced and Standard voice modes are retired on December 11. Users are moved automatically to GPT-Live, the voice model OpenAI introduced in July; OpenAI says voice use has nearly doubled since then and that almost all voice users already use GPT-Live. Live video and screen sharing keep using Advanced Voice for now, because GPT-Live does not support them yet, and past voice conversations stay available. If your team uses ChatGPT voice for dictation or customer role-play, expect it to sound and behave a little differently.</p>

<h2>Checklist for this week</h2>
<ol>
<li><strong>List every tool that uses OpenAI:</strong> website chat, email or social media assistants, shop plugins, Zapier or Make automations, custom apps. Ask your developer or agency if you are not sure.</li>
<li><strong>Find the model name each one uses.</strong> It is usually in the settings, often in a field called "model". Anything starting with gpt-5 or o3 needs changing.</li>
<li><strong>Switch to the recommended replacement and test it</strong> with a few real examples before December 11. Newer models can answer differently, cost differently and follow instructions differently.</li>
<li><strong>Check your costs</strong> on the OpenAI usage page a few days after switching.</li>
<li><strong>Set a reminder to check every quarter.</strong> All AI providers retire models regularly. Anthropic and Google publish their own deprecation pages too.</li>
</ol>
<p>If your website or automation was built by TIBLOGICS and you would like us to check or update it, <a href="/book">book a short call</a> and we will review it with you.</p>

${arfaAd({
  hook: "AI tools change every few months. Your team's skills shouldn't expire with them.",
  body: "ARFA's AI Apps and Agents track teaches how AI tools and automations are built and maintained: choosing models, testing changes and keeping things running when providers update, so you are never caught out by a shutdown date.",
  track: { slug: "ai-apps-agents", label: "AI Apps and Agents" },
})}`,
    sources: [
      { label: "OpenAI: API deprecations", url: "https://developers.openai.com/api/docs/deprecations" },
      { label: "TecAdmin: GPT-5, GPT-5 mini and o3 shutdown on 11 Dec 2026, how to migrate", url: "https://tecadmin.net/openai-gpt-5-o3-shutdown-december-2026/" },
      { label: "DEV Community: OpenAI shuts down GPT-5 and o3 on December 11, a migration guide", url: "https://dev.to/somnath_khadanga_2e5c2364/openai-shuts-down-gpt-5-and-o3-on-december-11-a-saas-migration-guide-1lk2" },
      { label: "OpenAI Newsroom on X: retiring Advanced and Standard voice on December 11", url: "https://x.com/OpenAINewsroom/status/2120277245713654201" },
      { label: "Interesting Engineering: OpenAI pulls the plug on two voice modes as GPT-Live takes over", url: "https://interestingengineering.com/ai-robotics/chatgpt-drops-two-voice-modes-december-2026" },
      { label: "Neowin: OpenAI is retiring ChatGPT's Advanced and Standard Voice modes", url: "https://www.neowin.net/news/openai-is-retiring-chatgpts-advanced-and-standard-voice-modes-sparking-user-backlash/" },
      { label: "Dataconomy: OpenAI to retire ChatGPT Advanced and Standard Voice on December 11", url: "https://dataconomy.com/2026/11/12/openai-to-retire-chatgpt-advanced-and-standard-voice-on/" },
    ],
  },
];

const PUBLISH_ORDER = [
  "ai-data-centers-in-space-nvidia-spacex-google-china-december-2026",
  "is-encryption-cooked-ai-cryptography-findings-what-businesses-should-do",
  "cyber-week-2026-ai-agents-77-billion-sales-what-small-shops-should-do",
  "google-search-console-ai-clicks-ai-overviews-how-to-show-up-in-ai-answers",
  "africa-ai-december-2026-kenya-ai-guidance-south-africa-plan-funding-squeeze",
  "openai-december-2026-gpt-5-o3-shutdown-voice-modes-fine-tuning-what-to-check",
];

export const CURATED_EARLY_DECEMBER: CuratedArticle[] = PUBLISH_ORDER.map((slug) => ARTICLES.find((a) => a.slug === slug)!).filter(Boolean);
