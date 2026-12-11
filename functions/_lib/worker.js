const DEFAULT_PROFILE = {
  organizationName: "SENSOTECH",
  website: "https://sensotech1.pages.dev/",
  country: "India",
  location: "Maharashtra, India",
  sectors: "AgriTech, agriculture, soil intelligence, AI, IoT, climate-tech",
  stage: "Prototype / early-stage",
  summary: "An AI + IoT soil intelligence platform designed to help Indian farmers understand soil conditions and make more informed crop and nutrient decisions.",
  problem: "",
  solution: "",
  innovation: "",
  productStage: "Prototype / lab testing",
  traction: "",
  businessModel: "",
  impact: "",
  team: "",
  achievements: "",
  fundingUse: "",
  founderEligibilityNotes: ""
};

const ANSWER_FIELDS = [
  { key: "organization", label: "Organization overview", profileKey: "summary" },
  { key: "problem", label: "Problem statement", profileKey: "problem" },
  { key: "solution", label: "Solution and product", profileKey: "solution" },
  { key: "innovation", label: "Innovation / differentiation", profileKey: "innovation" },
  { key: "productStage", label: "Product stage", profileKey: "productStage" },
  { key: "traction", label: "Traction and validation", profileKey: "traction" },
  { key: "businessModel", label: "Business model", profileKey: "businessModel" },
  { key: "impact", label: "Expected impact", profileKey: "impact" },
  { key: "team", label: "Team capability", profileKey: "team" },
  { key: "achievements", label: "Awards and achievements", profileKey: "achievements" },
  { key: "fundingUse", label: "How the support will be used", profileKey: "fundingUse" },
  { key: "founderEligibilityNotes", label: "Founder / applicant eligibility notes", profileKey: "founderEligibilityNotes" }
];

const DISCOVERY_FEEDS = [
  { category: "Government startup programs", query: 'site:startupindia.gov.in (challenge OR grant OR accelerator OR "call for applications")' },
  { category: "Atal Innovation Mission", query: "site:aim.gov.in (challenge OR grant OR startup OR innovation)" },
  { category: "Biotechnology and grants", query: "site:birac.nic.in (call OR grant OR BIG OR startup OR biotech)" },
  { category: "Science and technology grants", query: "site:dst.gov.in (startup OR innovation challenge OR grant OR fellowship)" },
  { category: "MeitY startup programs", query: "site:msh.meity.gov.in (TIDE OR challenge OR grant OR startup)" },
  { category: "Agriculture and AgriTech", query: "(AgriTech OR agriculture OR soil health) (startup challenge OR innovation grant OR competition OR incubator) India" },
  { category: "Student innovation", query: "India student innovation competition startup agriculture climate technology" }
];

const OFFICIAL_DIRECTORIES = [
  { name: "Startup India", type: "Startup programs and government initiatives", url: "https://www.startupindia.gov.in/" },
  { name: "Atal Innovation Mission", type: "Innovation challenges and incubation", url: "https://aim.gov.in/" },
  { name: "BIRAC", type: "Biotechnology innovation and funding calls", url: "https://birac.nic.in/" },
  { name: "Department of Science & Technology", type: "Science, technology and innovation programs", url: "https://dst.gov.in/" },
  { name: "MeitY Startup Hub", type: "Technology startup programs", url: "https://msh.meity.gov.in/" },
  { name: "Smart India Hackathon", type: "Student and innovation challenges", url: "https://www.sih.gov.in/" },
  { name: "Ministry of Agriculture & Farmers Welfare", type: "Agriculture initiatives and schemes", url: "https://agriwelfare.gov.in/" }
];

const STOP_WORDS = new Set([
  "with", "from", "that", "this", "your", "their", "about", "into", "will", "have", "has", "for",
  "and", "the", "are", "you", "our", "startup", "startups", "india", "program", "programs",
  "call", "applications", "apply", "open", "now", "2026"
]);

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const SESSION_COOKIE = "senso_opportunity_session";
const SESSION_SECONDS = 8 * 60 * 60;
const AUTH_WINDOW_MS = 15 * 60 * 1000;
const DISCOVERY_WINDOW_MS = 10 * 60 * 1000;

function json(data, status = 200, extraHeaders = {}) {
  const headers = new Headers(extraHeaders);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("X-Frame-Options", "DENY");
  return new Response(JSON.stringify(data), { status, headers });
}

function textResponse(value, status = 200, contentType = "text/plain; charset=utf-8", extraHeaders = {}) {
  const headers = new Headers(extraHeaders);
  headers.set("Content-Type", contentType);
  headers.set("Cache-Control", "no-store");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  return new Response(value, { status, headers });
}

function randomBytes(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function toHex(bytes) {
  return Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
}

function fromHex(value) {
  const out = new Uint8Array(Math.floor(value.length / 2));
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(value.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function passwordHash(password) {
  const salt = randomBytes(16);
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 120000, hash: "SHA-256" },
    key,
    256
  );
  return "pbkdf2$120000$" + toHex(salt) + "$" + toHex(new Uint8Array(bits));
}

async function verifyPassword(password, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2" || Number(parts[1]) !== 120000) return false;
  try {
    const salt = fromHex(parts[2]);
    const expected = fromHex(parts[3]);
    const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = new Uint8Array(await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt, iterations: 120000, hash: "SHA-256" },
      key,
      256
    ));
    if (bits.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < bits.length; i += 1) diff |= bits[i] ^ expected[i];
    return diff === 0;
  } catch {
    return false;
  }
}

function constantTimeTextEqual(left, right) {
  const a = encoder.encode(String(left || ""));
  const b = encoder.encode(String(right || ""));
  let diff = a.length ^ b.length;
  const length = Math.max(a.length, b.length);
  for (let i = 0; i < length; i += 1) diff |= (a[i] || 0) ^ (b[i] || 0);
  return diff === 0;
}

function cookieValue(request, name) {
  const header = request.headers.get("Cookie") || "";
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return "";
}

async function signSession(secret, claims) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const payload = toBase64Url(encoder.encode(JSON.stringify(claims)));
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload)));
  return payload + "." + toBase64Url(signature);
}

async function readSession(request, secret) {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token || !secret) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  try {
    const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const valid = await crypto.subtle.verify("HMAC", key, fromBase64Url(parts[1]), encoder.encode(parts[0]));
    if (!valid) return false;
    const claims = JSON.parse(decoder.decode(fromBase64Url(parts[0])));
    return claims.admin === true && Number(claims.exp) > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

function sessionCookie(token) {
  return SESSION_COOKIE + "=" + token + "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" + SESSION_SECONDS;
}

function clearSessionCookie() {
  return SESSION_COOKIE + "=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0";
}

async function bodyJson(request) {
  try {
    const value = await request.json();
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

async function getSetting(db, key, fallback = null) {
  const row = await db.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first();
  return row ? row.value : fallback;
}

async function setSetting(db, key, value) {
  await db.prepare(
    "INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at"
  ).bind(key, String(value), new Date().toISOString()).run();
}

async function getProfile(db) {
  try {
    const saved = JSON.parse(await getSetting(db, "organization_profile", "{}"));
    return { ...DEFAULT_PROFILE, ...saved };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

async function profileConfirmed(db) {
  return (await getSetting(db, "profile_confirmed", "false")) === "true";
}

function tokenize(value) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9+.-]+/g, " ")
    .split(/\s+/).filter((word) => word.length >= 3 && !STOP_WORDS.has(word));
}

export function scoreOpportunity(opportunity, profile) {
  const terms = [...new Set(tokenize([
    profile?.sectors, profile?.summary, profile?.problem, profile?.solution, profile?.innovation, profile?.productStage
  ].filter(Boolean).join(" ")))];
  const haystack = [
    opportunity?.title, opportunity?.description, opportunity?.category, opportunity?.publisher, opportunity?.discovery_query
  ].filter(Boolean).join(" ").toLowerCase();
  const matchedTerms = terms.filter((term) => haystack.includes(term));
  const score = Math.min(100, Math.round(matchedTerms.length / Math.max(5, Math.min(terms.length, 12)) * 100));
  return {
    score,
    matchedTerms,
    reasons: [...matchedTerms.slice(0, 8).map((term) => "Topic match: " + term),
      "Similarity only; this does not confirm eligibility or an open deadline."]
  };
}

export function createDraftAnswers(profile) {
  const answers = {};
  for (const field of ANSWER_FIELDS) {
    answers[field.key] = String(profile?.[field.profileKey] || "").trim()
      || "[ADD VERIFIED INFORMATION — this field is intentionally blank.]";
  }
  return answers;
}

export function validateAnswers(answers) {
  return ANSWER_FIELDS.filter((field) => {
    const value = String(answers?.[field.key] || "").trim();
    return !value || value.includes("[ADD VERIFIED INFORMATION");
  }).map((field) => field.label);
}

function shapeOpportunity(row, profile) {
  const fit = scoreOpportunity(row, profile);
  return {
    id: row.id, title: row.title, description: row.description, url: row.url, publisher: row.publisher,
    category: row.category, publishedAt: row.published_at, deadline: row.deadline,
    verificationStatus: row.verification_status, verificationNote: row.verification_note,
    verifiedAt: row.verified_at, eligibilityStatus: row.eligibility_status,
    eligibilityNote: row.eligibility_note, createdAt: row.created_at,
    fitScore: fit.score, fitReasons: fit.reasons, matchedTerms: fit.matchedTerms
  };
}

function shapeApplication(row) {
  const answers = typeof row.answers_json === "string" ? JSON.parse(row.answers_json) : row.answers_json;
  return {
    id: row.id, opportunityId: row.opportunity_id, title: row.title,
    opportunityTitle: row.opportunity_title, opportunityUrl: row.opportunity_url,
    status: row.status, answers, missingFields: validateAnswers(answers),
    verificationStatus: row.verification_status, eligibilityStatus: row.eligibility_status,
    createdAt: row.created_at, updatedAt: row.updated_at
  };
}

async function listOpportunities(db) {
  const result = await db.prepare("SELECT * FROM opportunities ORDER BY COALESCE(deadline, '9999-12-31') ASC, created_at DESC").all();
  return result.results || [];
}

async function getOpportunity(db, id) {
  return db.prepare("SELECT * FROM opportunities WHERE id = ?").bind(id).first();
}

async function addOpportunity(db, item) {
  const id = crypto.randomUUID();
  const stamp = new Date().toISOString();
  const result = await db.prepare(
    "INSERT OR IGNORE INTO opportunities (id,title,description,url,publisher,category,discovery_query,published_at,deadline,verification_status,verification_note,eligibility_status,eligibility_note,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,'unverified','','unknown','',?,?)"
  ).bind(
    id, item.title, item.description || "", item.url, item.publisher || "", item.category || "Other",
    item.discovery_query || "", item.published_at || null, item.deadline || null, stamp, stamp
  ).run();
  if (!result.meta || result.meta.changes === 0) return null;
  return getOpportunity(db, id);
}

async function updateOpportunity(db, id, fields) {
  const allowed = [
    "title", "description", "url", "publisher", "category", "deadline",
    "verification_status", "verification_note", "verified_at", "eligibility_status", "eligibility_note"
  ];
  const entries = Object.entries(fields).filter(([key]) => allowed.includes(key));
  if (!entries.length) return getOpportunity(db, id);
  const assignments = entries.map(([key]) => key + " = ?").join(", ");
  await db.prepare("UPDATE opportunities SET " + assignments + ", updated_at = ? WHERE id = ?")
    .bind(...entries.map(([, value]) => value), new Date().toISOString(), id).run();
  return getOpportunity(db, id);
}

async function getApplication(db, id) {
  return db.prepare(
    "SELECT a.*, o.title AS opportunity_title, o.url AS opportunity_url, o.verification_status, o.eligibility_status FROM applications a JOIN opportunities o ON o.id = a.opportunity_id WHERE a.id = ?"
  ).bind(id).first();
}

async function listApplications(db) {
  const result = await db.prepare(
    "SELECT a.*, o.title AS opportunity_title, o.url AS opportunity_url, o.verification_status, o.eligibility_status FROM applications a JOIN opportunities o ON o.id = a.opportunity_id ORDER BY a.updated_at DESC"
  ).all();
  return result.results || [];
}

async function createApplication(db, opportunityId, profile) {
  const id = crypto.randomUUID();
  const stamp = new Date().toISOString();
  await db.prepare(
    "INSERT INTO applications (id,opportunity_id,title,status,answers_json,created_at,updated_at) VALUES (?,?,?,'draft',?,?,?)"
  ).bind(id, opportunityId, "Application draft", JSON.stringify(createDraftAnswers(profile)), stamp, stamp).run();
  return getApplication(db, id);
}

async function updateApplication(db, id, body, current) {
  const title = typeof body.title === "string" ? body.title.slice(0, 180) : current.title;
  const status = typeof body.status === "string" ? body.status : current.status;
  const answers = body.answers && typeof body.answers === "object" && !Array.isArray(body.answers)
    ? body.answers : JSON.parse(current.answers_json);
  await db.prepare("UPDATE applications SET title = ?, status = ?, answers_json = ?, updated_at = ? WHERE id = ?")
    .bind(title, status, JSON.stringify(answers), new Date().toISOString(), id).run();
  return getApplication(db, id);
}

function validHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function xmlDecode(value) {
  return String(value || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, " ").trim();
}

function xmlField(xml, name) {
  const match = xml.match(new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + name + "\\s*>", "i"));
  return match ? xmlDecode(match[1]) : "";
}

export function parseGoogleNewsFeed(xml, feed) {
  const blocks = String(xml || "").match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item\s*>/gi) || [];
  return blocks.map((block) => {
    const url = xmlField(block, "link") || xmlField(block, "guid");
    if (!/^https?:\/\//i.test(url)) return null;
    const published = Date.parse(xmlField(block, "pubDate"));
    return {
      title: xmlField(block, "title").slice(0, 500) || "Untitled opportunity",
      description: xmlField(block, "description").slice(0, 3000),
      url,
      publisher: xmlField(block, "source") || "Publisher not identified",
      category: feed.category,
      discovery_query: feed.query,
      published_at: Number.isFinite(published) ? new Date(published).toISOString() : null,
      deadline: null
    };
  }).filter(Boolean);
}

export async function discoverOpportunities(fetchImpl = fetch) {
  const startedAt = new Date().toISOString();
  const settled = await Promise.allSettled(DISCOVERY_FEEDS.map(async (feed) => {
    const feedUrl = "https://news.google.com/rss/search?q=" + encodeURIComponent(feed.query) + "&hl=en-IN&gl=IN&ceid=IN:en";
    const response = await fetchImpl(feedUrl, { headers: { "User-Agent": "SENSOTECH-Opportunity-Hunter/1.0" } });
    if (!response.ok) throw new Error("Feed HTTP " + response.status);
    return parseGoogleNewsFeed(await response.text(), feed);
  }));
  const results = [];
  const errors = [];
  settled.forEach((entry, index) => {
    if (entry.status === "fulfilled") results.push(...entry.value);
    else errors.push({
      category: DISCOVERY_FEEDS[index].category,
      message: String(entry.reason?.message || entry.reason).slice(0, 240)
    });
  });
  const unique = [...new Map(results.map((item) => [item.url, item])).values()];
  return {
    startedAt, finishedAt: new Date().toISOString(), feedsChecked: DISCOVERY_FEEDS.length,
    resultsSeen: unique.length, errors, results: unique
  };
}

export function applicationMarkdown(application) {
  const output = [
    "# " + application.title, "",
    "**Opportunity:** " + application.opportunity_title,
    "**Source:** " + application.opportunity_url,
    "**Status:** " + application.status, "",
    "> Draft only. Verify every statement and adapt it to official application questions.", ""
  ];
  for (const field of ANSWER_FIELDS) output.push("## " + field.label, "", String(application.answers?.[field.key] || ""), "");
  output.push("---", "Prepared with SENSOTECH Opportunity Hunter. Not submitted automatically.");
  return output.join("\n");
}

export function buildFormHelperScript(answers) {
  const payload = JSON.stringify(answers || {});
  return [
    "(() => {",
    "  'use strict';",
    "  const answerMap = " + payload + ";",
    "  const aliases = {",
    "    organization: ['organization overview','about your organization','about the startup','startup overview','company overview'],",
    "    problem: ['problem statement','problem you are solving','problem your startup solves'],",
    "    solution: ['solution and product','describe your solution','proposed solution','product or solution'],",
    "    innovation: ['innovation','unique value proposition','differentiation','what is innovative'],",
    "    productStage: ['product stage','stage of product','development stage','prototype status'],",
    "    traction: ['traction and validation','traction','customer validation','pilot results'],",
    "    businessModel: ['business model','revenue model','how will you make money'],",
    "    impact: ['expected impact','social impact','agricultural impact','environmental impact'],",
    "    team: ['team capability','about the team','team experience','founding team'],",
    "    achievements: ['awards and achievements','awards','recognition','previous grants'],",
    "    fundingUse: ['how support will be used','utilization of grant','use of funds','funding requirement'],",
    "    founderEligibilityNotes: ['founder eligibility','applicant eligibility','founder details']",
    "  };",
    "  const normalize = value => String(value || '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();",
    "  const controls = Array.from(document.querySelectorAll('input, textarea, select'));",
    "  const visible = el => !!(el.getClientRects().length) && !el.disabled && !el.readOnly;",
    "  const hintsFor = el => [...(el.labels ? Array.from(el.labels).map(label => label.innerText) : []), el.getAttribute('aria-label'), el.getAttribute('placeholder'), el.name, el.id, el.closest('label')?.innerText, el.closest('fieldset')?.querySelector('legend')?.innerText].map(normalize).filter(Boolean);",
    "  const setterFor = el => el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;",
    "  let filled = 0, skipped = 0;",
    "  if (!window.confirm('SENSOTECH helper: fill only matching EMPTY text fields on this page? It will not submit the form. Review every value before continuing.')) return;",
    "  for (const el of controls) {",
    "    if (!visible(el)) { skipped++; continue; }",
    "    if (el.tagName === 'INPUT' && !['text','tel','url','search'].includes((el.type || 'text').toLowerCase())) { skipped++; continue; }",
    "    if (String(el.value || '').trim()) { skipped++; continue; }",
    "    const hints = hintsFor(el);",
    "    const key = Object.keys(aliases).find(k => aliases[k].some(alias => hints.some(h => h === normalize(alias) || h.includes(normalize(alias)))));",
    "    if (!key) { skipped++; continue; }",
    "    const value = String(answerMap[key] || '').trim();",
    "    if (!value || value.includes('[ADD VERIFIED INFORMATION')) { skipped++; continue; }",
    "    let nextValue = value;",
    "    if (el.tagName === 'SELECT') { const option = Array.from(el.options).find(o => normalize(o.textContent) === normalize(value) || normalize(o.value) === normalize(value)); if (!option) { skipped++; continue; } nextValue = option.value; }",
    "    const setter = Object.getOwnPropertyDescriptor(setterFor(el), 'value')?.set;",
    "    if (!setter) { skipped++; continue; }",
    "    setter.call(el, nextValue);",
    "    el.dispatchEvent(new Event('input', { bubbles: true }));",
    "    el.dispatchEvent(new Event('change', { bubbles: true }));",
    "    filled++;",
    "  }",
    "  const banner = document.createElement('div');",
    "  banner.textContent = 'SENSOTECH helper: filled ' + filled + ' blank field(s). ' + skipped + ' field(s) skipped. Review all answers; nothing was submitted.';",
    "  Object.assign(banner.style, { position: 'fixed', zIndex: '2147483647', right: '16px', bottom: '16px', maxWidth: '420px', padding: '14px 18px', background: '#14251a', color: '#eaf5e7', border: '1px solid #8bcf66', borderRadius: '12px', font: '13px sans-serif', boxShadow: '0 8px 32px #0008' });",
    "  document.body.appendChild(banner);",
    "  setTimeout(() => banner.remove(), 9000);",
    "})();"
  ].join("\n");
}

async function incrementWindowCounter(db, key, windowMs) {
  const now = Date.now();
  const row = await db.prepare(
    "INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1) " +
    "ON CONFLICT(key) DO UPDATE SET " +
    "count = CASE WHEN rate_limits.window_start <= ? THEN 1 ELSE rate_limits.count + 1 END, " +
    "window_start = CASE WHEN rate_limits.window_start <= ? THEN excluded.window_start ELSE rate_limits.window_start END " +
    "RETURNING count"
  ).bind(key, now, now - windowMs, now - windowMs).first();
  return Number(row?.count || 1);
}

function requestIp(request) {
  return request.headers.get("CF-Connecting-IP") || "unknown";
}

function deadlineIsValid(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

function safeFilename(value) {
  return String(value || "application-draft").replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60) || "application-draft";
}

async function apiRequest(request, env, url) {
  const db = env.DB;
  const path = url.pathname;
  const method = request.method.toUpperCase();
  const secret = env.SESSION_SECRET;
  if (!db) return json({ error: "D1 database binding is missing. Add a D1 binding named DB in Cloudflare Pages settings." }, 503);
  if (!secret) return json({ error: "SESSION_SECRET is not configured. Add it as a Cloudflare Pages secret and redeploy." }, 503);

  if (method !== "GET" && method !== "HEAD") {
    const origin = request.headers.get("Origin");
    if (origin && origin !== url.origin) return json({ error: "Cross-origin request rejected." }, 403);
  }

  if (path === "/api/status" && method === "GET") {
    const stored = await getSetting(db, "admin_password_hash");
    return json({
      setupRequired: !stored,
      authenticated: await readSession(request, secret),
      productName: "SENSOTECH Opportunity Hunter"
    });
  }

  if (path === "/api/setup" && method === "POST") {
    const attempts = await incrementWindowCounter(db, "auth:" + requestIp(request), AUTH_WINDOW_MS);
    if (attempts > 10) return json({ error: "Too many attempts. Try again after 15 minutes." }, 429);
    const body = await bodyJson(request);
    const expectedSetupToken = String(env.SETUP_TOKEN || "");
    if (!expectedSetupToken) return json({ error: "SETUP_TOKEN is not configured. Add it as a Cloudflare Pages secret before first-time setup." }, 503);
    if (!constantTimeTextEqual(body.setupToken, expectedSetupToken)) return json({ error: "Invalid one-time setup token." }, 403);
    const password = String(body.password || "");
    if (password.length < 12) return json({ error: "Password must contain at least 12 characters." }, 400);
    const hash = await passwordHash(password);
    const now = new Date().toISOString();
    const inserted = await db.prepare("INSERT OR IGNORE INTO settings (key,value,updated_at) VALUES ('admin_password_hash',?,?)")
      .bind(hash, now).run();
    if (inserted.meta?.changes === 0) return json({ error: "Admin already configured." }, 409);
    await db.prepare("DELETE FROM rate_limits WHERE key = ?").bind("auth:" + requestIp(request)).run();
    const token = await signSession(secret, { admin: true, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS });
    return json({ ok: true }, 201, { "Set-Cookie": sessionCookie(token) });
  }

  if (path === "/api/login" && method === "POST") {
    const key = "auth:" + requestIp(request);
    const attempts = await incrementWindowCounter(db, key, AUTH_WINDOW_MS);
    if (attempts > 10) return json({ error: "Too many attempts. Try again after 15 minutes." }, 429);
    const body = await bodyJson(request);
    const stored = await getSetting(db, "admin_password_hash");
    if (!stored || !(await verifyPassword(String(body.password || ""), stored))) {
      return json({ error: "Incorrect password." }, 401);
    }
    await db.prepare("DELETE FROM rate_limits WHERE key = ?").bind(key).run();
    const token = await signSession(secret, { admin: true, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS });
    return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(token) });
  }

  if (path === "/api/logout" && method === "POST") {
    return json({ ok: true }, 200, { "Set-Cookie": clearSessionCookie() });
  }

  const authenticated = await readSession(request, secret);
  if (!authenticated) return json({ error: "Authentication required." }, 401);

  if (path === "/api/dashboard" && method === "GET") {
    const profile = await getProfile(db);
    const [opportunities, verified, eligible, drafts, upcoming, recent, scan, confirmed] = await Promise.all([
      db.prepare("SELECT COUNT(*) AS n FROM opportunities").first(),
      db.prepare("SELECT COUNT(*) AS n FROM opportunities WHERE verification_status = 'verified'").first(),
      db.prepare("SELECT COUNT(*) AS n FROM opportunities WHERE eligibility_status = 'eligible'").first(),
      db.prepare("SELECT COUNT(*) AS n FROM applications WHERE status IN ('draft','ready_for_review')").first(),
      db.prepare("SELECT COUNT(*) AS n FROM opportunities WHERE deadline >= date('now')").first(),
      db.prepare("SELECT * FROM opportunities ORDER BY created_at DESC LIMIT 6").all(),
      db.prepare("SELECT * FROM scan_runs ORDER BY finished_at DESC LIMIT 1").first(),
      profileConfirmed(db)
    ]);
    return json({
      counts: {
        opportunities: opportunities?.n || 0, verified: verified?.n || 0, eligible: eligible?.n || 0,
        drafts: drafts?.n || 0, upcoming: upcoming?.n || 0
      },
      profileConfirmed: confirmed,
      latestScan: scan ? {
        started_at: scan.started_at, finished_at: scan.finished_at, feeds_checked: scan.feeds_checked,
        results_seen: scan.results_seen, added_count: scan.added_count, errors: JSON.parse(scan.errors_json || "[]")
      } : null,
      recent: (recent.results || []).map((row) => shapeOpportunity(row, profile))
    });
  }

  if (path === "/api/profile" && method === "GET") {
    return json({ profile: await getProfile(db), confirmed: await profileConfirmed(db) });
  }

  if (path === "/api/profile" && method === "PUT") {
    const body = await bodyJson(request);
    const incoming = body.profile;
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
      return json({ error: "Profile object required." }, 400);
    }
    const current = await getProfile(db);
    const profile = { ...current };
    for (const key of Object.keys(DEFAULT_PROFILE)) {
      if (typeof incoming[key] === "string") profile[key] = incoming[key].trim().slice(0, 8000);
    }
    if (!profile.organizationName || !profile.sectors || !profile.country) {
      return json({ error: "Organization, sectors and country are required." }, 400);
    }
    await setSetting(db, "organization_profile", JSON.stringify(profile));
    await setSetting(db, "profile_confirmed", "false");
    return json({ profile, confirmed: false });
  }

  if (path === "/api/profile/confirm" && method === "POST") {
    const body = await bodyJson(request);
    if (body.confirm !== true) return json({ error: "Explicit confirmation required." }, 400);
    const profile = await getProfile(db);
    const required = ["organizationName", "country", "sectors", "summary", "problem", "solution", "traction", "team"];
    const missing = required.filter((key) => !String(profile[key] || "").trim());
    if (missing.length) return json({ error: "Complete the core profile first.", missing }, 400);
    await setSetting(db, "profile_confirmed", "true");
    return json({ confirmed: true });
  }

  if (path === "/api/opportunities" && method === "GET") {
    const filter = String(url.searchParams.get("filter") || "all");
    let rows = await listOpportunities(db);
    if (filter === "verified") rows = rows.filter((row) => row.verification_status === "verified");
    if (filter === "unverified") rows = rows.filter((row) => row.verification_status === "unverified");
    if (filter === "eligible") rows = rows.filter((row) => row.eligibility_status === "eligible");
    if (filter === "upcoming") rows = rows.filter((row) => row.deadline && row.deadline >= new Date().toISOString().slice(0, 10));
    const profile = await getProfile(db);
    return json({ opportunities: rows.map((row) => shapeOpportunity(row, profile)) });
  }

  if (path === "/api/discover" && method === "POST") {
    const limit = await incrementWindowCounter(db, "discover:" + requestIp(request), DISCOVERY_WINDOW_MS);
    if (limit > 3) return json({ error: "Discovery limit reached. Try again in 10 minutes." }, 429);
    const scan = await discoverOpportunities();
    let added = 0;
    for (const item of scan.results) {
      const saved = await addOpportunity(db, item);
      if (saved) added += 1;
    }
    await db.prepare(
      "INSERT INTO scan_runs (id,started_at,finished_at,feeds_checked,results_seen,added_count,errors_json) VALUES (?,?,?,?,?,?,?)"
    ).bind(
      crypto.randomUUID(), scan.startedAt, scan.finishedAt, scan.feedsChecked, scan.resultsSeen, added, JSON.stringify(scan.errors)
    ).run();
    return json({
      feedsChecked: scan.feedsChecked, resultsSeen: scan.resultsSeen, addedCount: added,
      duplicateCount: Math.max(0, scan.resultsSeen - added), errors: scan.errors, finishedAt: scan.finishedAt,
      note: "Results are leads only; source, terms, deadline and eligibility remain unverified."
    });
  }

  if (path === "/api/opportunities" && method === "POST") {
    const body = await bodyJson(request);
    const title = String(body.title || "").trim();
    const source = String(body.url || "").trim();
    if (!title || !validHttpUrl(source)) return json({ error: "Valid title and http/https source URL required." }, 400);
    const opportunity = await addOpportunity(db, {
      title: title.slice(0, 500), description: String(body.description || "").slice(0, 5000),
      url: source, publisher: String(body.publisher || "Manually added").slice(0, 250),
      category: String(body.category || "Other").slice(0, 250), discovery_query: "Manual entry"
    });
    if (!opportunity) return json({ error: "This URL is already saved." }, 409);
    return json({ opportunity: shapeOpportunity(opportunity, await getProfile(db)) }, 201);
  }

  const opportunityMatch = path.match(/^\/api\/opportunities\/([^/]+)$/);
  if (opportunityMatch && method === "PATCH") {
    const id = decodeURIComponent(opportunityMatch[1]);
    const current = await getOpportunity(db, id);
    if (!current) return json({ error: "Opportunity not found." }, 404);
    const body = await bodyJson(request);
    const fields = {};
    for (const key of ["title", "description", "publisher", "category", "verification_note", "eligibility_note"]) {
      if (typeof body[key] === "string") fields[key] = body[key].trim().slice(0, key === "description" ? 5000 : 1000);
    }
    if (typeof body.url === "string") {
      if (!validHttpUrl(body.url)) return json({ error: "URL must use http or https." }, 400);
      fields.url = body.url;
    }
    if (body.deadline === null || body.deadline === "") fields.deadline = null;
    else if (typeof body.deadline === "string") {
      if (!deadlineIsValid(body.deadline)) return json({ error: "Deadline must use YYYY-MM-DD." }, 400);
      fields.deadline = body.deadline;
    }
    if (["unverified", "verified", "rejected"].includes(body.verification_status)) {
      fields.verification_status = body.verification_status;
      if (body.verification_status === "verified") {
        if (String(body.verification_note || "").trim().length < 12) {
          return json({ error: "Add at least 12 characters of official-source verification notes." }, 400);
        }
        fields.verified_at = new Date().toISOString();
      } else {
        fields.verified_at = null;
      }
    }
    if (["unknown", "eligible", "not_eligible", "needs_review"].includes(body.eligibility_status)) {
      fields.eligibility_status = body.eligibility_status;
    }
    if (fields.eligibility_status === "eligible" &&
        (fields.verification_status || current.verification_status) !== "verified") {
      return json({ error: "Verify the official source before marking eligibility." }, 400);
    }
    const updated = await updateOpportunity(db, id, fields);
    return json({ opportunity: shapeOpportunity(updated, await getProfile(db)) });
  }

  if (path === "/api/applications" && method === "GET") {
    const rows = await listApplications(db);
    return json({ applications: rows.map(shapeApplication) });
  }

  if (path === "/api/applications" && method === "POST") {
    const body = await bodyJson(request);
    const opportunity = await getOpportunity(db, String(body.opportunityId || ""));
    if (!opportunity) return json({ error: "Opportunity not found." }, 404);
    const application = await createApplication(db, opportunity.id, await getProfile(db));
    return json({ application: shapeApplication(application) }, 201);
  }

  const applicationMatch = path.match(/^\/api\/applications\/([^/]+)(?:\/(export|form-helper\.js))?$/);
  if (applicationMatch) {
    const id = decodeURIComponent(applicationMatch[1]);
    const action = applicationMatch[2] || "";
    const application = await getApplication(db, id);
    if (!application) return json({ error: "Application not found." }, 404);
    if (action === "export" && method === "GET") {
      const shaped = shapeApplication(application);
      const markdown = applicationMarkdown({
        title: shaped.title, opportunity_title: shaped.opportunityTitle,
        opportunity_url: shaped.opportunityUrl, status: shaped.status, answers: shaped.answers
      });
      return textResponse(markdown, 200, "text/markdown; charset=utf-8", {
        "Content-Disposition": 'attachment; filename="' + safeFilename(shaped.title) + '.md"'
      });
    }
    if (action === "form-helper.js" && method === "GET") {
      return textResponse(buildFormHelperScript(shapeApplication(application).answers), 200, "text/javascript; charset=utf-8", {
        "Content-Disposition": 'attachment; filename="sensotech-form-helper.js"'
      });
    }
    if (!action && method === "PATCH") {
      const body = await bodyJson(request);
      const allowed = ["draft", "ready_for_review", "approved_for_manual_submission", "archived"];
      if (body.status && !allowed.includes(body.status)) return json({ error: "Unsupported status." }, 400);
      if (body.status === "approved_for_manual_submission") {
        if (!(await profileConfirmed(db))) return json({ error: "Confirm the organization profile first." }, 400);
        if (application.verification_status !== "verified") return json({ error: "Verify the official source first." }, 400);
        if (application.eligibility_status !== "eligible") return json({ error: "Manually assess eligibility first." }, 400);
        const answers = body.answers || JSON.parse(application.answers_json);
        const missing = validateAnswers(answers);
        if (missing.length) return json({ error: "Complete all draft fields first.", missing }, 400);
        if (body.confirmApproval !== true) return json({ error: "Explicit approval confirmation required." }, 400);
      }
      const updated = await updateApplication(db, id, body, application);
      return json({ application: shapeApplication(updated), manualSubmissionOnly: true });
    }
  }

  if (path === "/api/resources" && method === "GET") return json({ resources: OFFICIAL_DIRECTORIES });
  if (path === "/api/meta" && method === "GET") {
    return json({ answerFields: ANSWER_FIELDS, profileConfirmed: await profileConfirmed(db) });
  }
  return json({ error: "API route not found." }, 404);
}

export async function handleRequest(request, env) {
  const url = new URL(request.url);
  if (url.pathname === "/healthz") return json({ ok: true, service: "sensotech-opportunity-hunter-cloudflare" });
  if (!url.pathname.startsWith("/api/")) return json({ error: "Not found." }, 404);
  try {
    return await apiRequest(request, env, url);
  } catch (error) {
    console.error("[SENSOTECH Opportunity Hunter]", error);
    return json({ error: "Server error. Check Cloudflare Pages Functions logs." }, 500);
  }
}

export async function onRequest(context) {
  return handleRequest(context.request, context.env);
}
