import test from "node:test";
import assert from "node:assert/strict";
import {
  scoreOpportunity,
  createDraftAnswers,
  validateAnswers,
  parseGoogleNewsFeed,
  buildFormHelperScript,
  handleRequest
} from "../functions/_lib/worker.js";

test("topic score explains matches but never confirms eligibility", () => {
  const result = scoreOpportunity(
    { title: "AgriTech soil innovation challenge", description: "AI for agriculture" },
    { sectors: "AgriTech soil intelligence AI IoT", summary: "soil testing" }
  );
  assert.ok(result.score > 0);
  assert.ok(result.matchedTerms.includes("agritech"));
  assert.match(result.reasons.at(-1), /does not confirm eligibility/i);
});

test("draft marks missing information instead of inventing it", () => {
  const answers = createDraftAnswers({ summary: "SENSOTECH overview", problem: "" });
  assert.equal(answers.organization, "SENSOTECH overview");
  assert.match(answers.problem, /ADD VERIFIED INFORMATION/);
  assert.ok(validateAnswers(answers).includes("Problem statement"));
});

test("RSS parser does not guess a deadline", () => {
  const xml = '<?xml version="1.0"?><rss><channel><item><title>AgriTech innovation grant</title><link>https://news.google.com/rss/articles/example</link><description>Open call for agriculture startups</description><pubDate>Thu, 10 Dec 2026 10:00:00 GMT</pubDate><source>Example Publisher</source></item></channel></rss>';
  const feed = { category: "Test feed", query: "AgriTech grant" };
  const rows = parseGoogleNewsFeed(xml, feed);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].deadline, null);
  assert.equal(rows[0].publisher, "Example Publisher");
  assert.equal(rows[0].published_at, "2026-12-10T10:00:00.000Z");
});

test("form helper requires confirmation and contains no submit operation", () => {
  const script = buildFormHelperScript({ problem: "Verified problem statement" });
  assert.match(script, /window\.confirm/);
  assert.match(script, /Verified problem statement/);
  assert.doesNotMatch(script, /\.submit\s*\(/);
  assert.match(script, /nothing was submitted/);
});

test("Cloudflare health endpoint responds without a database binding", async () => {
  const response = await handleRequest(new Request("https://hunter.example/healthz"), {});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    ok: true,
    service: "sensotech-opportunity-hunter-cloudflare"
  });
});
