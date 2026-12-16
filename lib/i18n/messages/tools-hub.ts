import { tri } from "./pages/_tri";

// The tools hub (/tools), the header's Tools menu ("site.nav.tools*", carried
// on every page) and the "How it works" strips on the tool pages
// ("tools.how.*"). Swahili is off for now: its column repeats the English.

export default tri({
  // ── Header menu ─────────────────────────────────────────────────────────
  "site.nav.toolsMenu": ["Tools", "Outils", "Tools"],
  "site.nav.toolsAll": ["See all tools", "Voir tous les outils", "See all tools"],
  "site.nav.toolsMore": ["Also", "Aussi", "Also"],
  "site.nav.tool.scanner": ["Website AI Scanner", "Scanner IA de site web", "Website AI Scanner"],
  "site.nav.tool.scannerDesc": ["Your site's score and what to fix first", "Le score de votre site et quoi corriger d'abord", "Your site's score and what to fix first"],
  "site.nav.tool.agentReady": ["AI Agent Readiness", "Préparation aux agents IA", "AI Agent Readiness"],
  "site.nav.tool.agentReadyDesc": ["Can ChatGPT and other AI find and recommend you?", "ChatGPT et les autres IA peuvent-elles vous trouver et vous recommander ?", "Can ChatGPT and other AI find and recommend you?"],
  "site.nav.tool.calculator": ["AI Cost Calculator", "Calculateur de coûts IA", "AI Cost Calculator"],
  "site.nav.tool.calculatorDesc": ["What your AI product will cost to run", "Ce que coûtera votre produit IA", "What your AI product will cost to run"],

  // ── Hub ─────────────────────────────────────────────────────────────────
  "tools.hub.tag": ["Tools", "Outils", "Tools"],
  "tools.hub.title": ["Find what's holding your business back. Fix it.", "Trouvez ce qui freine votre entreprise. Corrigez-le.", "Find what's holding your business back. Fix it."],
  "tools.hub.subtitle": [
    "Each tool checks something real, on your live site or with your own numbers, and tells you in plain words what to do next. Most take under two minutes.",
    "Chaque outil vérifie quelque chose de réel, sur votre site en ligne ou avec vos propres chiffres, et vous dit clairement quoi faire ensuite. La plupart prennent moins de deux minutes.",
    "Each tool checks something real, on your live site or with your own numbers, and tells you in plain words what to do next. Most take under two minutes.",
  ],
  "tools.hub.start": ["Start here", "Commencez ici", "Start here"],
  "tools.hub.startSub": ["Two quick checks that show how customers and AI see your business today.", "Deux vérifications rapides qui montrent comment les clients et l'IA voient votre entreprise aujourd'hui.", "Two quick checks that show how customers and AI see your business today."],
  "tools.hub.plan": ["Plan your next move", "Préparez la suite", "Plan your next move"],
  "tools.hub.planSub": ["When you know what to fix, these help you decide what to build and what it costs.", "Quand vous savez quoi corriger, ces outils vous aident à décider quoi construire et à quel prix.", "When you know what to fix, these help you decide what to build and what it costs."],
  "tools.hub.youGet": ["You get", "Vous obtenez", "You get"],
  "tools.hub.try": ["Try it", "Essayer", "Try it"],
  "tools.hub.example": ["Example", "Exemple", "Example"],
  "tools.hub.time.1": ["About 1 minute", "Environ 1 minute", "About 1 minute"],
  "tools.hub.time.2": ["About 2 minutes", "Environ 2 minutes", "About 2 minutes"],
  "tools.hub.time.5": ["About 5 minutes", "Environ 5 minutes", "About 5 minutes"],
  "tools.hub.time.weekly": ["Every week", "Chaque semaine", "Every week"],
  "tools.hub.noSignup": ["No sign-up", "Sans inscription", "No sign-up"],

  "tools.hub.scanner.desc": [
    "See your website the way customers and Google do: a score out of 100, real speed measurements and the fixes that matter most, in order.",
    "Voyez votre site comme vos clients et Google le voient : une note sur 100, des mesures de vitesse réelles et les corrections qui comptent le plus, dans l'ordre.",
    "See your website the way customers and Google do: a score out of 100, real speed measurements and the fixes that matter most, in order.",
  ],
  "tools.hub.scanner.g1": ["A score out of 100, with a clear verdict", "Une note sur 100, avec un verdict clair", "A score out of 100, with a clear verdict"],
  "tools.hub.scanner.g2": ["Speed measured on your live site", "La vitesse mesurée sur votre site en ligne", "Speed measured on your live site"],
  "tools.hub.scanner.g3": ["What to fix first, in plain words", "Quoi corriger d'abord, en mots simples", "What to fix first, in plain words"],
  "tools.hub.agentReady.desc": [
    "More and more customers ask ChatGPT, Claude or Perplexity instead of searching. Find out whether those assistants can reach your site, read it and recommend you.",
    "De plus en plus de clients demandent à ChatGPT, Claude ou Perplexity au lieu de chercher. Découvrez si ces assistants peuvent atteindre votre site, le lire et vous recommander.",
    "More and more customers ask ChatGPT, Claude or Perplexity instead of searching. Find out whether those assistants can reach your site, read it and recommend you.",
  ],
  "tools.hub.agentReady.g1": ["20 AI agents tested against your site", "20 agents IA testés sur votre site", "20 AI agents tested against your site"],
  "tools.hub.agentReady.g2": ["Which ones are turned away, and why", "Ceux qui sont refusés, et pourquoi", "Which ones are turned away, and why"],
  "tools.hub.agentReady.g3": ["Step-by-step fixes for your platform", "Des corrections pas à pas pour votre plateforme", "Step-by-step fixes for your platform"],
  "tools.hub.calculator.desc": [
    "Building an AI product or assistant? Describe it in a sentence and see what it will cost each month on Claude, GPT and Gemini, before you commit a budget.",
    "Vous créez un produit ou un assistant IA ? Décrivez-le en une phrase et voyez ce qu'il coûtera chaque mois sur Claude, GPT et Gemini, avant d'engager un budget.",
    "Building an AI product or assistant? Describe it in a sentence and see what it will cost each month on Claude, GPT and Gemini, before you commit a budget.",
  ],
  "tools.hub.calculator.g1": ["Monthly cost, with a likely range", "Le coût mensuel, avec une fourchette probable", "Monthly cost, with a likely range"],
  "tools.hub.calculator.g2": ["Every major model compared", "Tous les grands modèles comparés", "Every major model compared"],
  "tools.hub.calculator.g3": ["Where to save, line by line", "Où économiser, ligne par ligne", "Where to save, line by line"],
  "tools.hub.blueprint.desc": [
    "Describe the repetitive work that eats your week. Get a written plan to automate it: where the time goes, what to automate with which tools, and a week-by-week roadmap.",
    "Décrivez le travail répétitif qui vous prend la semaine. Recevez un plan écrit pour l'automatiser : où part le temps, quoi automatiser avec quels outils, et une feuille de route semaine par semaine.",
    "Describe the repetitive work that eats your week. Get a written plan to automate it: where the time goes, what to automate with which tools, and a week-by-week roadmap.",
  ],
  "tools.hub.blueprint.g1": ["Hours saved, from your own numbers", "Les heures gagnées, à partir de vos chiffres", "Hours saved, from your own numbers"],
  "tools.hub.blueprint.g2": ["Built on the software you already pay for", "Construit sur les logiciels que vous payez déjà", "Built on the software you already pay for"],
  "tools.hub.blueprint.g3": ["Credited if we build it for you", "Déduit si nous le réalisons pour vous", "Credited if we build it for you"],
  "tools.hub.monitor.desc": [
    "Your site and up to three competitors, checked every week. You get an email only when something changes, so you always know who is pulling ahead.",
    "Votre site et jusqu'à trois concurrents, vérifiés chaque semaine. Vous recevez un e-mail seulement quand quelque chose change, pour savoir qui prend de l'avance.",
    "Your site and up to three competitors, checked every week. You get an email only when something changes, so you always know who is pulling ahead.",
  ],
  "tools.hub.monitor.g1": ["You next to three competitors", "Vous face à trois concurrents", "You next to three competitors"],
  "tools.hub.monitor.g2": ["An email only when something moves", "Un e-mail seulement quand quelque chose bouge", "An email only when something moves"],
  "tools.hub.monitor.g3": ["A history of every check", "L'historique de chaque vérification", "A history of every check"],
  "tools.hub.toolkit.desc": [
    "Ready-to-run prompts for your industry, filled in with your business details, and every draft checked for compliance risks before you send it.",
    "Des prompts prêts à l'emploi pour votre secteur, remplis avec les informations de votre entreprise, et chaque brouillon vérifié pour les risques de conformité avant l'envoi.",
    "Ready-to-run prompts for your industry, filled in with your business details, and every draft checked for compliance risks before you send it.",
  ],
  "tools.hub.toolkit.g1": ["1,134 prompts across 12 industries", "1 134 prompts dans 12 secteurs", "1,134 prompts across 12 industries"],
  "tools.hub.toolkit.g2": ["Written in your voice", "Rédigés avec votre ton", "Written in your voice"],
  "tools.hub.toolkit.g3": ["Risky wording flagged, with a safer version", "Les formulations à risque signalées, avec une version plus sûre", "Risky wording flagged, with a safer version"],

  "tools.hub.help.title": ["Not sure where to start?", "Vous ne savez pas par où commencer ?", "Not sure where to start?"],
  "tools.hub.help.body": [
    "Start with the Website AI Scanner. It takes a minute and points to the tool, or the fix, that will help you most.",
    "Commencez par le Scanner IA de site web. Il prend une minute et vous indique l'outil, ou la correction, qui vous aidera le plus.",
    "Start with the Website AI Scanner. It takes a minute and points to the tool, or the fix, that will help you most.",
  ],
  "tools.hub.help.scan": ["Scan my site", "Analyser mon site", "Scan my site"],
  "tools.hub.help.talk": ["Talk to us", "Nous parler", "Talk to us"],

  // ── Server-rendered short answers under the cards ───────────────────────
  "tools.hub.tldr.1": [
    "Start with the Website AI Scanner and the AI Agent Readiness check: each takes about a minute, needs no sign-up and shows what to fix first.",
    "Commencez par le Scanner IA de site web et la vérification de préparation aux agents IA : chacun prend environ une minute, sans inscription, et montre quoi corriger d'abord.",
    "Start with the Website AI Scanner and the AI Agent Readiness check: each takes about a minute, needs no sign-up and shows what to fix first.",
  ],
  "tools.hub.tldr.2": [
    "Then plan: the AI Cost Calculator prices an AI product on every major model, and the Automation Blueprint turns repetitive work into a written plan.",
    "Ensuite, planifiez : le Calculateur de coûts IA chiffre un produit IA sur tous les grands modèles, et l'Automation Blueprint transforme le travail répétitif en plan écrit.",
    "Then plan: the AI Cost Calculator prices an AI product on every major model, and the Automation Blueprint turns repetitive work into a written plan.",
  ],
  "tools.hub.faq.try.q": ["Can I try the tools before paying anything?", "Puis-je essayer les outils sans rien payer ?", "Can I try the tools before paying anything?"],
  "tools.hub.faq.try.a": [
    "Yes. A Website AI Scanner report, your first AI Agent Readiness check and the AI Cost Calculator cost nothing and need no sign-up. You only pay if you want more: a full report with every fix, a fix kit, a written automation plan or weekly monitoring.",
    "Oui. Un rapport du Scanner IA de site web, votre première vérification de préparation aux agents IA et le Calculateur de coûts IA ne coûtent rien, sans inscription. Vous ne payez que si vous voulez aller plus loin : un rapport complet avec toutes les corrections, un kit de correctifs, un plan d'automatisation écrit ou un suivi hebdomadaire.",
    "Yes. A Website AI Scanner report, your first AI Agent Readiness check and the AI Cost Calculator cost nothing and need no sign-up. You only pay if you want more: a full report with every fix, a fix kit, a written automation plan or weekly monitoring.",
  ],
  "tools.hub.faq.which.q": ["Which tool should I use first?", "Quel outil utiliser en premier ?", "Which tool should I use first?"],
  "tools.hub.faq.which.a": [
    "The Website AI Scanner. It checks your live site in about 30 seconds and shows the problems that cost you the most. If more of your customers now ask ChatGPT or other assistants for recommendations, run the AI Agent Readiness check next.",
    "Le Scanner IA de site web. Il vérifie votre site en ligne en 30 secondes environ et montre les problèmes qui vous coûtent le plus. Si vos clients demandent de plus en plus des recommandations à ChatGPT ou à d'autres assistants, lancez ensuite la vérification de préparation aux agents IA.",
    "The Website AI Scanner. It checks your live site in about 30 seconds and shows the problems that cost you the most. If more of your customers now ask ChatGPT or other assistants for recommendations, run the AI Agent Readiness check next.",
  ],

  // ── Example mini-previews on the hub cards ──────────────────────────────
  "tools.hub.demo.score": ["Score", "Note", "Score"],
  "tools.hub.demo.speed": ["Speed", "Vitesse", "Speed"],
  "tools.hub.demo.ai": ["AI ready", "Prêt pour l'IA", "AI ready"],
  "tools.hub.demo.fix": ["Fixes", "Correctifs", "Fixes"],
  "tools.hub.demo.allowed": ["Allowed", "Autorisé", "Allowed"],
  "tools.hub.demo.blocked": ["Blocked", "Bloqué", "Blocked"],

  // ── How it works strips ─────────────────────────────────────────────────
  "tools.how.title": ["How it works", "Comment ça marche", "How it works"],
  "tools.how.scanner.1.t": ["Enter your address", "Entrez votre adresse", "Enter your address"],
  "tools.how.scanner.1.b": ["Any website, yours or a competitor's. No account, no install.", "N'importe quel site, le vôtre ou celui d'un concurrent. Sans compte ni installation.", "Any website, yours or a competitor's. No account, no install."],
  "tools.how.scanner.2.t": ["We check the live site", "Nous vérifions le site en ligne", "We check the live site"],
  "tools.how.scanner.2.b": [
    "Speed, search signals, security, email setup, mobile use and what AI assistants can read, measured on the real pages.",
    "Vitesse, signaux de recherche, sécurité, configuration e-mail, usage mobile et ce que les assistants IA peuvent lire, mesurés sur les vraies pages.",
    "Speed, search signals, security, email setup, mobile use and what AI assistants can read, measured on the real pages.",
  ],
  "tools.how.scanner.3.t": ["Get your score and fixes", "Recevez votre note et les corrections", "Get your score and fixes"],
  "tools.how.scanner.3.b": ["A score out of 100 and the problems that cost you most, in order, in about 30 seconds.", "Une note sur 100 et les problèmes qui vous coûtent le plus, dans l'ordre, en 30 secondes environ.", "A score out of 100 and the problems that cost you most, in order, in about 30 seconds."],
  "tools.how.blueprint.1.t": ["Describe the busywork", "Décrivez les tâches répétitives", "Describe the busywork"],
  "tools.how.blueprint.1.b": ["Up to three processes, the tools you use and how long each one takes.", "Jusqu'à trois processus, les outils que vous utilisez et le temps que prend chacun.", "Up to three processes, the tools you use and how long each one takes."],
  "tools.how.blueprint.2.t": ["We map and rank it", "Nous l'analysons et le classons", "We map and rank it"],
  "tools.how.blueprint.2.b": ["Where the hours go, what to automate first and with which tools, built on what you already pay for.", "Où partent les heures, quoi automatiser d'abord et avec quels outils, sur ce que vous payez déjà.", "Where the hours go, what to automate first and with which tools, built on what you already pay for."],
  "tools.how.blueprint.3.t": ["Get your written plan", "Recevez votre plan écrit", "Get your written plan"],
  "tools.how.blueprint.3.b": ["A private link with your roadmap, usually within minutes. Hire us to build it and the price comes off.", "Un lien privé avec votre feuille de route, en général en quelques minutes. Confiez-nous la réalisation et le prix est déduit.", "A private link with your roadmap, usually within minutes. Hire us to build it and the price comes off."],
  "tools.how.monitor.1.t": ["Add your site and competitors", "Ajoutez votre site et vos concurrents", "Add your site and competitors"],
  "tools.how.monitor.1.b": ["Your website and up to three businesses you compete with.", "Votre site et jusqu'à trois entreprises concurrentes.", "Your website and up to three businesses you compete with."],
  "tools.how.monitor.2.t": ["We recheck every week", "Nous revérifions chaque semaine", "We recheck every week"],
  "tools.how.monitor.2.b": ["The same checks as the scanner, on every site, side by side.", "Les mêmes vérifications que le scanner, sur chaque site, côte à côte.", "The same checks as the scanner, on every site, side by side."],
  "tools.how.monitor.3.t": ["You hear only when it matters", "Vous êtes prévenu seulement quand ça compte", "You hear only when it matters"],
  "tools.how.monitor.3.b": ["An email when a score moves or a new problem appears. No news means no email.", "Un e-mail quand une note bouge ou qu'un nouveau problème apparaît. Pas de nouvelle, pas d'e-mail.", "An email when a score moves or a new problem appears. No news means no email."],

  // ── Scanner page: what you get, example ─────────────────────────────────
  "tools.scanner.get.title": ["What your report shows", "Ce que montre votre rapport", "What your report shows"],
  "tools.scanner.get.1.t": ["Your score, out of 100", "Votre note, sur 100", "Your score, out of 100"],
  "tools.scanner.get.1.b": ["One number you can track, with separate scores for search, speed and ease of use.", "Un chiffre à suivre, avec des notes séparées pour la recherche, la vitesse et la facilité d'usage.", "One number you can track, with separate scores for search, speed and ease of use."],
  "tools.scanner.get.2.t": ["Real speed, measured", "La vitesse réelle, mesurée", "Real speed, measured"],
  "tools.scanner.get.2.b": ["How long your page takes to show and to respond, on the live site, not estimated.", "Le temps d'affichage et de réponse de votre page, sur le site en ligne, pas estimé.", "How long your page takes to show and to respond, on the live site, not estimated."],
  "tools.scanner.get.3.t": ["What to fix first", "Quoi corriger d'abord", "What to fix first"],
  "tools.scanner.get.3.b": ["The problems costing you visitors, in order, explained without jargon.", "Les problèmes qui vous font perdre des visiteurs, dans l'ordre, expliqués sans jargon.", "The problems costing you visitors, in order, explained without jargon."],
  "tools.scanner.example.title": ["An example report", "Un exemple de rapport", "An example report"],
  "tools.scanner.example.note": ["Illustration. Your report uses your own site's measurements.", "Illustration. Votre rapport utilise les mesures de votre propre site.", "Illustration. Your report uses your own site's measurements."],
  "tools.scanner.example.verdict": ["Solid foundations, clear gaps", "De bonnes bases, des manques clairs", "Solid foundations, clear gaps"],
  "tools.scanner.example.f1": ["Pages take 4.2 s to show on mobile", "Les pages mettent 4,2 s à s'afficher sur mobile", "Pages take 4.2 s to show on mobile"],
  "tools.scanner.example.f2": ["No booking or contact button above the fold", "Aucun bouton de réservation ou de contact visible d'emblée", "No booking or contact button above the fold"],
  "tools.scanner.example.f3": ["Email can be spoofed (no DMARC policy)", "Vos e-mails peuvent être usurpés (pas de règle DMARC)", "Email can be spoofed (no DMARC policy)"],
  "tools.scanner.example.f4": ["Secure connection (HTTPS) is in place", "La connexion sécurisée (HTTPS) est en place", "Secure connection (HTTPS) is in place"],
});
