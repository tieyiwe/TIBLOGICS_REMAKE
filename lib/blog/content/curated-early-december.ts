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
];

const PUBLISH_ORDER = [
  "ai-data-centers-in-space-nvidia-spacex-google-china-december-2026",
  "is-encryption-cooked-ai-cryptography-findings-what-businesses-should-do",
];

export const CURATED_EARLY_DECEMBER: CuratedArticle[] = PUBLISH_ORDER.map((slug) => ARTICLES.find((a) => a.slug === slug)!).filter(Boolean);
