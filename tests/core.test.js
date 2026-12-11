import test from "node:test";
import assert from "node:assert/strict";
import {scoreOpportunity} from "../server/scoring.js";
import {createDraftAnswers,validateAnswers} from "../server/templates.js";
import {parseGoogleNewsFeed,DISCOVERY_FEEDS} from "../server/discovery.js";
test("topic score explains matches but never confirms eligibility",()=>{const r=scoreOpportunity({title:"AgriTech soil innovation challenge",description:"AI for agriculture"},{sectors:"AgriTech soil intelligence AI IoT",summary:"soil testing"});assert.ok(r.score>0);assert.ok(r.matchedTerms.includes("agritech"));assert.match(r.reasons.at(-1),/does not confirm eligibility/i);});
test("draft marks missing information rather than inventing it",()=>{const a=createDraftAnswers({summary:"SENSOTECH overview",problem:""});assert.equal(a.organization,"SENSOTECH overview");assert.match(a.problem,/ADD VERIFIED INFORMATION/);assert.ok(validateAnswers(a).includes("Problem statement"));});
test("RSS parser never guesses deadline",()=>{const xml='<?xml version="1.0"?><rss><channel><item><title>AgriTech innovation grant</title><link>https://news.google.com/rss/articles/example</link><description>Open call for agriculture startups</description><pubDate>Thu, 10 Dec 2026 10:00:00 GMT</pubDate><source>Example Publisher</source></item></channel></rss>';const r=parseGoogleNewsFeed(xml,DISCOVERY_FEEDS[0]);assert.equal(r.length,1);assert.equal(r[0].deadline,null);assert.equal(r[0].publisher,"Example Publisher");});

import {buildFormHelperScript} from "../server/form-helper.js";
test("form helper requires confirmation and contains no submit action",()=>{
 const script=buildFormHelperScript({problem:"Verified problem statement"});
 assert.match(script,/window.confirm/);
 assert.match(script,/Verified problem statement/);
 assert.doesNotMatch(script,/\.submit\s*\(/);
 assert.match(script,/nothing was submitted/);
});
