import { tri } from "./pages/_tri";

// Text for this tool's pages, emails and API errors. Keys start with "tools."
// so the /tools client area carries them. Swahili is off: its column repeats
// the English.

/** English, French, and English again for Swahili. */
const b = (en: string, fr: string): [string, string, string] => [en, fr, en];

export default tri({
  "tools.answers.name": b("AI Answer Tracker", "Suivi des réponses IA"),
  "tools.answers.meta.title": b(
    "AI Answer Tracker: does ChatGPT recommend your business?",
    "Suivi des réponses IA : ChatGPT recommande-t-il votre entreprise ?",
  ),
  "tools.answers.meta.description": b(
    "See what ChatGPT and Claude answer when a customer asks for your kind of business nearby: whether you are named, at what position, who is named instead, the sources they rely on, and what to do about it.",
    "Voyez ce que ChatGPT et Claude répondent quand un client cherche votre type d'entreprise près de chez lui : si vous êtes cité, à quelle place, qui est cité à votre place, les sources utilisées, et quoi faire.",
  ),

  // Landing
  "tools.answers.hero.eyebrow": b("AI Answer Tracker", "Suivi des réponses IA"),
  "tools.answers.hero.title": b(
    "When customers ask AI for a business like yours, are you the answer?",
    "Quand vos clients demandent conseil à l'IA, est-ce votre nom qui ressort ?",
  ),
  "tools.answers.hero.body": b(
    "More people now ask an AI assistant instead of searching. Ask {assistants} the question your customers ask, and see whether you are named, who is named instead, and why.",
    "De plus en plus de gens posent la question à un assistant IA au lieu de faire une recherche. Posez à {assistants} la question de vos clients, et voyez si vous êtes cité, qui l'est à votre place, et pourquoi.",
  ),
  "tools.answers.assistants.both": b("ChatGPT and Claude", "ChatGPT et Claude"),
  "tools.answers.assistants.claude": b("Claude", "Claude"),
  "tools.answers.and": b(" and ", " et "),

  "tools.answers.form.business": b("Business name", "Nom de l'entreprise"),
  "tools.answers.form.businessPh": b("e.g. Bright Smile Dental", "ex. Cabinet dentaire Sourire"),
  "tools.answers.form.website": b("Website", "Site web"),
  "tools.answers.form.optional": b("(optional)", "(facultatif)"),
  "tools.answers.form.location": b("City or area", "Ville ou quartier"),
  "tools.answers.form.locationPh": b("e.g. Austin, TX", "ex. Lyon 6e"),
  "tools.answers.form.category": b("What you do", "Votre activité"),
  "tools.answers.form.categoryPh": b("e.g. family dentist", "ex. dentiste familial"),
  "tools.answers.form.question": b("The question your customer asks", "La question que pose votre client"),
  "tools.answers.form.questionHelp": b(
    "Pick one, or write it the way your customers would.",
    "Choisissez-en une, ou écrivez-la comme vos clients la poseraient.",
  ),
  "tools.answers.form.own": b("Write my own question", "Écrire ma propre question"),
  "tools.answers.form.submit": b("Check what AI answers", "Voir ce que répond l'IA"),
  "tools.answers.form.checking": b("Starting the check…", "Lancement de la vérification…"),
  "tools.answers.form.note": b(
    "No sign-up. The check takes about a minute. We only ask the assistants the question; we never tell them which business we are checking.",
    "Sans inscription. La vérification prend environ une minute. Nous posons seulement la question aux assistants, sans jamais leur dire quelle entreprise nous vérifions.",
  ),

  // Question templates ({category}, {location})
  "tools.answers.q.1": b("Who is the best {category} in {location}?", "Quelles sont les meilleures adresses de {category} à {location} ?"),
  "tools.answers.q.2": b(
    "Recommend a {category} near {location} that is open on weekends.",
    "Recommande-moi une adresse de {category} près de {location} ouverte le week-end.",
  ),
  "tools.answers.q.3": b("Which {category} in {location} has the best reviews?", "Quelle adresse de {category} à {location} a les meilleurs avis ?"),
  "tools.answers.q.4": b(
    "I just moved to {location}. Which {category} should I try?",
    "Je viens d'emménager à {location}. Quelle adresse de {category} me conseilles-tu ?",
  ),
  "tools.answers.q.5": b(
    "What is a good {category} in {location} with fair prices?",
    "Quelle est une bonne adresse de {category} à {location} à prix raisonnable ?",
  ),
  "tools.answers.q.6": b(
    "Can you list the top 5 {category} options in {location}?",
    "Peux-tu me donner les 5 meilleures adresses de {category} à {location} ?",
  ),
  "tools.answers.q.7": b(
    "Which {category} near {location} can see me quickly?",
    "Quelle adresse de {category} près de {location} peut me recevoir rapidement ?",
  ),
  "tools.answers.q.8": b(
    "Which {category} in {location} do locals recommend?",
    "Quelle adresse de {category} à {location} les gens du coin recommandent-ils ?",
  ),
  "tools.answers.q.9": b(
    "Which {category} in {location} would you trust for a first visit?",
    "À quelle adresse de {category} à {location} ferais-tu confiance pour une première visite ?",
  ),
  "tools.answers.q.10": b(
    "Compare the best {category} options in {location} for me.",
    "Compare pour moi les meilleures options de {category} à {location}.",
  ),

  "tools.answers.what.title": b("What the check shows you", "Ce que montre la vérification"),
  "tools.answers.what.1.title": b("Named or not, and where", "Cité ou non, et à quelle place"),
  "tools.answers.what.1.body": b(
    "Whether each assistant names your business, and its position when it gives a list.",
    "Si chaque assistant cite votre entreprise, et à quelle place quand il donne une liste.",
  ),
  "tools.answers.what.2.title": b("Who is named instead", "Qui est cité à votre place"),
  "tools.answers.what.2.body": b(
    "The businesses the assistant recommends to your customer, in the order it gives them.",
    "Les entreprises que l'assistant recommande à votre client, dans l'ordre où il les donne.",
  ),
  "tools.answers.what.3.title": b("The sources behind the answer", "Les sources derrière la réponse"),
  "tools.answers.what.3.body": b(
    "The review sites, directories, maps and pages the assistant relied on, with links.",
    "Les sites d'avis, annuaires, cartes et pages sur lesquels l'assistant s'est appuyé, avec les liens.",
  ),
  "tools.answers.what.4.title": b("What to do about it", "Quoi faire ensuite"),
  "tools.answers.what.4.body": b(
    "Practical next steps drawn from your results: where to be listed and reviewed, and how to make your site readable by AI.",
    "Des actions concrètes tirées de vos résultats : où être référencé et noté, et comment rendre votre site lisible par l'IA.",
  ),

  "tools.answers.how.1.t": b("Describe your business", "Décrivez votre entreprise"),
  "tools.answers.how.1.b": b(
    "Your name, your area and what you do. Pick a customer question or write your own.",
    "Votre nom, votre zone et votre activité. Choisissez une question de client ou écrivez la vôtre.",
  ),
  "tools.answers.how.2.t": b("We ask {assistants}", "Nous interrogeons {assistants}"),
  "tools.answers.how.2.b": b(
    "Each assistant searches the web and answers as it would for anyone. It is never told which business we are checking.",
    "Chaque assistant cherche sur le web et répond comme il le ferait pour n'importe qui. Il ne sait jamais quelle entreprise nous vérifions.",
  ),
  "tools.answers.how.3.t": b("You see the answer and what to do", "Vous voyez la réponse et quoi faire"),
  "tools.answers.how.3.b": b(
    "Whether you were named, who was, the sources used, and the steps most likely to change the answer.",
    "Si vous avez été cité, qui l'a été, les sources utilisées, et les actions les plus susceptibles de changer la réponse.",
  ),

  "tools.answers.full.title": b("The full report", "Le rapport complet"),
  "tools.answers.full.body": b(
    "One question is a snapshot. The full report asks up to 10 of your customers' questions on every assistant we check, so you see the pattern and not one answer.",
    "Une question donne un instantané. Le rapport complet pose jusqu'à 10 questions de vos clients à chaque assistant que nous vérifions, pour voir la tendance et pas une seule réponse.",
  ),
  "tools.answers.full.item1": b("Up to 10 customer questions, prefilled and editable", "Jusqu'à 10 questions de clients, préremplies et modifiables"),
  "tools.answers.full.item2": b("Every question asked of every assistant we check", "Chaque question posée à chaque assistant vérifié"),
  "tools.answers.full.item3": b("Share of voice: which competitors are named most, and how often you are", "Part de voix : les concurrents les plus cités, et votre propre fréquence"),
  "tools.answers.full.item4": b("Per-question details: answers, positions and sources", "Le détail par question : réponses, positions et sources"),
  "tools.answers.full.item5": b("A short, prioritised action plan written from your results", "Un plan d'action court et priorisé, rédigé à partir de vos résultats"),
  "tools.answers.full.cta": b("Start with a free check", "Commencer par une vérification gratuite"),

  "tools.answers.tldr.1": b(
    "The check asks real AI assistants a customer's question with live web search, and never tells them which business is being checked.",
    "La vérification pose la question d'un client à de vrais assistants IA, avec recherche web en direct, sans jamais leur dire quelle entreprise est vérifiée.",
  ),
  "tools.answers.tldr.2": b(
    "One question is free, without sign-up, up to {n} checks a day.",
    "Une question est gratuite, sans inscription, jusqu'à {n} vérifications par jour.",
  ),
  "tools.answers.tldr.3": b(
    "The full report covers up to 10 questions with share of voice and an action plan, for {price}, paid once.",
    "Le rapport complet couvre jusqu'à 10 questions, avec la part de voix et un plan d'action, pour {price}, en un seul paiement.",
  ),

  "tools.answers.faq.1.q": b("Is this what my customers really see?", "Est-ce vraiment ce que voient mes clients ?"),
  "tools.answers.faq.1.a": b(
    "It is what the assistant answered to that question when we asked it, with web search on. Answers vary with the person, their location, their past conversations and the day, so treat one answer as a sample, not a fixed ranking.",
    "C'est ce que l'assistant a répondu à cette question quand nous l'avons posée, avec la recherche web activée. Les réponses varient selon la personne, son lieu, ses conversations passées et le jour : considérez une réponse comme un échantillon, pas comme un classement fixe.",
  ),
  "tools.answers.faq.2.q": b("Do you tell the assistant which business to look for?", "Dites-vous à l'assistant quelle entreprise chercher ?"),
  "tools.answers.faq.2.a": b(
    "No. The assistant only sees the customer's question. We read its answer afterwards to find your business, so the result is not biased towards you.",
    "Non. L'assistant ne voit que la question du client. Nous lisons sa réponse ensuite pour y trouver votre entreprise : le résultat n'est donc pas orienté en votre faveur.",
  ),
  "tools.answers.faq.3.q": b("How many free checks can I run?", "Combien de vérifications gratuites puis-je faire ?"),
  "tools.answers.faq.3.a": b(
    "Up to {n} a day. Asking the same question for the same business and place again within 24 hours shows the stored result.",
    "Jusqu'à {n} par jour. La même question pour la même entreprise et le même lieu dans les 24 heures affiche le résultat déjà enregistré.",
  ),
  "tools.answers.faq.4.q": b("What is in the full report?", "Que contient le rapport complet ?"),
  "tools.answers.faq.4.a": b(
    "Up to 10 of your customers' questions asked of every assistant we check, a table of the competitors named most, the details of every answer and its sources, and a short action plan. It costs {price}, paid once, and the private link is emailed to you when it is ready.",
    "Jusqu'à 10 questions de vos clients posées à chaque assistant vérifié, un tableau des concurrents les plus cités, le détail de chaque réponse et de ses sources, et un plan d'action court. Il coûte {price}, en un seul paiement, et le lien privé vous est envoyé par e-mail dès qu'il est prêt.",
  ),
  "tools.answers.faq.5.q": b("How do I get named more often?", "Comment être cité plus souvent ?"),
  "tools.answers.faq.5.a": b(
    "Assistants lean on what the web says about you: review sites, directories, maps listings and your own site. Being listed and reviewed where they look, and having a site AI can read, are the usual first steps. The results page lists the sources the assistant used for your question.",
    "Les assistants s'appuient sur ce que le web dit de vous : sites d'avis, annuaires, fiches de cartes et votre propre site. Être référencé et noté là où ils regardent, et avoir un site lisible par l'IA, sont les premières étapes habituelles. La page de résultats liste les sources utilisées pour votre question.",
  ),

  // Results page
  "tools.answers.r.back": b("AI Answer Tracker", "Suivi des réponses IA"),
  "tools.answers.r.title": b("What AI answers about {business}", "Ce que l'IA répond pour {business}"),
  "tools.answers.r.freeLabel": b("Answer check", "Vérification des réponses"),
  "tools.answers.r.fullLabel": b("Full report · {n} questions", "Rapport complet · {n} questions"),
  "tools.answers.r.running": b("Asking {names} your customer's question…", "Nous posons la question de votre client à {names}…"),
  "tools.answers.r.progress": b("{done} of {total} answers read", "{done} réponses lues sur {total}"),
  "tools.answers.r.waitFree": b("This usually takes about a minute.", "Cela prend en général environ une minute."),
  "tools.answers.r.waitFull": b(
    "A full report takes a few minutes. You can close this page: we will email you the link when it is ready.",
    "Un rapport complet prend quelques minutes. Vous pouvez fermer cette page : nous vous enverrons le lien par e-mail dès qu'il sera prêt.",
  ),
  "tools.answers.r.failed": b(
    "We could not complete this check. Nothing was charged.",
    "Nous n'avons pas pu terminer cette vérification. Rien n'a été facturé.",
  ),
  "tools.answers.r.failedPaid": b(
    "We hit a problem writing your report. We retry automatically when you reload this page; if it still fails, reply to your receipt email and we will sort it out.",
    "Nous avons rencontré un problème en préparant votre rapport. Nous réessayons automatiquement quand vous rechargez cette page ; si cela échoue encore, répondez à l'e-mail de votre reçu et nous réglerons cela.",
  ),
  "tools.answers.r.budgetPaid": b(
    "Your report is paid and queued. Our AI checks are paused for a short while; reload this page later and it will continue where it stopped.",
    "Votre rapport est payé et en file d'attente. Nos vérifications IA sont en pause pour un court moment ; rechargez cette page plus tard et elle reprendra là où elle s'est arrêtée.",
  ),
  "tools.answers.r.tryAgain": b("Try again", "Réessayer"),
  "tools.answers.r.confirming": b(
    "Thank you. We are confirming your payment; your report starts right after.",
    "Merci. Nous confirmons votre paiement ; votre rapport démarre juste après.",
  ),
  "tools.answers.r.unpaid": b("This report has not been paid yet.", "Ce rapport n'a pas encore été payé."),
  "tools.answers.r.canceled": b("Checkout was cancelled. Nothing was charged.", "Le paiement a été annulé. Rien n'a été facturé."),
  "tools.answers.r.visibility": b("AI visibility", "Visibilité dans l'IA"),
  "tools.answers.r.visibilityBody": b(
    "{named} of {checked} answers named your business.",
    "{named} réponse(s) sur {checked} citent votre entreprise.",
  ),
  "tools.answers.r.reused": b(
    "The same question was checked for this business in the last 24 hours, so this is that result.",
    "La même question a été vérifiée pour cette entreprise dans les dernières 24 heures : voici ce résultat.",
  ),
  "tools.answers.r.chatgptFailed": b("ChatGPT could not be checked this time.", "ChatGPT n'a pas pu être vérifié cette fois-ci."),
  "tools.answers.r.assistantFailed": b("{name} could not be checked this time.", "{name} n'a pas pu être vérifié cette fois-ci."),
  "tools.answers.r.notChecked": b("Not checked", "Non vérifié"),
  "tools.answers.r.named": b("Named", "Cité"),
  "tools.answers.r.namedAt": b("Named #{n}", "Cité n° {n}"),
  "tools.answers.r.notNamed": b("Not named", "Non cité"),
  "tools.answers.r.recommended": b("Who it recommended", "Ce qu'il a recommandé"),
  "tools.answers.r.showAnswer": b("Show the full answer", "Voir la réponse complète"),
  "tools.answers.r.hideAnswer": b("Hide the answer", "Masquer la réponse"),
  "tools.answers.r.sources": b("Sources", "Sources"),
  "tools.answers.r.sov": b("Who gets named most", "Qui est cité le plus souvent"),
  "tools.answers.r.sovBody": b("Across all {total} answers checked.", "Sur l'ensemble des {total} réponses vérifiées."),
  "tools.answers.r.sovName": b("Business", "Entreprise"),
  "tools.answers.r.sovCount": b("Answers", "Réponses"),
  "tools.answers.r.you": b("you", "vous"),
  "tools.answers.r.why": b("Why: what the assistant leaned on", "Pourquoi : ce sur quoi l'assistant s'est appuyé"),
  "tools.answers.r.whyBody": b(
    "Assistants build their answers from what the web says. These are the sites behind these answers.",
    "Les assistants construisent leurs réponses à partir de ce que dit le web. Voici les sites derrière ces réponses.",
  ),
  "tools.answers.r.whyNone": b(
    "The assistant did not cite any sources for this answer.",
    "L'assistant n'a cité aucune source pour cette réponse.",
  ),
  "tools.answers.r.inAnswers": b("{n}×", "{n}×"),
  "tools.answers.r.todo": b("What to do", "Quoi faire"),
  "tools.answers.r.alsoDo": b("Also worth doing", "À faire aussi"),
  "tools.answers.r.honest": b(
    "An honest note: AI answers vary by person, place and day. The same question can get a different answer tomorrow, or for someone a few streets away. Use this as a sample of what customers may see, not a fixed ranking.",
    "En toute franchise : les réponses de l'IA varient selon la personne, le lieu et le jour. La même question peut obtenir une autre réponse demain, ou pour quelqu'un à quelques rues de là. Considérez ceci comme un échantillon de ce que vos clients peuvent voir, pas comme un classement fixe.",
  ),

  "tools.answers.kind.reviews": b("Review sites", "Sites d'avis"),
  "tools.answers.kind.maps": b("Maps", "Cartes"),
  "tools.answers.kind.directory": b("Directories", "Annuaires"),
  "tools.answers.kind.you": b("Your website", "Votre site web"),
  "tools.answers.kind.social": b("Social and forums", "Réseaux sociaux et forums"),
  "tools.answers.kind.other": b("Other sites", "Autres sites"),

  // Tips
  "tools.answers.tip.listings.t": b("Get listed and reviewed on {sites}", "Soyez référencé et noté sur {sites}"),
  "tools.answers.tip.listings.b": b(
    "These are the sites the assistant relied on. Claim or create your profile on each, keep your name, address and hours identical everywhere, and ask happy customers for reviews there.",
    "Ce sont les sites sur lesquels l'assistant s'est appuyé. Revendiquez ou créez votre fiche sur chacun, gardez un nom, une adresse et des horaires identiques partout, et demandez à vos clients satisfaits d'y laisser un avis.",
  ),
  "tools.answers.tip.listingsGeneric.t": b("Be listed where assistants look", "Soyez présent là où regardent les assistants"),
  "tools.answers.tip.listingsGeneric.b": b(
    "Keep your maps listing and the main review sites and directories for your trade complete and up to date, with the same name, address and hours everywhere, and ask happy customers for reviews.",
    "Tenez à jour votre fiche sur les cartes et sur les principaux sites d'avis et annuaires de votre métier, avec le même nom, la même adresse et les mêmes horaires partout, et demandez des avis à vos clients satisfaits.",
  ),
  "tools.answers.tip.competitor.t": b("See why {name} is named", "Comprenez pourquoi {name} est cité"),
  "tools.answers.tip.competitor.b": b(
    "{name} was named in {count} of {total} answers. Look at their listings, reviews and website: what they say clearly is what the assistant repeats.",
    "{name} est cité dans {count} réponse(s) sur {total}. Regardez ses fiches, ses avis et son site : ce qu'il dit clairement, c'est ce que l'assistant répète.",
  ),
  "tools.answers.tip.noSite.t": b("Give the assistants a website to read", "Donnez aux assistants un site à lire"),
  "tools.answers.tip.noSite.b": b(
    "Without a website, assistants can only repeat what others say about you. A simple site that states what you do, where and when helps.",
    "Sans site web, les assistants ne peuvent que répéter ce que d'autres disent de vous. Un site simple qui dit ce que vous faites, où et quand, aide.",
  ),
  "tools.answers.tip.noSite.cta": b("Check what AI can read on a site", "Vérifier ce que l'IA peut lire sur un site"),
  "tools.answers.tip.readable.t": b("Make your website readable by AI", "Rendez votre site lisible par l'IA"),
  "tools.answers.tip.readable.b": b(
    "The assistant did not use your website here. Check that AI crawlers are allowed in and that your services, area and hours are written plainly on the page.",
    "L'assistant n'a pas utilisé votre site ici. Vérifiez que les robots d'IA y ont accès et que vos services, votre zone et vos horaires sont écrits clairement sur la page.",
  ),
  "tools.answers.tip.readable.cta": b("Run the AI Agent Readiness check", "Lancer le test de compatibilité IA"),
  "tools.answers.tip.siteCited.t": b("Your website is being read: keep it sharp", "Votre site est lu : gardez-le précis"),
  "tools.answers.tip.siteCited.b": b(
    "The assistant used your own site. Keep your services, area, hours and prices current there, and check nothing blocks AI crawlers.",
    "L'assistant a utilisé votre propre site. Gardez-y vos services, votre zone, vos horaires et vos prix à jour, et vérifiez que rien ne bloque les robots d'IA.",
  ),
  "tools.answers.tip.siteCited.cta": b("Run the AI Agent Readiness check", "Lancer le test de compatibilité IA"),
  "tools.answers.tip.social.t": b("Be part of the conversation", "Participez à la conversation"),
  "tools.answers.tip.social.b": b(
    "The assistant also drew on social sites or forums. An active, accurate profile and real answers to local questions help you show up there.",
    "L'assistant s'est aussi appuyé sur des réseaux sociaux ou des forums. Un profil actif et exact, et de vraies réponses aux questions locales, vous aident à y apparaître.",
  ),
  "tools.answers.tip.service.t": b("Want it done for you?", "Vous préférez qu'on s'en charge ?"),
  "tools.answers.tip.service.b": b(
    "Our AI visibility service works on the listings, reviews and site content assistants rely on.",
    "Notre service de visibilité IA travaille sur les fiches, les avis et le contenu du site sur lesquels s'appuient les assistants.",
  ),
  "tools.answers.tip.service.cta": b("See the AI visibility service", "Voir le service de visibilité IA"),
  "tools.answers.tip.book.t": b("Talk it through", "Parlons-en"),
  "tools.answers.tip.book.b": b(
    "Book a call and we will go through your results with you.",
    "Réservez un appel et nous passerons vos résultats en revue avec vous.",
  ),
  "tools.answers.tip.book.cta": b("Book a call", "Réserver un appel"),

  // Full report offer (results page)
  "tools.answers.offer.title": b("See the full picture", "Voyez l'ensemble"),
  "tools.answers.offer.body": b(
    "One question is one sample. The full report asks up to 10 of your customers' questions on every assistant we check, for {price}, paid once.",
    "Une question n'est qu'un échantillon. Le rapport complet pose jusqu'à 10 questions de vos clients à chaque assistant vérifié, pour {price}, en un seul paiement.",
  ),
  "tools.answers.offer.item1": b("Every question on every assistant", "Chaque question sur chaque assistant"),
  "tools.answers.offer.item2": b("Which competitors are named most", "Les concurrents les plus cités"),
  "tools.answers.offer.item3": b("Answers, positions and sources for each question", "Réponses, positions et sources pour chaque question"),
  "tools.answers.offer.item4": b("A short, prioritised action plan", "Un plan d'action court et priorisé"),
  "tools.answers.offer.questions": b("Your customers' questions (up to {n})", "Les questions de vos clients (jusqu'à {n})"),
  "tools.answers.offer.questionN": b("Question {n}", "Question {n}"),
  "tools.answers.offer.remove": b("Remove question {n}", "Retirer la question {n}"),
  "tools.answers.offer.add": b("Add a question", "Ajouter une question"),
  "tools.answers.offer.email": b("Email for your report", "E-mail pour recevoir le rapport"),
  "tools.answers.offer.emailHelp": b(
    "We email you the private link when the report is ready, usually within a few minutes.",
    "Nous vous envoyons le lien privé dès que le rapport est prêt, en général en quelques minutes.",
  ),
  "tools.answers.offer.buy": b("Get the full report · {price}", "Obtenir le rapport complet · {price}"),

  // Stripe
  "tools.answers.stripe.name": b("TIBLOGICS AI Answer Tracker: full report", "TIBLOGICS Suivi des réponses IA : rapport complet"),
  "tools.answers.stripe.desc": b("{n} customer questions for {business}", "{n} questions de clients pour {business}"),

  // Email
  "tools.answers.email.subject": b("Your AI answer report for {business} is ready", "Votre rapport de réponses IA pour {business} est prêt"),
  "tools.answers.email.title": b("Your report is ready", "Votre rapport est prêt"),
  "tools.answers.email.body": b(
    "We asked the AI assistants your customers' questions about {business}. Your report shows where you are named, who is named instead, the sources they relied on, and what to do next.",
    "Nous avons posé aux assistants IA les questions de vos clients au sujet de {business}. Votre rapport montre où vous êtes cité, qui l'est à votre place, les sources utilisées, et quoi faire ensuite.",
  ),
  "tools.answers.email.button": b("Open your report", "Ouvrir votre rapport"),
  "tools.answers.email.help": b("Questions about your results? Reply to this email.", "Des questions sur vos résultats ? Répondez à cet e-mail."),
  "tools.answers.email.private": b(
    "This link is private to you. Anyone with it can open the report, so share it with care.",
    "Ce lien vous est réservé. Toute personne qui l'a peut ouvrir le rapport : partagez-le avec prudence.",
  ),

  // API errors
  "tools.answers.err.generic": b("Something went wrong. Please try again.", "Une erreur s'est produite. Veuillez réessayer."),
  "tools.answers.err.rate": b("Too many requests. Please wait a few minutes.", "Trop de demandes. Veuillez patienter quelques minutes."),
  "tools.answers.err.daily": b(
    "You have used your {n} free checks for today. Come back tomorrow, or get the full report from one of your results.",
    "Vous avez utilisé vos {n} vérifications gratuites du jour. Revenez demain, ou obtenez le rapport complet depuis l'un de vos résultats.",
  ),
  "tools.answers.err.cap": b(
    "We have reached today's limit of free checks. Please try again tomorrow.",
    "Nous avons atteint la limite de vérifications gratuites pour aujourd'hui. Veuillez réessayer demain.",
  ),
  "tools.answers.err.budget": b(
    "AI checks are temporarily unavailable. Please try again a little later.",
    "Les vérifications IA sont momentanément indisponibles. Veuillez réessayer un peu plus tard.",
  ),
  "tools.answers.err.notFound": b("This result was not found. Check the link.", "Ce résultat est introuvable. Vérifiez le lien."),
  "tools.answers.err.notReady": b(
    "The full report can be ordered once this check has finished.",
    "Le rapport complet peut être commandé une fois cette vérification terminée.",
  ),
  "tools.answers.err.paymentsOff": b("Payments are not available right now.", "Les paiements ne sont pas disponibles pour le moment."),
  "tools.answers.err.checkoutFailed": b(
    "We could not open the payment page. Please try again.",
    "Nous n'avons pas pu ouvrir la page de paiement. Veuillez réessayer.",
  ),
  "tools.answers.err.field.business": b("Enter your business name (2 to 120 characters).", "Indiquez le nom de votre entreprise (2 à 120 caractères)."),
  "tools.answers.err.field.website": b("Enter a valid website address, or leave it empty.", "Indiquez une adresse de site valide, ou laissez le champ vide."),
  "tools.answers.err.field.location": b("Enter your city or area (2 to 80 characters).", "Indiquez votre ville ou quartier (2 à 80 caractères)."),
  "tools.answers.err.field.category": b("Say what you do (2 to 80 characters).", "Indiquez votre activité (2 à 80 caractères)."),
  "tools.answers.err.field.question": b("Write a question of 8 to 200 characters.", "Écrivez une question de 8 à 200 caractères."),
  "tools.answers.err.field.questions": b(
    "Give between 1 and 10 questions, each 8 to 200 characters.",
    "Indiquez entre 1 et 10 questions, de 8 à 200 caractères chacune.",
  ),
  "tools.answers.err.field.email": b("Enter a valid email address.", "Indiquez une adresse e-mail valide."),
  "tools.answers.err.field.generic": b("Please check the form.", "Veuillez vérifier le formulaire."),
});
