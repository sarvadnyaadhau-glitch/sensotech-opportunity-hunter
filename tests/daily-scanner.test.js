import test from "node:test";
import assert from "node:assert/strict";
import { parseFeed, parseHtmlListing, runDailyScan } from "../workers/daily-scanner.js";

test("RSS parser extracts a relevant official lead without guessing a deadline", () => {
  const xml = '<?xml version="1.0"?><rss><channel><item><title><![CDATA[AgriTech soil innovation grant]]></title><link>https://pib.gov.in/PressReleasePage.aspx?PRID=123</link><description>Open call for soil intelligence startups</description><pubDate>Thu, 10 Dec 2026 10:00:00 GMT</pubDate><News:Source>Press Information Bureau</News:Source></item></channel></rss>';
  const source = {
    name: "Press Information Bureau",
    category: "Government startup programs",
    includePattern: /startup|grant|innovation|agri/i
  };
  const results = parseFeed(xml, source);
  assert.equal(results.length, 1);
  assert.equal(results[0].title, "AgriTech soil innovation grant");
  assert.equal(results[0].publisher, "Press Information Bureau");
  assert.equal(results[0].deadline, null);
  assert.equal(results[0].published_at, "2026-12-10T10:00:00.000Z");
});

test("RSS parser ignores irrelevant items and non-HTTP URLs", () => {
  const xml = "<rss><channel><item><title>Weather update</title><link>https://pib.gov.in/weather</link></item><item><title>Bad grant item</title><link>javascript:alert(1)</link></item></channel></rss>";
  const source = { category: "Test", name: "Test", includePattern: /grant/i };
  assert.deepEqual(parseFeed(xml, source), []);
});

test("BIRAC current-calls parser excludes the previous-calls section", () => {
  const html = [
    "<h2>Current Calls for Proposal</h2>",
    '<a href="/cfp.php/cfp_view.php?id=999">BIRAC Announces National Call for Proposal under BioNEST Scheme</a>',
    "<h2>Previous Calls</h2>",
    '<a href="/cfp.php/cfp_view.php?id=100">Old BIRAC Grant Call</a>'
  ].join("");
  const source = {
    name: "BIRAC Current Calls",
    category: "Biotechnology and grants",
    url: "https://www.birac.nic.in/cfp.php/howtoSubmitProposal.php",
    currentCallsOnly: true,
    includePattern: /call|proposal|grant|fellow|innovation|incubat|challenge|fund/i
  };
  const results = parseHtmlListing(html, source);
  assert.equal(results.length, 1);
  assert.equal(results[0].title, "BIRAC Announces National Call for Proposal under BioNEST Scheme");
  assert.equal(results[0].url, "https://www.birac.nic.in/cfp.php/cfp_view.php?id=999");
  assert.equal(results[0].deadline, null);
});

test("scheduled scan deduplicates URLs and records the scan in D1", async () => {
  const statements = [];
  const DB = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async run() {
              statements.push({ sql, values });
              return { meta: { changes: 1 } };
            }
          };
        }
      };
    }
  };
  const xml = "<rss><channel><item><title>Student AgriTech grant</title><link>https://example.org/opportunity</link><description>Student soil technology challenge</description><pubDate>Thu, 10 Dec 2026 10:00:00 GMT</pubDate><source>Example Publisher</source></item></channel></rss>";
  const report = await runDailyScan({ DB }, async () => new Response(xml, { status: 200 }));

  assert.equal(report.feedsChecked, 3);
  assert.equal(report.resultsSeen, 1);
  assert.equal(report.addedCount, 1);
  assert.equal(report.errors.length, 0);
  assert.equal(statements.filter(x => x.sql.startsWith("INSERT OR IGNORE")).length, 1);
  assert.ok(statements.some(x => x.sql.includes("INSERT INTO scan_runs")));
  assert.ok(statements.some(x => x.sql.includes("last_scheduled_scan")));
});