import test from "node:test";
import assert from "node:assert/strict";
import { parseFeed } from "../workers/daily-scanner.js";

test("daily scanner RSS parser extracts a lead without guessing a deadline", () => {
  const xml = '<?xml version="1.0"?><rss><channel><item><title><![CDATA[AgriTech soil innovation grant]]></title><link>https://news.google.com/rss/articles/example</link><description>Open call for soil intelligence startups</description><pubDate>Thu, 10 Dec 2026 10:00:00 GMT</pubDate><source>Example Publisher</source></item></channel></rss>';
  const feed = { category: "Test feed", query: "AgriTech soil grant" };
  const results = parseFeed(xml, feed);
  assert.equal(results.length, 1);
  assert.equal(results[0].title, "AgriTech soil innovation grant");
  assert.equal(results[0].publisher, "Example Publisher");
  assert.equal(results[0].deadline, null);
  assert.equal(results[0].published_at, "2026-12-10T10:00:00.000Z");
});

test("daily scanner ignores items without an HTTP source URL", () => {
  const xml = "<rss><channel><item><title>Bad item</title><link>javascript:alert(1)</link></item></channel></rss>";
  assert.deepEqual(parseFeed(xml, { category: "Test", query: "test" }), []);
});
