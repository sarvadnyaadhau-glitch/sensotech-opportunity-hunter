const OPPORTUNITY_KEYWORDS = /startup|entrepreneur|grant|funding|innovation|agri|agriculture|soil|incubat|challenge|call for proposal|call for application|fellowship|msme|research|technology|seed support|prize|award/i;

const DISCOVERY_SOURCES = [
  {
    name: "Press Information Bureau",
    category: "Government startup programs",
    kind: "rss",
    url: "https://pib.gov.in/RssMain.aspx?ModId=6&Lang=1&Regid=1",
    includePattern: OPPORTUNITY_KEYWORDS
  },
  {
    name: "BIRAC Current Calls",
    category: "Biotechnology and grants",
    kind: "html",
    currentCallsOnly: true,
    url: "https://www.birac.nic.in/cfp.php/howtoSubmitProposal.php",
    includePattern: /call|proposal|grant|fellow|innovation|incubat|challenge|fund/i
  },
  {
    name: "DST Call for Proposals",
    category: "Science and technology grants",
    kind: "html",
    url: "https://www.dst.gov.in/offerings/call-for-proposals",
    includePattern: /call|proposal|grant|fellow|innovation|incubat|challenge|fund|research/i
  }
];

function decodeText(value) {
  return String(value || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, " ").trim();
}

function xmlField(xml, name) {
  const match = xml.match(new RegExp("<(?:[\\w.-]+:)?" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?" + name + "\\s*>", "i"));
  return match ? decodeText(match[1]) : "";
}

export function parseFeed(xml, source) {
  const blocks = String(xml || "").match(/<item(?:\s[^>]*)?>[\s\S]*?<\/item\s*>/gi) || [];
  return blocks.map((block) => {
    const title = xmlField(block, "title").slice(0, 500) || "Untitled opportunity";
    const description = xmlField(block, "description").slice(0, 3000);
    if (source.includePattern && !source.includePattern.test(title + " " + description)) return null;

    const url = xmlField(block, "link") || xmlField(block, "guid");
    if (!/^https?:\/\//i.test(url)) return null;

    const parsedDate = Date.parse(xmlField(block, "pubDate"));
    return {
      title,
      description,
      url,
      publisher: xmlField(block, "source") || source.name || "Publisher not identified",
      category: source.category,
      discovery_query: source.name,
      published_at: Number.isFinite(parsedDate) ? new Date(parsedDate).toISOString() : null,
      deadline: null
    };
  }).filter(Boolean);
}

export function parseHtmlListing(html, source) {
  let content = String(html || "");
  if (source.currentCallsOnly) {
    const currentStart = content.search(/Current Calls for Proposal/i);
    if (currentStart >= 0) {
      content = content.slice(currentStart);
      const previousStart = content.search(/Previous Calls/i);
      if (previousStart >= 0) content = content.slice(0, previousStart);
    }
  }

  const results = [];
  const anchorPattern = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchorPattern.exec(content)) !== null) {
    const hrefMatch = match[1].match(/\bhref\s*=\s*(["'])(.*?)\1/i);
    if (!hrefMatch) continue;

    const title = decodeText(match[2]).slice(0, 500);
    if (title.length < 8 || (source.includePattern && !source.includePattern.test(title))) continue;

    let url;
    try {
      url = new URL(hrefMatch[2], source.url).href;
    } catch {
      continue;
    }
    if (!/^https?:\/\//i.test(url)) continue;

    results.push({
      title,
      description: "",
      url,
      publisher: source.name,
      category: source.category,
      discovery_query: source.name,
      published_at: null,
      deadline: null
    });
  }
  return results;
}

export async function runDailyScan(env, fetchImpl = fetch) {
  if (!env?.DB) throw new Error("D1 binding DB is missing from the daily scanner Worker.");

  const startedAt = new Date().toISOString();
  const results = [];
  const errors = [];

  // Fetch official sources sequentially to avoid bursts against government websites.
  for (const source of DISCOVERY_SOURCES) {
    try {
      const response = await fetchImpl(source.url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; SENSOTECH-Opportunity-Scanner/1.0)",
          "Accept": source.kind === "rss" ? "application/rss+xml, application/xml, text/xml, */*" : "text/html,application/xhtml+xml"
        }
      });
      if (!response.ok) throw new Error("Source HTTP " + response.status);

      const body = await response.text();
      const found = source.kind === "rss"
        ? parseFeed(body, source)
        : parseHtmlListing(body, source);
      results.push(...found);
    } catch (error) {
      errors.push({
        category: source.category,
        source: source.name,
        message: String(error?.message || error).slice(0, 240)
      });
    }
  }

  const unique = [...new Map(results.map((item) => [item.url, item])).values()];
  const finishedAt = new Date().toISOString();
  let added = 0;

  for (const item of unique) {
    const result = await env.DB.prepare(
      "INSERT OR IGNORE INTO opportunities (id,title,description,url,publisher,category,discovery_query,published_at,deadline,verification_status,verification_note,eligibility_status,eligibility_note,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,'unverified','','unknown','',?,?)"
    ).bind(
      crypto.randomUUID(), item.title, item.description || "", item.url, item.publisher || "",
      item.category || "Other", item.discovery_query || "", item.published_at || null, null,
      finishedAt, finishedAt
    ).run();
    if (Number(result?.meta?.changes || 0) > 0) added += 1;
  }

  const report = {
    startedAt,
    finishedAt,
    feedsChecked: DISCOVERY_SOURCES.length,
    resultsSeen: unique.length,
    addedCount: added,
    duplicateCount: Math.max(0, unique.length - added),
    errors,
    note: "Official-source discovery only. Leads remain unverified; deadlines and eligibility are never inferred."
  };

  await env.DB.prepare(
    "INSERT INTO scan_runs (id,started_at,finished_at,feeds_checked,results_seen,added_count,errors_json) VALUES (?,?,?,?,?,?,?)"
  ).bind(
    crypto.randomUUID(), startedAt, finishedAt, DISCOVERY_SOURCES.length,
    unique.length, added, JSON.stringify(errors)
  ).run();

  await env.DB.prepare(
    "INSERT INTO settings (key,value,updated_at) VALUES ('last_scheduled_scan',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at"
  ).bind(JSON.stringify(report), finishedAt).run();

  console.log("[SENSOTECH daily scan]", JSON.stringify(report));
  return report;
}

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(runDailyScan(env).catch((error) => {
      console.error("[SENSOTECH daily scan failed]", error);
    }));
  },

  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/healthz") {
      return Response.json({ ok: true, service: "sensotech-opportunity-daily-scanner" });
    }
    return new Response("Not found", { status: 404 });
  }
};