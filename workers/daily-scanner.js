const DISCOVERY_FEEDS = [
  { category: "Government startup programs", query: 'site:startupindia.gov.in (challenge OR grant OR accelerator OR "call for applications")' },
  { category: "Atal Innovation Mission", query: "site:aim.gov.in (challenge OR grant OR startup OR innovation)" },
  { category: "Biotechnology and grants", query: "site:birac.nic.in (call OR grant OR BIG OR startup OR biotech)" },
  { category: "Science and technology grants", query: "site:dst.gov.in (startup OR innovation challenge OR grant OR fellowship)" },
  { category: "MeitY startup programs", query: "site:msh.meity.gov.in (TIDE OR challenge OR grant OR startup)" },
  { category: "Agriculture and AgriTech", query: "(AgriTech OR agriculture OR soil health) (startup challenge OR innovation grant OR competition OR incubator) India" },
  { category: "Student innovation", query: "India student innovation competition startup agriculture climate technology" }
];

function decodeXml(value) {
  return String(value || "")
    .replace(/<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\\s+/g, " ").trim();
}

function xmlField(xml, name) {
  const match = xml.match(new RegExp("<" + name + "(?:\\\\s[^>]*)?>([\\\\s\\\\S]*?)</" + name + "\\\\s*>", "i"));
  return match ? decodeXml(match[1]) : "";
}

export function parseFeed(xml, feed) {
  const blocks = String(xml || "").match(/<item(?:\\s[^>]*)?>[\\s\\S]*?<\\/item\\s*>/gi) || [];
  return blocks.map((block) => {
    const url = xmlField(block, "link") || xmlField(block, "guid");
    if (!/^https?:\\/\\//i.test(url)) return null;
    const parsedDate = Date.parse(xmlField(block, "pubDate"));
    return {
      title: xmlField(block, "title").slice(0, 500) || "Untitled opportunity",
      description: xmlField(block, "description").slice(0, 3000),
      url,
      publisher: xmlField(block, "source") || "Publisher not identified",
      category: feed.category,
      discovery_query: feed.query,
      published_at: Number.isFinite(parsedDate) ? new Date(parsedDate).toISOString() : null,
      deadline: null
    };
  }).filter(Boolean);
}

export async function runDailyScan(env, fetchImpl = fetch) {
  if (!env?.DB) throw new Error("D1 binding DB is missing from the daily scanner Worker.");
  const startedAt = new Date().toISOString();
  const settled = await Promise.allSettled(DISCOVERY_FEEDS.map(async (feed) => {
    const feedUrl = "https://news.google.com/rss/search?q=" + encodeURIComponent(feed.query) + "&hl=en-IN&gl=IN&ceid=IN:en";
    const response = await fetchImpl(feedUrl, {
      headers: { "User-Agent": "SENSOTECH-Opportunity-Hunter-Daily-Scanner/1.0" }
    });
    if (!response.ok) throw new Error("Feed HTTP " + response.status);
    return parseFeed(await response.text(), feed);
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
    startedAt, finishedAt, feedsChecked: DISCOVERY_FEEDS.length,
    resultsSeen: unique.length, addedCount: added,
    duplicateCount: Math.max(0, unique.length - added), errors,
    note: "Scheduled RSS discovery only. Every lead remains unverified; deadlines and eligibility are never inferred."
  };

  await env.DB.prepare(
    "INSERT INTO scan_runs (id,started_at,finished_at,feeds_checked,results_seen,added_count,errors_json) VALUES (?,?,?,?,?,?,?)"
  ).bind(
    crypto.randomUUID(), startedAt, finishedAt, DISCOVERY_FEEDS.length,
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
