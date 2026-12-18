import { tri } from "./pages/_tri";

// Text for this tool's pages, emails and API errors. Keys start with "tools."
// so the /tools client area carries them. Swahili is off: its column repeats
// the English.
//
// The chat inside the iframe on customers' sites (app/receptionist/[publicId])
// sends only tools.rcp.chat.*, tools.rcp.lead.* and tools.rcp.err.* itself.

const e = (en: string, fr: string): [string, string, string] => [en, fr, en];

export default tri({
  // ── Names and metadata ─────────────────────────────────────────────────
  "tools.rcp.name": e("AI Receptionist", "Réceptionniste IA"),
  "tools.rcp.meta.title": e("Instant AI Receptionist for your website", "Réceptionniste IA instantané pour votre site"),
  "tools.rcp.meta.description": e(
    "Paste your website address and get a chat assistant that answers visitors from your own site and takes their details when it can't. Try it free of charge, then go live with one line of code.",
    "Collez l'adresse de votre site et obtenez un assistant de discussion qui répond aux visiteurs à partir de votre propre site et prend leurs coordonnées quand il ne sait pas. Essayez-le sans frais, puis mettez-le en ligne avec une seule ligne de code.",
  ),

  // ── Hero ───────────────────────────────────────────────────────────────
  "tools.rcp.hero.title": e("A receptionist for your website, ready in about two minutes", "Un réceptionniste pour votre site, prêt en deux minutes environ"),
  "tools.rcp.hero.lead": e(
    "Paste your website address. We read your pages and build a chat assistant that answers your visitors' questions using only what your site says, and takes their name and contact when they want to book or talk to someone.",
    "Collez l'adresse de votre site. Nous lisons vos pages et créons un assistant de discussion qui répond aux questions de vos visiteurs uniquement à partir de ce que dit votre site, et qui prend leur nom et leurs coordonnées quand ils veulent réserver ou parler à quelqu'un.",
  ),
  "tools.rcp.hero.point1": e("Try it right here before you pay anything.", "Essayez-le ici même avant de payer quoi que ce soit."),
  "tools.rcp.hero.point2": e("Answers in your visitor's language, from your own pages.", "Répond dans la langue du visiteur, à partir de vos propres pages."),
  "tools.rcp.hero.point3": e("Put it on your site for {price} a month with one line of code.", "Installez-le sur votre site pour {price} par mois avec une seule ligne de code."),

  // ── Form ───────────────────────────────────────────────────────────────
  "tools.rcp.form.url": e("Your website address", "L'adresse de votre site"),
  "tools.rcp.form.urlPh": e("yourbusiness.com", "votreentreprise.com"),
  "tools.rcp.form.name": e("Business name", "Nom de l'entreprise"),
  "tools.rcp.form.optional": e("Optional", "Facultatif"),
  "tools.rcp.form.language": e("Language", "Langue"),
  "tools.rcp.form.email": e("Your email", "Votre adresse e-mail"),
  "tools.rcp.form.emailHint": e(
    "Optional. We'll send you the private link to manage your assistant, and visitors' details go here.",
    "Facultatif. Nous vous enverrons le lien privé pour gérer votre assistant, et les coordonnées des visiteurs arriveront ici.",
  ),
  "tools.rcp.form.submit": e("Build my receptionist", "Créer mon réceptionniste"),
  "tools.rcp.form.note": e(
    "We only read public pages of the site you enter. Up to three builds a day per visitor.",
    "Nous lisons uniquement les pages publiques du site indiqué. Jusqu'à trois créations par jour et par visiteur.",
  ),

  // ── Building ───────────────────────────────────────────────────────────
  "tools.rcp.building.title": e("Building your receptionist...", "Création de votre réceptionniste..."),
  "tools.rcp.building.step1": e("Reading your website", "Lecture de votre site"),
  "tools.rcp.building.step2": e("Writing down what your business offers", "Relevé de ce que propose votre entreprise"),
  "tools.rcp.building.step3": e("Getting your assistant ready to chat", "Préparation de votre assistant"),
  "tools.rcp.building.note": e("This usually takes about two minutes. You can keep this page open.", "Cela prend généralement deux minutes environ. Vous pouvez garder cette page ouverte."),
  "tools.rcp.building.slow": e(
    "This is taking longer than usual. Keep your private link: the page behind it updates when the build finishes.",
    "Cela prend plus de temps que d'habitude. Gardez votre lien privé : la page s'actualisera à la fin de la création.",
  ),

  // ── Failure ────────────────────────────────────────────────────────────
  "tools.rcp.fail.title": e("We couldn't build this one", "Nous n'avons pas pu créer cet assistant"),
  "tools.rcp.fail.invalid": e("That doesn't look like a website address. Check it and try again.", "Cela ne ressemble pas à une adresse de site. Vérifiez-la et réessayez."),
  "tools.rcp.fail.private": e("That address is on a private network, so we can't read it.", "Cette adresse est sur un réseau privé : nous ne pouvons pas la lire."),
  "tools.rcp.fail.unreachable": e(
    "We couldn't reach that website. Check the address, make sure the site is online, and try again.",
    "Nous n'avons pas pu joindre ce site. Vérifiez l'adresse, assurez-vous que le site est en ligne, puis réessayez.",
  ),
  "tools.rcp.fail.empty": e(
    "We reached the site but found almost no readable text (it may be built entirely with scripts or images).",
    "Nous avons joint le site, mais presque aucun texte lisible n'y figure (il est peut-être entièrement construit avec des scripts ou des images).",
  ),
  "tools.rcp.fail.budget": e("Our assistant service is very busy right now. Please try again later today.", "Notre service d'assistants est très sollicité en ce moment. Réessayez plus tard dans la journée."),
  "tools.rcp.fail.ai": e("Something went wrong while reading your pages. Please try again.", "Un problème est survenu pendant la lecture de vos pages. Veuillez réessayer."),
  "tools.rcp.fail.again": e("Try again", "Réessayer"),

  // ── Ready ──────────────────────────────────────────────────────────────
  "tools.rcp.ready.title": e("{name}'s receptionist is ready. Ask it something.", "Le réceptionniste de {name} est prêt. Posez-lui une question."),
  "tools.rcp.ready.tryTitle": e("Test it like a customer would", "Testez-le comme le ferait un client"),
  "tools.rcp.ready.tryBody": e(
    "Ask about your services, prices or hours, ask to book, or ask something your site doesn't say. It should answer from your pages, or offer to take the visitor's details.",
    "Demandez vos services, vos prix ou vos horaires, demandez à réserver, ou posez une question à laquelle votre site ne répond pas. Il doit répondre à partir de vos pages ou proposer de prendre les coordonnées du visiteur.",
  ),
  "tools.rcp.ready.liveTitle": e("Put it on your website", "Installez-le sur votre site"),
  "tools.rcp.ready.liveBody": e(
    "Edit what it says, then go live for {price} a month and paste one line of code into your site.",
    "Modifiez ce qu'il dit, puis passez en ligne pour {price} par mois et collez une ligne de code dans votre site.",
  ),
  "tools.rcp.ready.manage": e("Edit and go live", "Modifier et mettre en ligne"),
  "tools.rcp.ready.another": e("Build another one", "En créer un autre"),
  "tools.rcp.manageLink.title": e("Your private link", "Votre lien privé"),
  "tools.rcp.manageLink.body": e(
    "This link is the only way to manage your assistant. Bookmark it or copy it somewhere safe, and don't share it.",
    "Ce lien est le seul moyen de gérer votre assistant. Ajoutez-le à vos favoris ou copiez-le en lieu sûr, et ne le partagez pas.",
  ),
  "tools.rcp.manageLink.open": e("Open my page", "Ouvrir ma page"),
  "tools.rcp.manageLink.copy": e("Copy link", "Copier le lien"),
  "tools.rcp.copied": e("Copied", "Copié"),

  // ── How it works ───────────────────────────────────────────────────────
  "tools.rcp.how.1.t": e("Paste your site", "Collez votre site"),
  "tools.rcp.how.1.b": e("Enter your website address, and your business name if you like.", "Indiquez l'adresse de votre site et, si vous le souhaitez, le nom de votre entreprise."),
  "tools.rcp.how.2.t": e("We read it", "Nous le lisons"),
  "tools.rcp.how.2.b": e(
    "We read your home page and your key pages (services, prices, hours, contact, FAQ) and note the facts.",
    "Nous lisons votre page d'accueil et vos pages clés (services, prix, horaires, contact, FAQ) et en relevons les faits.",
  ),
  "tools.rcp.how.3.t": e("Try it, then go live", "Essayez-le, puis passez en ligne"),
  "tools.rcp.how.3.b": e("Chat with it here. When you're happy, go live for {price} a month and paste one line of code.", "Discutez avec lui ici. Quand il vous convient, passez en ligne pour {price} par mois et collez une ligne de code."),

  // ── What it does ───────────────────────────────────────────────────────
  "tools.rcp.what.title": e("What your receptionist does", "Ce que fait votre réceptionniste"),
  "tools.rcp.what.answers.t": e("Answers from your own website", "Répond à partir de votre site"),
  "tools.rcp.what.answers.b": e("Services, prices, hours, locations and policies, as your pages state them.", "Services, prix, horaires, adresses et conditions, tels que vos pages les présentent."),
  "tools.rcp.what.leads.t": e("Takes visitors' details", "Prend les coordonnées des visiteurs"),
  "tools.rcp.what.leads.b": e(
    "When it can't answer, or someone wants to talk to you, it asks for their name and contact and emails them to you with the conversation.",
    "Quand il ne peut pas répondre, ou qu'un visiteur veut vous parler, il demande son nom et ses coordonnées et vous les envoie par e-mail avec la conversation.",
  ),
  "tools.rcp.what.booking.t": e("Points to your booking page", "Renvoie vers votre page de réservation"),
  "tools.rcp.what.booking.b": e("If your site links to online booking or lists a phone number, it gives them when visitors want to book.", "Si votre site propose une réservation en ligne ou un numéro de téléphone, il les indique aux visiteurs qui veulent réserver."),
  "tools.rcp.what.languages.t": e("Speaks your visitors' language", "Parle la langue de vos visiteurs"),
  "tools.rcp.what.languages.b": e("It replies in the language the visitor writes in. The chat window itself comes in English, French, Spanish, German and Chinese, picked from the visitor's browser.", "Il répond dans la langue du visiteur. La fenêtre de discussion existe en anglais, français, espagnol, allemand et chinois, choisie selon le navigateur du visiteur."),
  "tools.rcp.what.control.t": e("You stay in control", "Vous gardez la main"),
  "tools.rcp.what.control.b": e("Change the greeting, add your own questions and answers, correct the hours, and rebuild from your site once a day.", "Modifiez l'accueil, ajoutez vos propres questions-réponses, corrigez les horaires et relancez la lecture de votre site une fois par jour."),
  "tools.rcp.what.honest.t": e("Doesn't make things up", "N'invente rien"),
  "tools.rcp.what.honest.b": e("It never invents prices, hours or policies, and politely declines questions unrelated to your business.", "Il n'invente jamais de prix, d'horaires ni de conditions, et décline poliment les questions sans rapport avec votre entreprise."),

  // ── Price and embed ────────────────────────────────────────────────────
  "tools.rcp.price.title": e("Going live on your website", "Mise en ligne sur votre site"),
  "tools.rcp.price.perMonth": e("/ month", "/ mois"),
  "tools.rcp.price.p1": e("Up to {n} visitor messages a month", "Jusqu'à {n} messages de visiteurs par mois"),
  "tools.rcp.price.p2": e("Visitors' details emailed to you, with the conversation", "Coordonnées des visiteurs envoyées par e-mail, avec la conversation"),
  "tools.rcp.price.p3": e("Edit the greeting, questions and hours whenever you like", "Modifiez l'accueil, les questions et les horaires quand vous voulez"),
  "tools.rcp.price.p4": e("Monthly, cancel any time from your billing page", "Mensuel, résiliable à tout moment depuis votre page de facturation"),
  "tools.rcp.price.cta": e("Build yours", "Créer le vôtre"),
  "tools.rcp.embed.title": e("One line on your site", "Une ligne sur votre site"),
  "tools.rcp.embed.body": e(
    "Paste this before the closing body tag of your site, or in your site builder's custom code box. A chat button appears in the corner of every page.",
    "Collez ceci avant la balise body de fermeture de votre site, ou dans la zone de code personnalisé de votre outil de création de site. Un bouton de discussion apparaît dans le coin de chaque page.",
  ),
  "tools.rcp.embed.note": e("Your own code, with your assistant's id, appears on your private page once you go live.", "Votre propre code, avec l'identifiant de votre assistant, apparaît sur votre page privée une fois en ligne."),

  // ── Takeaways and FAQ ──────────────────────────────────────────────────
  "tools.rcp.tldr.1": e(
    "The AI Receptionist turns your website into a chat assistant in about two minutes: paste the address, and it answers from your own pages.",
    "Le Réceptionniste IA transforme votre site en assistant de discussion en deux minutes environ : collez l'adresse, il répond à partir de vos propres pages.",
  ),
  "tools.rcp.tldr.2": e(
    "When it can't answer, or a visitor wants to book or speak to someone, it takes their name and contact and emails them to you.",
    "Quand il ne peut pas répondre, ou qu'un visiteur veut réserver ou parler à quelqu'un, il prend son nom et ses coordonnées et vous les envoie par e-mail.",
  ),
  "tools.rcp.tldr.3": e(
    "Trying it on this page costs nothing. Putting it on your site costs {price} a month for up to {n} messages, with one line of embed code.",
    "L'essayer sur cette page ne coûte rien. L'installer sur votre site coûte {price} par mois pour jusqu'à {n} messages, avec une ligne de code.",
  ),
  "tools.rcp.faq.source.q": e("Where do the answers come from?", "D'où viennent les réponses ?"),
  "tools.rcp.faq.source.a": e(
    "Only from your website: your home page and up to 12 of your key pages, plus anything you add yourself on your private page. It doesn't search the internet.",
    "Uniquement de votre site : votre page d'accueil et jusqu'à 12 de vos pages clés, plus ce que vous ajoutez vous-même sur votre page privée. Il ne cherche pas sur Internet.",
  ),
  "tools.rcp.faq.unknown.q": e("What happens when it doesn't know the answer?", "Que se passe-t-il quand il ne connaît pas la réponse ?"),
  "tools.rcp.faq.unknown.a": e(
    "It says so, gives your phone number or booking link if your site lists them, and offers to take the visitor's name and contact. You get those details by email.",
    "Il le dit, donne votre numéro de téléphone ou votre lien de réservation si votre site les indique, et propose de prendre le nom et les coordonnées du visiteur. Vous les recevez par e-mail.",
  ),
  "tools.rcp.faq.price.q": e("How much does it cost?", "Combien cela coûte-t-il ?"),
  "tools.rcp.faq.price.a": e(
    "Building it and trying it on this page costs nothing. Putting it on your own website costs {price} a month and covers up to {n} visitor messages a month.",
    "Le créer et l'essayer sur cette page ne coûte rien. L'installer sur votre propre site coûte {price} par mois et couvre jusqu'à {n} messages de visiteurs par mois.",
  ),
  "tools.rcp.faq.install.q": e("How do I put it on my site?", "Comment l'installer sur mon site ?"),
  "tools.rcp.faq.install.a": e(
    "Once you go live, your private page shows one line of code. Paste it into your site (most site builders have a custom code box). A chat button then appears on every page.",
    "Une fois en ligne, votre page privée affiche une ligne de code. Collez-la dans votre site (la plupart des outils de création ont une zone de code personnalisé). Un bouton de discussion apparaît alors sur chaque page.",
  ),
  "tools.rcp.faq.lang.q": e("Which languages does it speak?", "Quelles langues parle-t-il ?"),
  "tools.rcp.faq.lang.a": e("It replies in the language each visitor writes in, whatever it is. The chat window (buttons, the contact form and messages) is in English, French, Spanish, German or Chinese, chosen automatically from the visitor's browser. You can also fix one with data-lang in the embed line, for example data-lang=\"es\".", "Il répond dans la langue de chaque visiteur, quelle qu'elle soit. La fenêtre de discussion (boutons, formulaire de contact et messages) est en anglais, français, espagnol, allemand ou chinois, choisie automatiquement selon le navigateur du visiteur. Vous pouvez aussi en imposer une avec data-lang dans la ligne d'intégration, par exemple data-lang=\"es\"."),
  "tools.rcp.faq.change.q": e("Can I change what it says?", "Puis-je modifier ce qu'il dit ?"),
  "tools.rcp.faq.change.a": e(
    "Yes. On your private page you can change the greeting, add your own questions and answers, correct the hours, choose where visitors' details are sent, and rebuild from your website once a day.",
    "Oui. Sur votre page privée, vous pouvez modifier l'accueil, ajouter vos propres questions-réponses, corriger les horaires, choisir où envoyer les coordonnées des visiteurs et relancer la lecture de votre site une fois par jour.",
  ),
  "tools.rcp.faq.cancel.q": e("Can I cancel?", "Puis-je résilier ?"),
  "tools.rcp.faq.cancel.a": e(
    "Yes, any time, from the billing page linked on your private page. The chat stops answering on your site at the end of the subscription.",
    "Oui, à tout moment, depuis la page de facturation accessible depuis votre page privée. La discussion cesse de répondre sur votre site à la fin de l'abonnement.",
  ),

  // ── Chat ───────────────────────────────────────────────────────────────
  "tools.rcp.chat.subtitle": e("Virtual assistant · usually replies in seconds", "Assistant virtuel · répond en quelques secondes"),
  "tools.rcp.chat.defaultGreeting": e("Hello! Welcome to {name}. How can I help you today?", "Bonjour ! Bienvenue chez {name}. Comment puis-je vous aider ?"),
  "tools.rcp.chat.placeholder": e("Type your question...", "Écrivez votre question..."),
  "tools.rcp.chat.send": e("Send", "Envoyer"),
  "tools.rcp.chat.typing": e("Writing a reply...", "Rédaction de la réponse..."),
  "tools.rcp.chat.aiNote": e("Automated assistant. Answers come from this business's website.", "Assistant automatisé. Les réponses viennent du site de cette entreprise."),
  "tools.rcp.chat.remaining": e("{n} demo messages left for this assistant", "{n} messages d'essai restants pour cet assistant"),
  "tools.rcp.chat.book": e("Book online", "Réserver en ligne"),
  "tools.rcp.chat.by": e("by TIBLOGICS", "par TIBLOGICS"),
  "tools.rcp.chat.capped": e("Please contact the business directly.", "Veuillez contacter l'entreprise directement."),
  "tools.rcp.chat.unavailable": e(
    "This chat isn't available right now. Please contact the business directly.",
    "Cette discussion n'est pas disponible pour le moment. Veuillez contacter l'entreprise directement.",
  ),

  // ── Lead form ──────────────────────────────────────────────────────────
  "tools.rcp.lead.open": e("Leave my details", "Laisser mes coordonnées"),
  "tools.rcp.lead.title": e("Leave your details and the team will get back to you", "Laissez vos coordonnées, l'équipe vous recontactera"),
  "tools.rcp.lead.close": e("Close", "Fermer"),
  "tools.rcp.lead.name": e("Your name (optional)", "Votre nom (facultatif)"),
  "tools.rcp.lead.contact": e("Email or phone", "E-mail ou téléphone"),
  "tools.rcp.lead.contactPh": e("you@example.com or +1 555 123 4567", "vous@exemple.com ou +33 6 12 34 56 78"),
  "tools.rcp.lead.message": e("What can they help you with?", "En quoi peut-on vous aider ?"),
  "tools.rcp.lead.privacy": e(
    "Your details and this conversation are sent to {name} so they can reply to you.",
    "Vos coordonnées et cette conversation sont transmises à {name} pour qu'ils puissent vous répondre.",
  ),
  "tools.rcp.lead.send": e("Send my details", "Envoyer mes coordonnées"),
  "tools.rcp.lead.thanks": e("Thank you! Your details have been passed to {name}. They'll be in touch soon.", "Merci ! Vos coordonnées ont été transmises à {name}. On vous recontactera bientôt."),

  // ── Errors ─────────────────────────────────────────────────────────────
  "tools.rcp.err.url": e("Enter a website address, such as yourbusiness.com.", "Indiquez l'adresse d'un site, par exemple votreentreprise.com."),
  "tools.rcp.err.private": e("That address is on a private network, so we can't read it.", "Cette adresse est sur un réseau privé : nous ne pouvons pas la lire."),
  "tools.rcp.err.email": e("Check the email address.", "Vérifiez l'adresse e-mail."),
  "tools.rcp.err.invalid": e("Something in the request wasn't right. Please try again.", "Un élément de la demande n'était pas valide. Veuillez réessayer."),
  "tools.rcp.err.network": e("We couldn't reach the server. Check your connection and try again.", "Impossible de joindre le serveur. Vérifiez votre connexion et réessayez."),
  "tools.rcp.err.buildLimit": e("You've built {n} assistants today. Please come back tomorrow.", "Vous avez créé {n} assistants aujourd'hui. Revenez demain."),
  "tools.rcp.err.busy": e("We're building a lot of assistants today. Please try again tomorrow.", "Nous créons beaucoup d'assistants aujourd'hui. Réessayez demain."),
  "tools.rcp.err.notFound": e("This assistant doesn't exist or the link is no longer valid.", "Cet assistant n'existe pas ou le lien n'est plus valide."),
  "tools.rcp.err.notReady": e("This assistant isn't ready yet.", "Cet assistant n'est pas encore prêt."),
  "tools.rcp.err.tooLong": e("Please keep messages under {n} characters.", "Les messages doivent faire moins de {n} caractères."),
  "tools.rcp.err.slowDown": e("That's a lot of messages in a short time. Please wait a little and try again.", "Beaucoup de messages en peu de temps. Patientez un peu et réessayez."),
  "tools.rcp.err.demoIp": e(
    "You've reached today's limit of demo messages. Come back tomorrow, or go live to put it on your site.",
    "Vous avez atteint la limite de messages d'essai du jour. Revenez demain, ou passez en ligne pour l'installer sur votre site.",
  ),
  "tools.rcp.err.demoBot": e(
    "This demo has used its {n} trial messages. Go live from your private page to keep chatting on your site.",
    "Cet essai a utilisé ses {n} messages. Passez en ligne depuis votre page privée pour continuer sur votre site.",
  ),
  "tools.rcp.err.budget": e(
    "The assistant is taking a short break. Please try again later, or contact the business directly.",
    "L'assistant fait une courte pause. Réessayez plus tard ou contactez l'entreprise directement.",
  ),
  "tools.rcp.err.chatFailed": e("Sorry, that reply didn't come through. Please try again.", "Désolé, la réponse n'est pas arrivée. Veuillez réessayer."),
  "tools.rcp.err.contact": e("Enter a valid email address or phone number.", "Indiquez une adresse e-mail ou un numéro de téléphone valide."),
  "tools.rcp.err.leadLimit": e("Too many messages sent. Please try again later.", "Trop d'envois. Veuillez réessayer plus tard."),
  "tools.rcp.err.settings": e("Check your changes: something is empty or too long.", "Vérifiez vos modifications : un champ est vide ou trop long."),
  "tools.rcp.err.building": e("A build is already running. It takes about two minutes.", "Une création est déjà en cours. Elle prend deux minutes environ."),
  "tools.rcp.err.rebuildCooldown": e("You can rebuild from your website once a day.", "Vous pouvez relancer la lecture de votre site une fois par jour."),
  "tools.rcp.err.alreadyLive": e("This assistant is already live.", "Cet assistant est déjà en ligne."),
  "tools.rcp.err.paymentsOff": e("Payments are not available right now. Please try again later.", "Les paiements ne sont pas disponibles pour le moment. Réessayez plus tard."),
  "tools.rcp.err.checkoutFailed": e("We couldn't open the payment page. Please try again.", "Impossible d'ouvrir la page de paiement. Veuillez réessayer."),
  "tools.rcp.err.billingUnavailable": e("There is no subscription to manage yet.", "Il n'y a pas encore d'abonnement à gérer."),
  "tools.rcp.err.billingFailed": e("We couldn't open the billing page. Please try again.", "Impossible d'ouvrir la page de facturation. Veuillez réessayer."),

  // ── Manage page ────────────────────────────────────────────────────────
  "tools.rcp.manage.tag": e("Your AI Receptionist", "Votre Réceptionniste IA"),
  "tools.rcp.manage.private": e(
    "This page is private: anyone with its link can manage your assistant. Don't share it.",
    "Cette page est privée : toute personne ayant son lien peut gérer votre assistant. Ne la partagez pas.",
  ),
  "tools.rcp.status.building": e("Building", "Création en cours"),
  "tools.rcp.status.failed": e("Build failed", "Échec de la création"),
  "tools.rcp.plan.demo": e("Demo", "Essai"),
  "tools.rcp.plan.live": e("Live on your site", "En ligne sur votre site"),
  "tools.rcp.manage.try": e("Try your assistant", "Essayez votre assistant"),
  "tools.rcp.manage.noKnowledge": e("Your assistant will appear here when the build finishes.", "Votre assistant apparaîtra ici à la fin de la création."),
  "tools.rcp.manage.demoNote": e("The demo allows {n} messages in all. Going live lifts this limit.", "L'essai permet {n} messages au total. La mise en ligne lève cette limite."),
  "tools.rcp.manage.plan": e("Plan", "Formule"),
  "tools.rcp.manage.planLabel": e("Current plan", "Formule actuelle"),
  "tools.rcp.manage.messages": e("Messages this month", "Messages ce mois-ci"),
  "tools.rcp.manage.subscription": e("Subscription", "Abonnement"),
  "tools.rcp.manage.renews": e("current period ends {date}", "période en cours jusqu'au {date}"),
  "tools.rcp.manage.goLiveBody": e(
    "Go live to put this assistant on your website: {price} a month for up to {n} visitor messages, cancel any time.",
    "Passez en ligne pour installer cet assistant sur votre site : {price} par mois pour jusqu'à {n} messages de visiteurs, résiliable à tout moment.",
  ),
  "tools.rcp.manage.paused": e(
    "Your assistant has stopped answering on your site because of the subscription's status. Open the billing page to fix it.",
    "Votre assistant ne répond plus sur votre site en raison de l'état de l'abonnement. Ouvrez la page de facturation pour régler cela.",
  ),
  "tools.rcp.manage.goLive": e("Go live", "Passer en ligne"),
  "tools.rcp.manage.billing": e("Manage billing", "Gérer la facturation"),
  "tools.rcp.manage.paidPending": e(
    "Payment received. Your assistant goes live within a minute: refresh this page to see your embed code.",
    "Paiement reçu. Votre assistant passe en ligne d'ici une minute : actualisez cette page pour voir votre code d'intégration.",
  ),
  "tools.rcp.manage.checkoutCanceled": e("Payment canceled. Nothing was charged.", "Paiement annulé. Rien n'a été prélevé."),
  "tools.rcp.manage.embedTitle": e("Or add it to your website: one line", "Ou ajoutez-le à votre site : une ligne"),
  "tools.rcp.install.linkTitle": e("Easiest: share your chat link", "Le plus simple : partagez votre lien de discussion"),
  "tools.rcp.install.linkBody": e(
    "Nothing to install. Put this link on your Google Business profile, Instagram or Facebook bio, WhatsApp Business, email signature, or behind a \"Chat with us\" button on your site.",
    "Rien à installer. Mettez ce lien sur votre fiche Google Business, votre bio Instagram ou Facebook, WhatsApp Business, votre signature d'e-mail, ou derrière un bouton « Discuter avec nous » sur votre site.",
  ),
  "tools.rcp.install.copyLink": e("Copy the link", "Copier le lien"),
  "tools.rcp.install.whereTitle": e("Where to paste it on your site builder", "Où le coller dans votre outil de création de site"),
  "tools.rcp.install.p.wordpress.name": e("WordPress", "WordPress"),
  "tools.rcp.install.p.wordpress.how": e("Install the free \"WPCode\" plugin, open Code Snippets → Header & Footer, and paste it in the Footer box.", "Installez l'extension gratuite « WPCode », ouvrez Code Snippets → Header & Footer, et collez-la dans la zone Footer."),
  "tools.rcp.install.p.wix.name": e("Wix", "Wix"),
  "tools.rcp.install.p.wix.how": e("Settings → Custom code → Add custom code. Paste it, choose \"All pages\" and \"Body - end\".", "Paramètres → Code personnalisé → Ajouter du code. Collez-la, choisissez « Toutes les pages » et « Body - fin »."),
  "tools.rcp.install.p.squarespace.name": e("Squarespace", "Squarespace"),
  "tools.rcp.install.p.squarespace.how": e("Settings → Developer tools → Code injection, and paste it in the Footer box.", "Paramètres → Outils de développement → Injection de code, et collez-la dans la zone Footer."),
  "tools.rcp.install.p.shopify.name": e("Shopify", "Shopify"),
  "tools.rcp.install.p.shopify.how": e("Online Store → Themes → … → Edit code → theme.liquid, and paste it just before </body>.", "Boutique en ligne → Thèmes → … → Modifier le code → theme.liquid, et collez-la juste avant </body>."),
  "tools.rcp.install.p.webflow.name": e("Webflow", "Webflow"),
  "tools.rcp.install.p.webflow.how": e("Site settings → Custom code → Footer code, then publish.", "Paramètres du site → Code personnalisé → Footer code, puis publiez."),
  "tools.rcp.install.p.other.name": e("Anything else", "Autre"),
  "tools.rcp.install.p.other.how": e("Send the line to whoever looks after your site: it goes just before </body> on every page.", "Envoyez la ligne à la personne qui gère votre site : elle se place juste avant </body> sur chaque page."),
  "tools.rcp.install.oneClickTitle": e("Let us put it on your website", "Nous l'installons sur votre site"),
  "tools.rcp.install.oneClickBody": e("One click and our team adds the chat button to your site, usually within one business day, at no extra cost. We'll email you when it's live.", "Un clic et notre équipe ajoute le bouton de discussion à votre site, en général sous un jour ouvré, sans frais supplémentaires. Nous vous écrivons quand c'est en ligne."),
  "tools.rcp.install.oneClickButton": e("Install it for me", "Installez-le pour moi"),
  "tools.rcp.install.oneClickDone": e("Done. Our team has your request and will email you when it's live.", "C'est fait. Notre équipe a votre demande et vous écrira quand ce sera en ligne."),
  "tools.rcp.install.notLive": e("Go live first, then we can install it.", "Passez d'abord en ligne, puis nous pourrons l'installer."),
  "tools.rcp.install.seen": e("Live on {site}", "En ligne sur {site}"),
  "tools.rcp.install.helpBody": e("Prefer we do it for you?", "Vous préférez que nous le fassions ?"),
  "tools.rcp.install.helpLink": e("Ask our team to install it", "Demandez à notre équipe de l'installer"),
  "tools.rcp.manage.embedBody": e(
    "Paste this line before the closing body tag of your site, or in your site builder's custom code box.",
    "Collez cette ligne avant la balise body de fermeture de votre site, ou dans la zone de code personnalisé de votre outil de création de site.",
  ),
  "tools.rcp.manage.copyCode": e("Copy code", "Copier le code"),
  "tools.rcp.manage.edit": e("Your changes", "Vos modifications"),
  "tools.rcp.manage.editBody": e("These come before what was read from your website.", "Elles priment sur ce qui a été lu sur votre site."),
  "tools.rcp.manage.greeting": e("Greeting", "Message d'accueil"),
  "tools.rcp.manage.hours": e("Opening hours (replaces the ones from your site)", "Horaires d'ouverture (remplacent ceux de votre site)"),
  "tools.rcp.manage.hoursPh": e("Mon-Fri 9am-6pm; Sat 10am-2pm", "Lun-ven 9 h-18 h ; sam 10 h-14 h"),
  "tools.rcp.manage.leadEmail": e("Send visitors' details to", "Envoyer les coordonnées des visiteurs à"),
  "tools.rcp.manage.leadEmailHint": e("Leave empty to use the email you built with.", "Laissez vide pour utiliser l'adresse indiquée à la création."),
  "tools.rcp.manage.faqs": e("Your own questions and answers", "Vos propres questions-réponses"),
  "tools.rcp.manage.faqQ": e("Question", "Question"),
  "tools.rcp.manage.faqA": e("Answer", "Réponse"),
  "tools.rcp.manage.faqAdd": e("Add a question", "Ajouter une question"),
  "tools.rcp.manage.faqRemove": e("Remove this question", "Supprimer cette question"),
  "tools.rcp.manage.save": e("Save changes", "Enregistrer"),
  "tools.rcp.manage.saved": e("Saved. Your assistant uses the changes from its next message.", "Enregistré. Votre assistant en tient compte dès son prochain message."),
  "tools.rcp.manage.knows": e("What it knows", "Ce qu'il sait"),
  "tools.rcp.manage.rebuild": e("Rebuild from my website", "Relire mon site"),
  "tools.rcp.manage.rebuildNext": e("Available again {when}", "De nouveau possible le {when}"),
  "tools.rcp.manage.leads": e("Visitors who left their details ({n})", "Visiteurs ayant laissé leurs coordonnées ({n})"),
  "tools.rcp.manage.noLeads": e("No one has left their details yet.", "Personne n'a encore laissé ses coordonnées."),
  "tools.rcp.manage.noName": e("No name given", "Nom non indiqué"),
  "tools.rcp.manage.transcript": e("Conversation", "Conversation"),
  "tools.rcp.k.hours": e("Hours", "Horaires"),
  "tools.rcp.k.locations": e("Locations", "Adresses"),
  "tools.rcp.k.contact": e("Contact", "Contact"),
  "tools.rcp.k.services": e("Services", "Services"),
  "tools.rcp.k.policies": e("Policies", "Conditions"),
  "tools.rcp.k.faqs": e("Questions and answers", "Questions-réponses"),
  "tools.rcp.k.none": e("Not found on your site", "Introuvable sur votre site"),
  "tools.rcp.k.pages": e("Read from {n} pages of your site.", "Lu sur {n} pages de votre site."),
  "tools.rcp.sub.active": e("Active", "Actif"),
  "tools.rcp.sub.trialing": e("Trial", "Période d'essai"),
  "tools.rcp.sub.past_due": e("Payment due", "Paiement en attente"),
  "tools.rcp.sub.canceled": e("Canceled", "Résilié"),
  "tools.rcp.sub.unpaid": e("Unpaid", "Impayé"),
  "tools.rcp.sub.incomplete": e("Awaiting payment", "En attente de paiement"),
  "tools.rcp.sub.other": e("Paused", "Suspendu"),
  "tools.rcp.stripe.desc": e("Website chat assistant for {domain}, up to {n} messages a month", "Assistant de discussion pour {domain}, jusqu'à {n} messages par mois"),

  // ── Emails ─────────────────────────────────────────────────────────────
  "tools.rcp.email.footer": e(
    "Your private link is the key to your assistant: keep it safe and don't forward this email.",
    "Votre lien privé est la clé de votre assistant : gardez-le en lieu sûr et ne transférez pas cet e-mail.",
  ),
  "tools.rcp.email.ready.subject": e("Your AI Receptionist is ready", "Votre Réceptionniste IA est prêt"),
  "tools.rcp.email.ready.title": e("Your receptionist is ready", "Votre réceptionniste est prêt"),
  "tools.rcp.email.ready.body": e(
    "We've read {domain} and built a chat assistant for {name}. Open your private page to try it, change what it says, and put it on your website.",
    "Nous avons lu {domain} et créé un assistant de discussion pour {name}. Ouvrez votre page privée pour l'essayer, modifier ce qu'il dit et l'installer sur votre site.",
  ),
  "tools.rcp.email.ready.button": e("Open my assistant", "Ouvrir mon assistant"),
  "tools.rcp.email.ready.keep": e(
    "This link is the only way to manage your assistant, and we can't resend it. Keep this email.",
    "Ce lien est le seul moyen de gérer votre assistant, et nous ne pouvons pas le renvoyer. Conservez cet e-mail.",
  ),
  "tools.rcp.email.lead.subject": e("New contact from your website chat ({domain})", "Nouveau contact via la discussion de votre site ({domain})"),
  "tools.rcp.email.lead.title": e("A visitor left their details for {name}", "Un visiteur a laissé ses coordonnées pour {name}"),
  "tools.rcp.email.lead.intro": e("A visitor asked your website assistant to pass on their details:", "Un visiteur a demandé à l'assistant de votre site de vous transmettre ses coordonnées :"),
  "tools.rcp.email.lead.name": e("Name", "Nom"),
  "tools.rcp.email.lead.contact": e("Contact", "Contact"),
  "tools.rcp.email.lead.message": e("Message", "Message"),
  "tools.rcp.email.lead.transcript": e("The conversation", "La conversation"),
  "tools.rcp.email.lead.visitor": e("Visitor", "Visiteur"),
  "tools.rcp.email.lead.assistant": e("Assistant", "Assistant"),
  "tools.rcp.email.lead.footer": e(
    "Sent by your TIBLOGICS AI Receptionist. The visitor typed these details themselves; check them before replying.",
    "Envoyé par votre Réceptionniste IA TIBLOGICS. Le visiteur a saisi ces coordonnées lui-même : vérifiez-les avant de répondre.",
  ),
  "tools.rcp.email.live.subject": e("{name}'s AI Receptionist is live: your embed code", "Le Réceptionniste IA de {name} est en ligne : votre code d'intégration"),
  "tools.rcp.email.live.title": e("You're live", "Vous êtes en ligne"),
  "tools.rcp.email.live.body": e(
    "Thank you for subscribing. To show {name}'s assistant on your website, paste this line into your site:",
    "Merci de votre abonnement. Pour afficher l'assistant de {name} sur votre site, collez cette ligne dans votre site :",
  ),
  "tools.rcp.email.live.linkIntro": e("Easiest, nothing to install: share this chat link on your Google profile, social bios, WhatsApp or a \"Chat with us\" button.", "Le plus simple, rien à installer : partagez ce lien de discussion sur votre fiche Google, vos réseaux, WhatsApp ou un bouton « Discuter avec nous »."),
  "tools.rcp.email.live.codeIntro": e("Or add the chat button to every page of your website with this one line:", "Ou ajoutez le bouton de discussion à chaque page de votre site avec cette ligne :"),
  "tools.rcp.email.live.help": e("Prefer we install it for you? Just reply to this email.", "Vous préférez que nous l'installions ? Répondez simplement à cet e-mail."),
  "tools.rcp.email.live.where": e(
    "Put it just before the closing body tag, or in your site builder's custom code box. A chat button appears in the corner of every page.",
    "Placez-la juste avant la balise body de fermeture, ou dans la zone de code personnalisé de votre outil de création de site. Un bouton de discussion apparaît dans le coin de chaque page.",
  ),
  "tools.rcp.email.live.manage": e(
    "Your private page (the link we sent when your assistant was built) shows this code too, with your usage, visitors' details and billing.",
    "Votre page privée (le lien envoyé à la création de votre assistant) affiche aussi ce code, avec votre utilisation, les coordonnées des visiteurs et la facturation.",
  ),
});
