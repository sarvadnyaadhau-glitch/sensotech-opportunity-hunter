export const ANSWER_FIELDS=[
 {key:"organization",label:"Organization overview",profileKey:"summary"},
 {key:"problem",label:"Problem statement",profileKey:"problem"},
 {key:"solution",label:"Solution and product",profileKey:"solution"},
 {key:"innovation",label:"Innovation / differentiation",profileKey:"innovation"},
 {key:"productStage",label:"Product stage",profileKey:"productStage"},
 {key:"traction",label:"Traction and validation",profileKey:"traction"},
 {key:"businessModel",label:"Business model",profileKey:"businessModel"},
 {key:"impact",label:"Expected impact",profileKey:"impact"},
 {key:"team",label:"Team capability",profileKey:"team"},
 {key:"achievements",label:"Awards and achievements",profileKey:"achievements"},
 {key:"fundingUse",label:"How the support will be used",profileKey:"fundingUse"},
 {key:"founderEligibilityNotes",label:"Founder / applicant eligibility notes",profileKey:"founderEligibilityNotes"}
];
export function createDraftAnswers(p){const a={};for(const f of ANSWER_FIELDS)a[f.key]=String(p?.[f.profileKey]||"").trim()||"[ADD VERIFIED INFORMATION — this field is intentionally blank.]";return a;}
export function validateAnswers(a){return ANSWER_FIELDS.filter(f=>{const v=String(a?.[f.key]||"").trim();return !v||v.includes("[ADD VERIFIED INFORMATION");}).map(f=>f.label);}
export function applicationMarkdown(a){const out=[`# ${a.title}`,"",`**Opportunity:** ${a.opportunity_title}`,`**Source:** ${a.opportunity_url}`,`**Status:** ${a.status}`,"","> Draft only. Verify every statement and adapt it to official application questions.",""];for(const f of ANSWER_FIELDS)out.push(`## ${f.label}`,"",String(a.answers?.[f.key]||""),"");out.push("---","Prepared with SENSOTECH Opportunity Hunter. Not submitted automatically.");return out.join("\n");}
