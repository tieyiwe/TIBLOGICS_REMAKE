// Stripe stand-in for the sweep (helper 3). Behaves like Stripe for what the
// money tests need: Checkout Sessions with full metadata, totals after
// coupons, expiry, subscriptions, invoices, charges, refunds, disputes,
// coupons and promotion codes, plus control endpoints under /__ .
//
//   GET  /__sessions            every session created, oldest first
//   GET  /__state               everything
//   POST /__reset               forget everything
//   POST /__put                 store a raw object (session or subscription)
//   POST /__pay    {id, method:"card"|"delayed"|"free", email?}   -> {session, events:[...]}
//   POST /__settle {id, ok:true|false}   a delayed method settles or fails   -> {session, events}
//   POST /__expire {id}                                             -> {session, events}
//   POST /__refund {id | charge, amount?}                           -> {charge, events}
//   POST /__dispute {id | charge}                                   -> {dispute, events}
//   POST /__sub    {id, ...patch}   change a subscription           -> {subscription, events}
//   POST /__renew  {id, ok:true|false}  a renewal invoice           -> {invoice, events}
//   POST /__fail   {path:"regex", times:n, status?:500}  make matching API calls fail n times; {clear:true} stops it
// The events are returned, not delivered: the test signs and posts them, so
// it controls order, repeats and timing.
const http = require("http");
const PORT = Number(process.env.STRIPE_MOCK_PORT || __STRIPE__);
let D, n = 0, fails = [];
const reset = () => { D = { sessions: {}, subs: {}, customers: {}, coupons: {}, promos: {}, charges: {}, invoices: {}, pis: {}, refunds: {}, disputes: {}, calls: [] }; fails = []; };
reset();
const now = () => Math.floor(Date.now() / 1000);
const id = (p) => `${p}_${(++n).toString(36)}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

// a[b][0][c]=1 -> {a:{b:[{c:"1"}]}}
function parseForm(body) {
  const out = {};
  for (const pair of body.split("&")) {
    if (!pair) continue;
    const i = pair.indexOf("=");
    const k = decodeURIComponent((i < 0 ? pair : pair.slice(0, i)).replace(/\+/g, " "));
    const v = i < 0 ? "" : decodeURIComponent(pair.slice(i + 1).replace(/\+/g, " "));
    const path = k.replace(/\]/g, "").split("[");
    let o = out;
    path.forEach((p, j) => {
      if (j === path.length - 1) o[p] = v;
      else { o[p] ??= {}; o = o[p]; }
    });
  }
  const fix = (o) => {
    if (!o || typeof o !== "object") return o;
    const keys = Object.keys(o);
    for (const k of keys) o[k] = fix(o[k]);
    return keys.length && keys.every((k) => /^\d+$/.test(k)) ? keys.sort((a, b) => a - b).map((k) => o[k]) : o;
  };
  return fix(out);
}
const err = (message, code, status = 400, param) => ({ __err: true, status, body: { error: { type: status === 404 ? "invalid_request_error" : "invalid_request_error", message, code, param } } });
const missing = (what, x) => err(`No such ${what}: '${x}'`, "resource_missing", 404);
const int = (v) => (/^-?\d+$/.test(String(v)) ? Number(v) : NaN);

function couponOff(c, amount) {
  if (!c) return 0;
  if (c.percent_off != null) return Math.round((amount * c.percent_off) / 100);
  return Math.min(amount, c.amount_off || 0);
}

function createSession(p) {
  if (!p.mode) return err("Missing required param: mode.", "parameter_missing", 400, "mode");
  if (!p.success_url) return err("Missing required param: success_url.", "parameter_missing", 400, "success_url");
  if (!Array.isArray(p.line_items) || !p.line_items.length) return err("Missing required param: line_items.", "parameter_missing", 400, "line_items");
  if (p.discounts && p.allow_promotion_codes === "true") return err("You may only specify one of these parameters: allow_promotion_codes, discounts.", "parameter_invalid");
  if (p.customer && p.customer_email) return err("You may only specify one of these parameters: customer, customer_email.", "parameter_invalid");
  if (p.customer && !D.customers[p.customer]) return missing("customer", p.customer);
  let subtotal = 0, currency = null, recurring = null;
  const items = [];
  for (const li of p.line_items) {
    const qty = int(li.quantity ?? 1);
    if (!(qty >= 1)) return err("Invalid integer: quantity must be at least 1", "parameter_invalid_integer", 400, "quantity");
    let unit, cur, rec = null, name = "";
    if (li.price_data) {
      unit = int(li.price_data.unit_amount);
      if (!(unit >= 0)) return err("Invalid integer: unit_amount", "parameter_invalid_integer", 400, "unit_amount");
      cur = String(li.price_data.currency || "").toLowerCase();
      if (!/^[a-z]{3}$/.test(cur)) return err("Invalid currency", "parameter_invalid", 400, "currency");
      rec = li.price_data.recurring || null;
      name = li.price_data.product_data?.name || "";
    } else if (li.price) {
      unit = 8900; cur = "usd"; rec = { interval: "month" }; name = li.price;
    } else return err("line item needs price or price_data", "parameter_missing");
    if (currency && currency !== cur) return err("All line items must use the same currency.", "parameter_invalid");
    currency = cur;
    if (rec) recurring = rec;
    subtotal += unit * qty;
    items.push({ id: id("li"), quantity: qty, amount_subtotal: unit * qty, description: name, price: { unit_amount: unit, currency: cur, recurring: rec, product: "prod_" + name.replace(/\W+/g, "").slice(0, 12) }, metadata: li.price_data?.product_data?.metadata || {} });
  }
  if (p.mode === "subscription" && !recurring) return err("You must provide at least one recurring price in `subscription` mode.", "parameter_invalid");
  if (p.mode === "payment" && recurring) return err("You specified `payment` mode but passed a recurring price.", "parameter_invalid");
  let coupon = null;
  if (p.discounts) {
    const d = p.discounts[0] || {};
    if (d.coupon) { coupon = D.coupons[d.coupon]; if (!coupon || coupon.deleted) return missing("coupon", d.coupon); if (coupon.valid === false) return err("This coupon is no longer valid.", "coupon_expired"); }
    else if (d.promotion_code) { const pc = D.promos[d.promotion_code]; if (!pc) return missing("promotion code", d.promotion_code); coupon = pc.coupon; }
  }
  const off = couponOff(coupon, subtotal);
  const total = subtotal - off;
  if (p.mode === "payment" && total > 0 && total < 50) return err("The Checkout Session's total amount due must add up to at least $0.50 usd", "amount_too_small");
  const s = {
    id: id("cs_test"), object: "checkout.session", mode: p.mode, status: "open", payment_status: "unpaid", livemode: false,
    url: null, success_url: p.success_url, cancel_url: p.cancel_url || null, created: now(),
    expires_at: p.expires_at ? int(p.expires_at) : now() + 24 * 3600,
    metadata: p.metadata || {}, client_reference_id: p.client_reference_id || null,
    customer: p.customer || null, customer_email: p.customer_email || (p.customer ? D.customers[p.customer].email : null), customer_details: null,
    currency, amount_subtotal: subtotal, amount_total: total, total_details: { amount_discount: off, amount_tax: 0, amount_shipping: 0 },
    discounts: coupon ? [{ coupon: coupon.id, promotion_code: p.discounts?.[0]?.promotion_code || null }] : [],
    allow_promotion_codes: p.allow_promotion_codes === "true" ? true : null,
    payment_intent: null, subscription: null, invoice: null, locale: p.locale || null,
    payment_method_types: p.payment_method_types || ["card"],
    line_items: { object: "list", data: items },
    __coupon: coupon ? coupon.id : null,
    __sub_meta: p.subscription_data?.metadata || {}, __pi_meta: p.payment_intent_data?.metadata || {}, __trial: p.subscription_data?.trial_period_days || null,
  };
  s.url = `https://checkout.stripe.test/c/pay/${s.id}`;
  D.sessions[s.id] = s;
  return s;
}

const pub = (o) => { if (!o || typeof o !== "object") return o; const c = {}; for (const k of Object.keys(o)) if (!k.startsWith("__") && k !== "line_items") c[k] = o[k]; return c; };
const ev = (type, object) => ({ id: id("evt"), object: "event", type, created: now(), livemode: false, data: { object: pub(object) } });

function customerFor(s, email) {
  if (s.customer) return s.customer;
  const c = { id: id("cus"), object: "customer", email: email || s.customer_email || "buyer@example.com", metadata: {} };
  D.customers[c.id] = c;
  return c.id;
}
function chargeFor(s, amount, invoice) {
  const pi = { id: id("pi"), object: "payment_intent", amount, currency: s.currency, status: "succeeded", metadata: s.__pi_meta, latest_charge: null };
  const ch = { id: id("ch"), object: "charge", amount, amount_refunded: 0, refunded: false, currency: s.currency, payment_intent: pi.id, invoice: invoice || null, customer: s.customer, description: s.line_items.data[0]?.description || null, billing_details: { email: s.customer_details?.email || s.customer_email }, metadata: s.__pi_meta, paid: true, status: "succeeded", disputed: false, __session: s.id };
  pi.latest_charge = ch.id; D.pis[pi.id] = pi; D.charges[ch.id] = ch;
  return ch;
}
function makeSub(s, status) {
  const li = s.line_items.data[0];
  const sub = {
    id: id("sub"), object: "subscription", status, customer: s.customer, metadata: s.__sub_meta, cancel_at_period_end: false, canceled_at: null, ended_at: null, cancel_at: null,
    created: now(), start_date: now(), current_period_start: now(), current_period_end: now() + 30 * 86400, trial_end: null, currency: s.currency,
    discount: s.__coupon ? { coupon: pub(D.coupons[s.__coupon]) } : null, latest_invoice: null,
    items: { object: "list", data: [{ id: id("si"), object: "subscription_item", quantity: li.quantity, current_period_start: now(), current_period_end: now() + 30 * 86400, price: { id: id("price"), unit_amount: li.price.unit_amount, currency: li.price.currency, recurring: li.price.recurring, product: li.price.product } }] },
    __session: s.id,
  };
  D.subs[sub.id] = sub;
  return sub;
}
function makeInvoice(sub, amount, paid, reason) {
  const inv = { id: id("in"), object: "invoice", subscription: sub.id, parent: { subscription_details: { subscription: sub.id, metadata: sub.metadata } }, customer: sub.customer, customer_email: D.customers[sub.customer]?.email || null, amount_due: amount, amount_paid: paid ? amount : 0, total: amount, currency: sub.currency, status: paid ? "paid" : "open", billing_reason: reason, created: now(), charge: null, payment_intent: null, lines: { object: "list", data: [{ id: id("il"), amount, description: "Subscription", metadata: sub.metadata, period: { start: sub.current_period_start, end: sub.current_period_end }, parent: { subscription_item_details: { subscription: sub.id } } }] }, subscription_details: { metadata: sub.metadata } };
  D.invoices[inv.id] = inv; sub.latest_invoice = inv.id;
  return inv;
}

function pay(b) {
  const s = D.sessions[b.id];
  if (!s) return missing("checkout.session", b.id);
  if (s.status !== "open") return err(`This Checkout Session is ${s.status}; it can no longer be paid.`, "checkout_session_not_open");
  if (s.expires_at <= now()) { s.status = "expired"; return err("This Checkout Session has expired.", "checkout_session_expired"); }
  const email = b.email || s.customer_email || "buyer@example.com";
  s.customer = customerFor(s, email);
  s.customer_details = { email, name: b.name || "Test Buyer", phone: null, address: { country: "US" } };
  s.status = "complete";
  const events = [];
  const method = s.amount_total === 0 ? "free" : b.method || "card";
  if (s.mode === "payment") {
    if (method === "free") s.payment_status = "no_payment_required";
    else if (method === "delayed") { s.payment_status = "unpaid"; const pi = { id: id("pi"), object: "payment_intent", amount: s.amount_total, currency: s.currency, status: "processing", metadata: s.__pi_meta }; D.pis[pi.id] = pi; s.payment_intent = pi.id; }
    else { s.payment_status = "paid"; const ch = chargeFor(s, s.amount_total); s.payment_intent = ch.payment_intent; }
    events.push(ev("checkout.session.completed", s));
  } else {
    const delayed = method === "delayed";
    const sub = makeSub(s, s.__trial ? "trialing" : delayed ? "incomplete" : "active");
    s.subscription = sub.id;
    const inv = makeInvoice(sub, s.amount_total, !delayed, "subscription_create");
    s.invoice = inv.id;
    if (!delayed && s.amount_total > 0) { const ch = chargeFor(s, s.amount_total, inv.id); inv.charge = ch.id; inv.payment_intent = ch.payment_intent; }
    s.payment_status = delayed ? "unpaid" : s.amount_total === 0 ? "no_payment_required" : "paid";
    events.push(ev("customer.subscription.created", sub), ev("checkout.session.completed", s));
    if (!delayed) events.push(ev("invoice.paid", inv));
  }
  return { session: pub(s), events };
}
function settle(b) {
  const s = D.sessions[b.id];
  if (!s) return missing("checkout.session", b.id);
  if (s.status !== "complete" || s.payment_status !== "unpaid") return err("nothing to settle");
  const events = [];
  if (b.ok === false) {
    if (s.subscription) { const sub = D.subs[s.subscription]; sub.status = "incomplete_expired"; events.push(ev("customer.subscription.updated", sub)); }
    events.push(ev("checkout.session.async_payment_failed", s));
    return { session: pub(s), events };
  }
  s.payment_status = "paid";
  if (s.mode === "payment") { const ch = chargeFor(s, s.amount_total); delete D.pis[s.payment_intent]; s.payment_intent = ch.payment_intent; }
  else { const sub = D.subs[s.subscription]; sub.status = "active"; const inv = D.invoices[s.invoice]; inv.status = "paid"; inv.amount_paid = inv.amount_due; const ch = chargeFor(s, s.amount_total, inv.id); inv.charge = ch.id; events.push(ev("customer.subscription.updated", sub), ev("invoice.paid", inv)); }
  events.push(ev("checkout.session.async_payment_succeeded", s));
  return { session: pub(s), events };
}
function expire(sid, fromApi) {
  const s = D.sessions[sid];
  if (!s) return missing("checkout.session", sid);
  if (s.status !== "open") return err(`Only Checkout Sessions with a status in ["open"] can be expired. This Checkout Session has a status of ${s.status}.`, "checkout_session_not_open");
  s.status = "expired";
  return fromApi ? s : { session: pub(s), events: [ev("checkout.session.expired", s)] };
}
const chargeOf = (b) => {
  if (b.charge) return D.charges[b.charge];
  const s = D.sessions[b.id];
  if (s?.payment_intent) return D.charges[D.pis[s.payment_intent]?.latest_charge];
  if (s?.invoice) return D.charges[D.invoices[s.invoice]?.charge];
  if (D.invoices[b.id]) return D.charges[D.invoices[b.id].charge];
  return null;
};
function refund(b) {
  const ch = chargeOf(b);
  if (!ch) return err("no charge");
  const amt = b.amount != null ? Number(b.amount) : ch.amount - ch.amount_refunded;
  if (amt <= 0 || ch.amount_refunded + amt > ch.amount) return err("Refund amount is greater than the unrefunded amount on the charge", "charge_already_refunded");
  ch.amount_refunded += amt; ch.refunded = ch.amount_refunded >= ch.amount;
  const r = { id: id("re"), object: "refund", amount: amt, charge: ch.id, payment_intent: ch.payment_intent, status: "succeeded" }; D.refunds[r.id] = r;
  return { charge: pub(ch), events: [ev("charge.refunded", ch)] };
}
function dispute(b) {
  const ch = chargeOf(b);
  if (!ch) return err("no charge");
  ch.disputed = true;
  const d = { id: id("dp"), object: "dispute", amount: ch.amount, currency: ch.currency, charge: ch.id, payment_intent: ch.payment_intent, status: "needs_response", reason: "fraudulent" }; D.disputes[d.id] = d;
  return { dispute: d, events: [ev("charge.dispute.created", d)] };
}
function cancelSub(sub) { sub.status = "canceled"; sub.canceled_at = now(); sub.ended_at = now(); return sub; }
function patchSub(b) {
  const sub = D.subs[b.id];
  if (!sub) return missing("subscription", b.id);
  const { id: _i, ...patch } = b; const was = sub.status;
  Object.assign(sub, patch);
  if (sub.status === "canceled" && was !== "canceled") cancelSub(sub);
  return { subscription: pub(sub), events: [ev(sub.status === "canceled" ? "customer.subscription.deleted" : "customer.subscription.updated", sub)] };
}
function renew(b) {
  const sub = D.subs[b.id];
  if (!sub) return missing("subscription", b.id);
  const it = sub.items.data[0]; const gross = it.price.unit_amount * it.quantity; const amount = gross - couponOff(sub.discount?.coupon, gross);
  const s = D.sessions[sub.__session];
  if (b.ok === false) { const inv = makeInvoice(sub, amount, false, "subscription_cycle"); sub.status = "past_due"; return { invoice: pub(inv), events: [ev("invoice.payment_failed", inv), ev("customer.subscription.updated", sub)] }; }
  sub.current_period_start = sub.current_period_end; sub.current_period_end += 30 * 86400; it.current_period_start = sub.current_period_start; it.current_period_end = sub.current_period_end; sub.status = "active";
  const inv = makeInvoice(sub, amount, true, "subscription_cycle");
  const ch = chargeFor(s, amount, inv.id); inv.charge = ch.id; inv.payment_intent = ch.payment_intent;
  return { invoice: pub(inv), events: [ev("invoice.paid", inv), ev("customer.subscription.updated", sub)] };
}

function api(method, path, p, query) {
  let m;
  if (method === "POST" && path === "/v1/checkout/sessions") return createSession(p);
  if (method === "GET" && path === "/v1/checkout/sessions") {
    let list = Object.values(D.sessions);
    if (query.payment_intent) list = list.filter((s) => s.payment_intent === query.payment_intent);
    if (query.subscription) list = list.filter((s) => s.subscription === query.subscription);
    return { object: "list", data: list.slice(0, Number(query.limit || 10)).map(pub), has_more: false };
  }
  if ((m = /^\/v1\/checkout\/sessions\/([^/]+)\/expire$/.exec(path)) && method === "POST") return expire(m[1], true);
  if ((m = /^\/v1\/checkout\/sessions\/([^/]+)\/line_items$/.exec(path))) return D.sessions[m[1]] ? D.sessions[m[1]].line_items : missing("checkout.session", m[1]);
  if ((m = /^\/v1\/checkout\/sessions\/([^/]+)$/.exec(path))) {
    const s = D.sessions[m[1]]; if (!s) return missing("checkout.session", m[1]);
    if (s.status === "open" && s.expires_at <= now()) s.status = "expired";
    const o = pub(s);
    const exp = [].concat(query.expand || []);
    if (exp.includes("line_items")) o.line_items = s.line_items;
    if (exp.includes("subscription") && s.subscription) o.subscription = pub(D.subs[s.subscription]);
    if (exp.includes("payment_intent") && s.payment_intent) o.payment_intent = pub(D.pis[s.payment_intent]);
    if (exp.includes("customer") && s.customer) o.customer = D.customers[s.customer];
    return o;
  }
  if ((m = /^\/v1\/subscriptions\/([^/]+)$/.exec(path))) {
    const sub = D.subs[m[1]]; if (!sub) return missing("subscription", m[1]);
    if (method === "DELETE") { if (sub.status === "canceled") return err("No such subscription: already canceled", "resource_missing", 404); return pub(cancelSub(sub)); }
    if (method === "POST") {
      if (p.items?.[0]) {
        const it = sub.items.data[0]; const before = it.quantity * it.price.unit_amount;
        if (p.items[0].quantity != null) it.quantity = int(p.items[0].quantity);
        if (p.items[0].price_data) it.price = { id: id("price"), unit_amount: int(p.items[0].price_data.unit_amount), currency: p.items[0].price_data.currency, recurring: p.items[0].price_data.recurring, product: p.items[0].price_data.product };
        sub.__updates = (sub.__updates || []).concat([{ at: now(), params: p, before, after: it.quantity * it.price.unit_amount }]);
      }
      if (p.cancel_at_period_end != null) sub.cancel_at_period_end = p.cancel_at_period_end === "true";
      if (p.metadata) Object.assign(sub.metadata, p.metadata);
    }
    return pub(sub);
  }
  if (path === "/v1/subscriptions" && method === "GET") return { object: "list", data: Object.values(D.subs).filter((s) => !query.customer || s.customer === query.customer).map(pub), has_more: false };
  if (path === "/v1/coupons" && method === "POST") {
    if (p.id && D.coupons[p.id]) return err(`Coupon already exists.`, "resource_already_exists");
    const c = { id: p.id || id("co"), object: "coupon", name: p.name || null, percent_off: p.percent_off != null ? Number(p.percent_off) : null, amount_off: p.amount_off != null ? int(p.amount_off) : null, currency: p.currency || null, duration: p.duration || "once", duration_in_months: p.duration_in_months ? int(p.duration_in_months) : null, max_redemptions: p.max_redemptions ? int(p.max_redemptions) : null, redeem_by: p.redeem_by ? int(p.redeem_by) : null, times_redeemed: 0, valid: true, metadata: p.metadata || {}, created: now() };
    if (c.percent_off == null && c.amount_off == null) return err("Must provide percent_off or amount_off", "parameter_missing");
    D.coupons[c.id] = c; return c;
  }
  if ((m = /^\/v1\/coupons\/([^/]+)$/.exec(path))) {
    const c = D.coupons[decodeURIComponent(m[1])]; if (!c) return missing("coupon", m[1]);
    if (method === "DELETE") { delete D.coupons[c.id]; return { id: c.id, object: "coupon", deleted: true }; }
    if (method === "POST") { if (p.name) c.name = p.name; if (p.metadata) Object.assign(c.metadata, p.metadata); }
    return c;
  }
  if (path === "/v1/promotion_codes" && method === "POST") {
    const c = D.coupons[p.coupon]; if (!c) return missing("coupon", p.coupon);
    if (Object.values(D.promos).some((x) => x.active && x.code.toUpperCase() === String(p.code).toUpperCase())) return err("An active promotion code with that code already exists.", "resource_already_exists");
    const pc = { id: id("promo"), object: "promotion_code", code: p.code, coupon: c, active: true, max_redemptions: p.max_redemptions ? int(p.max_redemptions) : null, expires_at: p.expires_at ? int(p.expires_at) : null, times_redeemed: 0, metadata: p.metadata || {} };
    D.promos[pc.id] = pc; return pc;
  }
  if ((m = /^\/v1\/promotion_codes\/([^/]+)$/.exec(path))) { const pc = D.promos[m[1]]; if (!pc) return missing("promotion code", m[1]); if (method === "POST" && p.active != null) pc.active = p.active === "true"; return pc; }
  if (path === "/v1/customers" && method === "POST") { const c = { id: id("cus"), object: "customer", email: p.email || null, name: p.name || null, metadata: p.metadata || {} }; D.customers[c.id] = c; return c; }
  if ((m = /^\/v1\/customers\/([^/]+)$/.exec(path))) return D.customers[m[1]] || missing("customer", m[1]);
  if ((m = /^\/v1\/charges\/([^/]+)$/.exec(path))) return D.charges[m[1]] ? pub(D.charges[m[1]]) : missing("charge", m[1]);
  if ((m = /^\/v1\/invoices\/([^/]+)$/.exec(path))) return D.invoices[m[1]] ? pub(D.invoices[m[1]]) : missing("invoice", m[1]);
  if ((m = /^\/v1\/payment_intents\/([^/]+)$/.exec(path))) return D.pis[m[1]] ? pub(D.pis[m[1]]) : missing("payment_intent", m[1]);
  if (path === "/v1/billing_portal/sessions" && method === "POST") { if (!D.customers[p.customer]) return missing("customer", p.customer); return { id: id("bps"), object: "billing_portal.session", customer: p.customer, return_url: p.return_url, url: `https://billing.stripe.test/p/session/${p.customer}` }; }
  if (path === "/v1/refunds" && method === "POST") { const r = refund({ charge: p.charge || D.pis[p.payment_intent]?.latest_charge, amount: p.amount }); return r.__err ? r : Object.values(D.refunds).pop(); }
  return err("Unrecognized request URL (" + method + ": " + path + ").", "url_invalid", 404);
}

function control(path, b) {
  switch (path) {
    case "/__reset": reset(); return { ok: true };
    case "/__state": return D;
    case "/__sessions": return Object.values(D.sessions);
    case "/__calls": return D.calls;
    case "/__put": {
      const map = { subscription: D.subs, "checkout.session": D.sessions, customer: D.customers, charge: D.charges, invoice: D.invoices, coupon: D.coupons };
      (map[b.object] || D.sessions)[b.id] = b; return b;
    }
    case "/__pay": return pay(b);
    case "/__settle": return settle(b);
    case "/__expire": return expire(b.id, false);
    case "/__refund": return refund(b);
    case "/__dispute": return dispute(b);
    case "/__sub": return patchSub(b);
    case "/__renew": return renew(b);
    case "/__fail": if (b.clear) { fails = []; return { ok: true }; } fails.push({ re: new RegExp(b.path), times: b.times ?? 1, status: b.status ?? 500, method: b.method || null }); return { ok: true };
    case "/__event": return ev(b.type, b.object);
  }
  return err("no such control " + path, "url_invalid", 404);
}

http.createServer((q, r) => {
  let body = "";
  q.on("data", (c) => (body += c));
  q.on("end", () => {
    const send = (o) => { const e = o && o.__err; r.writeHead(e ? o.status : 200, { "content-type": "application/json", "request-id": "req_" + ++n }); r.end(JSON.stringify(e ? o.body : o)); };
    try {
      const [path, qstr = ""] = q.url.split("?");
      if (path.startsWith("/__")) return send(control(path, body ? JSON.parse(body) : {}));
      const f = fails.find((x) => x.times > 0 && x.re.test(path) && (!x.method || x.method === q.method));
      D.calls.push({ at: Date.now(), method: q.method, path, body: body.slice(0, 4000), failed: !!f });
      if (f) { f.times--; return send(err("An unknown error occurred (stand-in)", "api_error", f.status)); }
      send(api(q.method, path, q.method === "GET" ? {} : parseForm(body), parseForm(qstr)));
    } catch (e) { send(err("stand-in crashed: " + (e && e.stack), "mock_bug", 500)); }
  });
}).listen(PORT, "127.0.0.1");
