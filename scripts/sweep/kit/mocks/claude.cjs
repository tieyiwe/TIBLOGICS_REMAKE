// Test-only Anthropic stand-in: translations come back prefixed [FR]/[SW]; anything else "ok" (or MOCK_TEXT).
// The three December tools get realistic answers: the AI Answer Tracker
// (web search answer with citations, analysis JSON, action plan), the
// Instant AI Receptionist (knowledge JSON, chat) and the AI Policy Kit (kit JSON).
const http = require("http"); const fs = require("fs");

const SECTIONS = ["purpose","definitions","tools","data","uses","review","public","disclosure","law","security","incidents","training","roles","cycle","signoff"];
function kit(fr) {
  const p = fr ? "[FR] " : "";
  return JSON.stringify({
    document: {
      title: p + "AI usage policy", intro: p + "This policy explains how our team uses AI tools safely.",
      sections: SECTIONS.map((id) => ({ id, heading: p + "Section " + id, paragraphs: [p + "Paragraph about " + id + "."], bullets: [p + "Rule one for " + id, p + "Rule two for " + id] })),
      dataTable: { never: [p + "Patient records"], care: [p + "Internal plans"], fine: [p + "Public website text"] },
      laws: [{ name: "GDPR", note: p + "Applies to personal data of people in Europe." }],
      disclaimer: p + "This is not legal advice.", signOff: { statement: p + "I have read and will follow this policy." },
    },
    quiz: Array.from({ length: 10 }, (_, i) => ({ question: p + "Quiz question " + (i + 1) + "?", options: ["A", "B", "C"], correct: i % 3, explanation: p + "Because of rule " + (i + 1) + "." })),
    guide: { title: p + "AI at work: the one-page guide", intro: p + "Keep this by your desk.", do: [p + "Do 1", p + "Do 2", p + "Do 3", p + "Do 4"], dont: [p + "Don't 1", p + "Don't 2", p + "Don't 3", p + "Don't 4"], contact: p + "Questions: the office manager." },
  });
}
const ANSWER = "Here are three well-reviewed family dentists in Testville:\n1. Bright Smile Dental: open Saturdays, gentle with children.\n2. Acme Family Dentistry (acmedental.example): friendly team, evening hours.\n3. Riverside Dental Care: accepts most insurance.";

function respond(j) {
  const sys = JSON.stringify(j.system || "");
  const user = j.messages?.[j.messages.length - 1]?.content;
  const u = typeof user === "string" ? user : (user || []).map((x) => x.text || "").join("");
  if (/talking with a member of the public/.test(sys)) {
    return [
      { type: "server_tool_use", id: "srvtoolu_1", name: "web_search", input: { query: "family dentist Testville" } },
      { type: "web_search_tool_result", tool_use_id: "srvtoolu_1", content: [{ type: "web_search_result", url: "https://www.yelp.com/search?find_desc=dentist&find_loc=Testville", title: "Best dentists in Testville - Yelp", encrypted_content: "x", page_age: null }] },
      { type: "text", text: ANSWER, citations: [{ type: "web_search_result_location", url: "https://www.yelp.com/biz/bright-smile", title: "Bright Smile Dental - Yelp", cited_text: "open Saturdays", encrypted_index: "x" }, { type: "web_search_result_location", url: "https://maps.google.com/?cid=1", title: "Acme Family Dentistry - Google Maps", cited_text: "evening hours", encrypted_index: "y" }] },
    ];
  }
  if (/which businesses it recommends/.test(sys)) {
    const biz = (u.match(/Business being checked: (.*)/) || [])[1] || "";
    const names = ["Bright Smile Dental", "Acme Family Dentistry", "Riverside Dental Care"];
    const pos = names.findIndex((n) => n.toLowerCase() === biz.trim().toLowerCase());
    return [{ type: "text", text: JSON.stringify({ mentioned: pos >= 0, position: pos >= 0 ? pos + 1 : null, named: names.map((name) => ({ name, url: name.startsWith("Acme") ? "acmedental.example" : null })), tone: pos >= 0 ? "positive" : null, sourceDomains: ["yelp.com", "maps.google.com"] }) }];
  }
  if (/prioritised action plan/.test(sys)) return [{ type: "text", text: "1. Ask happy patients for Google reviews.\n2. Get listed on Yelp with your Saturday hours.\n3. Add your opening hours to your website." }];
  if (/knowledge base of a website chat receptionist/.test(sys)) {
    if (/BADJSON/.test(u) && !globalThis.__bad) { globalThis.__bad = 1; return [{ type: "text", text: '{"businessName":"Cut o' }]; }
    return [{ type: "text", text: JSON.stringify({ businessName: "Café Lumière", summary: "A neighbourhood café in Testville serving breakfast, lunch and office catering since 2019.", services: [{ name: "Breakfast", description: "Eggs, pastries and coffee, served until 11am.", price: "$12", url: "https://cafe.example/menu" }, { name: "Lunch plate", description: "A hot dish with salad, changes daily.", price: "$16", url: "https://evil.example/x" }, { name: "Office catering", description: "Platters for 8 to 60 people, delivered and set up.", price: "from $18 per person", url: "https://cafe.example/menu" }], hours: "Monday to Friday 7am to 4pm; Saturday 8am to 2pm", locations: ["12 Main Street, Testville"], contact: { phone: "+1 555 0100", email: "hello@cafe.example", whatsapp: "", bookingUrl: "https://cafe.example/book" }, audience: "Families, regulars and offices within ten miles.", highlights: ["Family run since 2019", "Bread baked on site every morning"], offers: ["Free coffee with any breakfast before 8am"], process: "Send your date and number of guests. We reply with a menu and a quote, and confirm once you approve.", faqs: [{ q: "Do you have vegan options?", a: "Yes, several vegan dishes every day." }, { q: "How much is breakfast?", a: "Breakfast is $12." }], policies: ["Dogs welcome on the terrace", "Catering can be changed up to 48 hours before"], topics: [{ title: "The story", content: "The café was opened by two sisters in 2019.", url: "https://cafe.example/about" }], languages: ["English", "French"], greeting: "Hi, welcome to Café Lumière! Ask me about our menu, hours or catering." }) }];
  }
  if (/LEAD\]\]/.test(sys)) {
    fs.writeFileSync(__dirname + "/last-system.txt", typeof j.system === "string" ? j.system : j.system.map((x) => x.text).join(""));
    if (/FAILONCE/.test(u) && !globalThis.__f) { globalThis.__f = 1; return "FAIL"; }
    if (/FAILALWAYS/.test(u)) return "FAIL";
    if (/book|cater|quote|call me|réserv/i.test(u)) return [{ type: "text", text: "We cater for 8 to 60 people, from $18 per person. **Leave your name** and contact and the team will send you a quote. [[LEAD]]" }];
    if (/page/i.test(u)) return [{ type: "text", text: "You can read more at https://cafe.example/menu or call +1 555 0100. Not https://evil.example/x." }];
    return [{ type: "text", text: "We're open Monday to Friday 7am to 4pm, and Saturday 8am to 2pm. Breakfast is served until 11am." }];
  }
  if (/TOOLKITFAIL/.test(u)) return "FAIL";
  if (/screen business marketing/.test(sys)) return [{ type: "text", text: '{"findings":[]}' }];
  if (/careful policy writer/.test(sys)) return [{ type: "text", text: kit(/French/.test(sys)) }];
  return null;
}

http.createServer((req, res) => {
  let body = ""; req.on("data", (c) => (body += c));
  req.on("end", () => { if (/SLOWREPLY/.test(body) && !req.__late) { req.__late = 1; fs.appendFileSync(__dirname + "/claude-slow.log", Date.now() + "\n"); const ms = +(body.match(/SLOWREPLY(\d+)/) || [])[1] || 2500; return setTimeout(() => req.emit("end"), ms); }
    let text = process.env.MOCK_TEXT || "ok", stream = false, blocks = null, searches = 0;
    try {
      const j = JSON.parse(body); stream = !!j.stream;
      fs.appendFileSync(__dirname + "/claude-req.jsonl", JSON.stringify({ at: Date.now(), model: j.model, roles: (j.messages || []).map((m) => m.role), sys: JSON.stringify(j.system || "").slice(0, 200), tools: (j.tools || []).map((t) => t.type || t.name) }) + String.fromCharCode(10));
      blocks = respond(j); if (blocks === "FAIL") { res.writeHead(400, { "content-type": "application/json" }); res.end(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "mock failure" } })); return; }
      if (blocks) searches = blocks.filter((b) => b.type === "server_tool_use").length;
      const sys = JSON.stringify(j.system || "");
      const tag = /Swahili|Kiswahili/i.test(sys) ? "[SW] " : /French|français/i.test(sys) ? "[FR] " : null;
      const user = j.messages?.[j.messages.length - 1]?.content;
      const u = typeof user === "string" ? user : (user || []).map((x) => x.text || "").join("");
      if (blocks) {}
      else if (/service request form/.test(sys)) text = "Great, thanks.\nDESCRIPTION: A bakery wants an AI ordering assistant that answers customers on WhatsApp.\nSERVICE: AI Implementation & Agents";
      else if (tag) { const o = JSON.parse(u); for (const k of Object.keys(o)) o[k] = tag + o[k]; text = JSON.stringify(o); }
    } catch {}
    blocks = blocks || [{ type: "text", text }];
    const usage = { input_tokens: 10, output_tokens: 10, ...(searches ? { server_tool_use: { web_search_requests: searches } } : {}) };
    if (!stream) { res.writeHead(200, { "content-type": "application/json" }); res.end(JSON.stringify({ id: "msg_mock", type: "message", role: "assistant", model: "mock", content: blocks, stop_reason: "end_turn", stop_sequence: null, usage })); return; }
    res.writeHead(200, { "content-type": "text/event-stream" });
    const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    ev("message_start", { message: { id: "msg_mock", type: "message", role: "assistant", model: "mock", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } });
    blocks.forEach((b, index) => {
      if (b.type === "text") {
        ev("content_block_start", { index, content_block: { type: "text", text: "" } });
        for (const w of (b.text.length > 1000 ? [b.text] : b.text.match(/.{1,7}/gs) || [])) ev("content_block_delta", { index, delta: { type: "text_delta", text: w } });
        for (const c of b.citations || []) ev("content_block_delta", { index, delta: { type: "citations_delta", citation: c } });
      } else if (b.type === "server_tool_use") {
        ev("content_block_start", { index, content_block: { ...b, input: {} } });
        ev("content_block_delta", { index, delta: { type: "input_json_delta", partial_json: JSON.stringify(b.input) } });
      } else {
        ev("content_block_start", { index, content_block: b });
      }
      ev("content_block_stop", { index });
    });
    ev("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 10, ...(searches ? { server_tool_use: { web_search_requests: searches } } : {}) } });
    ev("message_stop", {}); res.end();
  });
}).listen(__CLAUDE__, "127.0.0.1", () => console.log("claude mock on __CLAUDE__"));