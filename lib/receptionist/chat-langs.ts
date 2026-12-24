import { dictionary } from "@/lib/i18n/messages";

// Languages of the receptionist's chat window on a business's website. The
// assistant itself answers in whatever language the visitor writes; these
// are the languages of the window around it (buttons, the contact form,
// messages) and the language it falls back on when a message is unclear.
// English and French come from the site's own dictionaries; Spanish, German
// and Chinese (Simplified) are here. The owner's pages and emails stay in
// English or French.

export const CHAT_LANGS = ["en", "fr", "es", "de", "zh"] as const;
export type ChatLang = (typeof CHAT_LANGS)[number];

export const CHAT_LANG_NAMES: Record<ChatLang, string> = {
  en: "English",
  fr: "French",
  es: "Spanish",
  de: "German",
  zh: "Chinese (Simplified)",
};

/** "es-MX", "de", "zh-Hant-TW", "pt"… → one of the chat languages (English when unknown). */
export function chatLangOf(raw: unknown, fallback: ChatLang = "en"): ChatLang {
  const v = typeof raw === "string" ? raw.trim().toLowerCase().slice(0, 2) : "";
  return (CHAT_LANGS as readonly string[]).includes(v) ? (v as ChatLang) : fallback;
}

type Dict = Record<string, string>;

const ES: Dict = {
  "tools.rcp.chat.subtitleNamed": "Asistente virtual de {name}",
  "tools.rcp.chat.namedGreeting": "Hola, soy {assistant}, asistente virtual de {name}. ¿En qué puedo ayudarle?",
  "tools.rcp.chat.restart": "Empezar de nuevo",
  "tools.rcp.chat.close": "Cerrar el chat",
  "tools.rcp.chat.retry": "Reintentar",
  "tools.rcp.chat.ask.services": "¿Qué ofrecen?",
  "tools.rcp.chat.ask.prices": "¿Cuánto cuesta?",
  "tools.rcp.chat.ask.hours": "¿Cuál es su horario?",
  "tools.rcp.chat.ask.book": "¿Cómo reservo?",
  "tools.rcp.chat.ask.where": "¿Dónde están?",
  "tools.rcp.chat.ask.contact": "¿Pueden contactarme?",
  "tools.rcp.chat.subtitle": "Asistente virtual · suele responder en segundos",
  "tools.rcp.chat.defaultGreeting": "¡Hola! Bienvenido a {name}. ¿En qué puedo ayudarle hoy?",
  "tools.rcp.chat.placeholder": "Escriba su pregunta...",
  "tools.rcp.chat.send": "Enviar",
  "tools.rcp.chat.typing": "Escribiendo una respuesta...",
  "tools.rcp.chat.aiNote": "Asistente automático. Las respuestas provienen del sitio web de este negocio.",
  "tools.rcp.chat.remaining": "Quedan {n} mensajes de prueba para este asistente",
  "tools.rcp.chat.book": "Reservar en línea",
  "tools.rcp.chat.by": "por TIBLOGICS",
  "tools.rcp.chat.capped": "Por favor, contacte directamente con el negocio.",
  "tools.rcp.chat.unavailable": "Este chat no está disponible en este momento. Por favor, contacte directamente con el negocio.",
  "tools.rcp.lead.open": "Dejar mis datos",
  "tools.rcp.lead.title": "Deje sus datos y el equipo se pondrá en contacto con usted",
  "tools.rcp.lead.close": "Cerrar",
  "tools.rcp.lead.name": "Su nombre (opcional)",
  "tools.rcp.lead.contact": "Correo electrónico o teléfono",
  "tools.rcp.lead.contactPh": "usted@ejemplo.com o +34 600 123 456",
  "tools.rcp.lead.message": "¿En qué pueden ayudarle?",
  "tools.rcp.lead.send": "Enviar mis datos",
  "tools.rcp.lead.thanks": "¡Gracias! Sus datos se han enviado a {name}. Se pondrán en contacto con usted pronto.",
  "tools.rcp.lead.privacy": "Sus datos y esta conversación se envían a {name} para que puedan responderle.",
  "tools.rcp.err.invalid": "Algo en la solicitud no era correcto. Inténtelo de nuevo.",
  "tools.rcp.err.network": "No pudimos conectar con el servidor. Compruebe su conexión e inténtelo de nuevo.",
  "tools.rcp.err.notFound": "Este asistente no existe o el enlace ya no es válido.",
  "tools.rcp.err.notReady": "Este asistente aún no está listo.",
  "tools.rcp.err.tooLong": "Por favor, escriba mensajes de menos de {n} caracteres.",
  "tools.rcp.err.slowDown": "Son muchos mensajes en poco tiempo. Espere un momento e inténtelo de nuevo.",
  "tools.rcp.err.chatFailed": "Lo sentimos, esa respuesta no llegó. Inténtelo de nuevo.",
  "tools.rcp.err.contact": "Introduzca un correo electrónico o un número de teléfono válido.",
  "tools.rcp.err.leadLimit": "Se han enviado demasiados mensajes. Inténtelo más tarde.",
  "tools.rcp.err.budget": "El asistente está tomando un breve descanso. Inténtelo más tarde o contacte directamente con el negocio.",
};

const DE: Dict = {
  "tools.rcp.chat.subtitleNamed": "Virtueller Assistent von {name}",
  "tools.rcp.chat.namedGreeting": "Hallo, ich bin {assistant}, der virtuelle Assistent von {name}. Wie kann ich Ihnen helfen?",
  "tools.rcp.chat.restart": "Neu beginnen",
  "tools.rcp.chat.close": "Chat schließen",
  "tools.rcp.chat.retry": "Erneut versuchen",
  "tools.rcp.chat.ask.services": "Was bieten Sie an?",
  "tools.rcp.chat.ask.prices": "Was kostet das?",
  "tools.rcp.chat.ask.hours": "Wann haben Sie geöffnet?",
  "tools.rcp.chat.ask.book": "Wie kann ich buchen?",
  "tools.rcp.chat.ask.where": "Wo finde ich Sie?",
  "tools.rcp.chat.ask.contact": "Kann mich jemand kontaktieren?",
  "tools.rcp.chat.subtitle": "Virtueller Assistent · antwortet meist in Sekunden",
  "tools.rcp.chat.defaultGreeting": "Hallo! Willkommen bei {name}. Wie kann ich Ihnen heute helfen?",
  "tools.rcp.chat.placeholder": "Ihre Frage eingeben...",
  "tools.rcp.chat.send": "Senden",
  "tools.rcp.chat.typing": "Antwort wird geschrieben...",
  "tools.rcp.chat.aiNote": "Automatischer Assistent. Die Antworten stammen von der Website dieses Unternehmens.",
  "tools.rcp.chat.remaining": "Noch {n} Testnachrichten für diesen Assistenten",
  "tools.rcp.chat.book": "Online buchen",
  "tools.rcp.chat.by": "von TIBLOGICS",
  "tools.rcp.chat.capped": "Bitte wenden Sie sich direkt an das Unternehmen.",
  "tools.rcp.chat.unavailable": "Dieser Chat ist gerade nicht verfügbar. Bitte wenden Sie sich direkt an das Unternehmen.",
  "tools.rcp.lead.open": "Meine Kontaktdaten hinterlassen",
  "tools.rcp.lead.title": "Hinterlassen Sie Ihre Kontaktdaten, das Team meldet sich bei Ihnen",
  "tools.rcp.lead.close": "Schließen",
  "tools.rcp.lead.name": "Ihr Name (optional)",
  "tools.rcp.lead.contact": "E-Mail oder Telefon",
  "tools.rcp.lead.contactPh": "sie@beispiel.de oder +49 151 1234567",
  "tools.rcp.lead.message": "Wobei kann man Ihnen helfen?",
  "tools.rcp.lead.send": "Kontaktdaten senden",
  "tools.rcp.lead.thanks": "Vielen Dank! Ihre Kontaktdaten wurden an {name} weitergeleitet. Man meldet sich bald bei Ihnen.",
  "tools.rcp.lead.privacy": "Ihre Kontaktdaten und dieses Gespräch werden an {name} gesendet, damit man Ihnen antworten kann.",
  "tools.rcp.err.invalid": "Bei der Anfrage stimmte etwas nicht. Bitte versuchen Sie es erneut.",
  "tools.rcp.err.network": "Der Server war nicht erreichbar. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.",
  "tools.rcp.err.notFound": "Diesen Assistenten gibt es nicht oder der Link ist nicht mehr gültig.",
  "tools.rcp.err.notReady": "Dieser Assistent ist noch nicht bereit.",
  "tools.rcp.err.tooLong": "Bitte halten Sie Nachrichten unter {n} Zeichen.",
  "tools.rcp.err.slowDown": "Das sind viele Nachrichten in kurzer Zeit. Bitte warten Sie kurz und versuchen Sie es erneut.",
  "tools.rcp.err.chatFailed": "Entschuldigung, diese Antwort ist nicht angekommen. Bitte versuchen Sie es erneut.",
  "tools.rcp.err.contact": "Geben Sie eine gültige E-Mail-Adresse oder Telefonnummer ein.",
  "tools.rcp.err.leadLimit": "Zu viele Nachrichten gesendet. Bitte versuchen Sie es später erneut.",
  "tools.rcp.err.budget": "Der Assistent macht eine kurze Pause. Bitte versuchen Sie es später erneut oder wenden Sie sich direkt an das Unternehmen.",
};

const ZH: Dict = {
  "tools.rcp.chat.subtitleNamed": "{name} 的虚拟助手",
  "tools.rcp.chat.namedGreeting": "您好，我是{name}的虚拟助手{assistant}。请问有什么可以帮您？",
  "tools.rcp.chat.restart": "重新开始",
  "tools.rcp.chat.close": "关闭聊天",
  "tools.rcp.chat.retry": "重试",
  "tools.rcp.chat.ask.services": "你们提供哪些服务？",
  "tools.rcp.chat.ask.prices": "价格是多少？",
  "tools.rcp.chat.ask.hours": "营业时间是什么时候？",
  "tools.rcp.chat.ask.book": "如何预约？",
  "tools.rcp.chat.ask.where": "你们在哪里？",
  "tools.rcp.chat.ask.contact": "可以联系我吗？",
  "tools.rcp.chat.subtitle": "虚拟助手 · 通常几秒内回复",
  "tools.rcp.chat.defaultGreeting": "您好！欢迎来到{name}。今天有什么可以帮您？",
  "tools.rcp.chat.placeholder": "请输入您的问题……",
  "tools.rcp.chat.send": "发送",
  "tools.rcp.chat.typing": "正在回复……",
  "tools.rcp.chat.aiNote": "自动助手。回答来自本商家的网站。",
  "tools.rcp.chat.remaining": "此助手还剩 {n} 条试用消息",
  "tools.rcp.chat.book": "在线预约",
  "tools.rcp.chat.by": "由 TIBLOGICS 提供",
  "tools.rcp.chat.capped": "请直接联系商家。",
  "tools.rcp.chat.unavailable": "此聊天暂时不可用。请直接联系商家。",
  "tools.rcp.lead.open": "留下我的联系方式",
  "tools.rcp.lead.title": "留下您的联系方式，团队会尽快与您联系",
  "tools.rcp.lead.close": "关闭",
  "tools.rcp.lead.name": "您的姓名（选填）",
  "tools.rcp.lead.contact": "邮箱或电话",
  "tools.rcp.lead.contactPh": "you@example.com 或 +86 138 0000 0000",
  "tools.rcp.lead.message": "需要什么帮助？",
  "tools.rcp.lead.send": "发送我的联系方式",
  "tools.rcp.lead.thanks": "谢谢！您的联系方式已发送给{name}，他们会尽快与您联系。",
  "tools.rcp.lead.privacy": "您的联系方式和本次对话将发送给{name}，以便他们回复您。",
  "tools.rcp.err.invalid": "请求有误，请重试。",
  "tools.rcp.err.network": "无法连接服务器。请检查网络后重试。",
  "tools.rcp.err.notFound": "该助手不存在或链接已失效。",
  "tools.rcp.err.notReady": "该助手尚未准备好。",
  "tools.rcp.err.tooLong": "每条消息请勿超过 {n} 个字符。",
  "tools.rcp.err.slowDown": "短时间内消息过多，请稍候再试。",
  "tools.rcp.err.chatFailed": "抱歉，回复未能送达，请重试。",
  "tools.rcp.err.contact": "请输入有效的邮箱或电话号码。",
  "tools.rcp.err.leadLimit": "发送的消息过多，请稍后再试。",
  "tools.rcp.err.budget": "助手正在短暂休息。请稍后再试，或直接联系商家。",
};

const EXTRA: Partial<Record<ChatLang, Dict>> = { es: ES, de: DE, zh: ZH };

/** Is this one of the keys the chat window shows? */
export const isChatKey = (k: string) => k.startsWith("tools.rcp.chat.") || k.startsWith("tools.rcp.lead.") || k.startsWith("tools.rcp.err.");

/** The chat window's text in one language (English underneath anything missing). */
export function chatMessages(lang: ChatLang): Dict {
  const base = lang === "fr" ? dictionary("fr") : dictionary("en");
  const out: Dict = {};
  for (const [k, v] of Object.entries(base)) if (isChatKey(k)) out[k] = v;
  return { ...out, ...(EXTRA[lang] ?? {}) };
}

/** A translator for API replies to visitors. */
export function chatT(lang: ChatLang): (key: string, vars?: Record<string, string | number>) => string {
  const d = chatMessages(lang);
  return (key, vars) => (d[key] ?? key).replace(/\{(\w+)\}/g, (m, n: string) => (vars && n in vars ? String(vars[n]) : m));
}
