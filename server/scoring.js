const STOP=new Set(["with","from","that","this","your","their","about","into","will","have","has","for","and","the","are","you","our","startup","startups","india","program","programs","call","applications","apply","open","now","2026"]);
function tokens(v){return String(v||"").toLowerCase().replace(/[^a-z0-9+.-]+/g," ").split(/\s+/).filter(w=>w.length>=3&&!STOP.has(w));}
/** Keyword similarity only; never legal, age, founder or program eligibility. */
export function scoreOpportunity(o,p){
 const terms=[...new Set(tokens([p?.sectors,p?.summary,p?.problem,p?.solution,p?.innovation,p?.productStage].filter(Boolean).join(" ")))];
 const hay=[o?.title,o?.description,o?.category,o?.publisher,o?.discovery_query].filter(Boolean).join(" ").toLowerCase();
 const matched=terms.filter(t=>hay.includes(t));
 const score=Math.min(100,Math.round(matched.length/Math.max(5,Math.min(terms.length,12))*100));
 return {score,matchedTerms:matched,reasons:[...matched.slice(0,8).map(t=>`Topic match: ${t}`),"Similarity only; this does not confirm eligibility or an open deadline."]};
}
