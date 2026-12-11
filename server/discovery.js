import { XMLParser } from "fast-xml-parser";
export const DISCOVERY_FEEDS=[
 {category:"Government startup programs",query:'site:startupindia.gov.in (challenge OR grant OR accelerator OR "call for applications")'},
 {category:"Atal Innovation Mission",query:"site:aim.gov.in (challenge OR grant OR startup OR innovation)"},
 {category:"Biotechnology and grants",query:"site:birac.nic.in (call OR grant OR BIG OR startup OR biotech)"},
 {category:"Science and technology grants",query:"site:dst.gov.in (startup OR innovation challenge OR grant OR fellowship)"},
 {category:"MeitY startup programs",query:"site:msh.meity.gov.in (TIDE OR challenge OR grant OR startup)"},
 {category:"Agriculture and AgriTech",query:"(AgriTech OR agriculture OR soil health) (startup challenge OR innovation grant OR competition OR incubator) India"},
 {category:"Student innovation",query:"India student innovation competition startup agriculture climate technology"}
];
const parser=new XMLParser({ignoreAttributes:false,attributeNamePrefix:"@_",removeNSPrefix:true,processEntities:true,trimValues:true});
const array=v=>v==null?[]:Array.isArray(v)?v:[v];
function txt(v){if(v==null)return "";if(typeof v==="string"||typeof v==="number")return String(v);if(typeof v==="object")return String(v["#text"]||v.value||"");return "";}
export function parseGoogleNewsFeed(xml,feed){
 const parsed=parser.parse(xml);
 return array(parsed?.rss?.channel?.item).map(i=>{
  const url=txt(i.link||i.guid);if(!/^https?:\/\//i.test(url))return null;
  const date=Date.parse(txt(i.pubDate));
  return {title:txt(i.title).slice(0,500)||"Untitled opportunity",description:txt(i.description).replace(/<[^>]*>/g," ").replace(/\s+/g," ").slice(0,3000),url,publisher:txt(i.source)||"Publisher not identified",category:feed.category,discovery_query:feed.query,published_at:Number.isFinite(date)?new Date(date).toISOString():null,deadline:null};
 }).filter(Boolean);
}
export async function discoverOpportunities(fetchImpl=fetch){
 const startedAt=new Date().toISOString();
 const settled=await Promise.allSettled(DISCOVERY_FEEDS.map(async feed=>{
  const url=`https://news.google.com/rss/search?q=${encodeURIComponent(feed.query)}&hl=en-IN&gl=IN&ceid=IN:en`;
  const r=await fetchImpl(url,{headers:{"User-Agent":"SENSOTECH-Opportunity-Hunter/1.0"},signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw new Error(`Feed HTTP ${r.status}`);
  return parseGoogleNewsFeed(await r.text(),feed);
 }));
 const results=[],errors=[];
 settled.forEach((r,i)=>r.status==="fulfilled"?results.push(...r.value):errors.push({category:DISCOVERY_FEEDS[i].category,message:String(r.reason?.message||r.reason).slice(0,240)}));
 const unique=[...new Map(results.map(x=>[x.url,x])).values()];
 return {startedAt,finishedAt:new Date().toISOString(),feedsChecked:DISCOVERY_FEEDS.length,resultsSeen:unique.length,errors,results:unique};
}
export const OFFICIAL_DIRECTORIES=[
 {name:"Startup India",type:"Startup programs and government initiatives",url:"https://www.startupindia.gov.in/"},
 {name:"Atal Innovation Mission",type:"Innovation challenges and incubation",url:"https://aim.gov.in/"},
 {name:"BIRAC",type:"Biotechnology innovation and funding calls",url:"https://birac.nic.in/"},
 {name:"Department of Science & Technology",type:"Science, technology and innovation programs",url:"https://dst.gov.in/"},
 {name:"MeitY Startup Hub",type:"Technology startup programs",url:"https://msh.meity.gov.in/"},
 {name:"Smart India Hackathon",type:"Student and innovation challenges",url:"https://www.sih.gov.in/"},
 {name:"Ministry of Agriculture & Farmers Welfare",type:"Agriculture initiatives and schemes",url:"https://agriwelfare.gov.in/"}
];
