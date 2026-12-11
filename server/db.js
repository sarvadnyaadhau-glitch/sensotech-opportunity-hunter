import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
const dir=path.resolve(process.env.DATA_DIR||"./data"); fs.mkdirSync(dir,{recursive:true});
export const db=new Database(path.join(dir,"opportunity-hunter.sqlite"));
db.pragma("journal_mode = WAL"); db.pragma("foreign_keys = ON"); db.pragma("busy_timeout = 5000");
db.exec(`
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS opportunities(
 id TEXT PRIMARY KEY,title TEXT NOT NULL,description TEXT NOT NULL DEFAULT '',url TEXT NOT NULL UNIQUE,
 publisher TEXT NOT NULL DEFAULT '',category TEXT NOT NULL DEFAULT 'Other',discovery_query TEXT NOT NULL DEFAULT '',
 published_at TEXT,deadline TEXT,verification_status TEXT NOT NULL DEFAULT 'unverified',
 verification_note TEXT NOT NULL DEFAULT '',verified_at TEXT,eligibility_status TEXT NOT NULL DEFAULT 'unknown',
 eligibility_note TEXT NOT NULL DEFAULT '',created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS applications(
 id TEXT PRIMARY KEY,opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE RESTRICT,
 title TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'draft',answers_json TEXT NOT NULL,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS scan_runs(
 id TEXT PRIMARY KEY,started_at TEXT NOT NULL,finished_at TEXT NOT NULL,feeds_checked INTEGER NOT NULL,
 results_seen INTEGER NOT NULL,added_count INTEGER NOT NULL,errors_json TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_op_deadline ON opportunities(deadline);
CREATE INDEX IF NOT EXISTS idx_app_updated ON applications(updated_at DESC);
`);
const now=()=>new Date().toISOString();
export const DEFAULT_PROFILE={
 organizationName:"SENSOTECH",website:"https://sensotech1.pages.dev/",country:"India",location:"Maharashtra, India",
 sectors:"AgriTech, agriculture, soil intelligence, AI, IoT, climate-tech",stage:"Prototype / early-stage",
 summary:"An AI + IoT soil intelligence platform designed to help Indian farmers understand soil conditions and make more informed crop and nutrient decisions.",
 problem:"",solution:"",innovation:"",productStage:"Prototype / lab testing",traction:"",businessModel:"",impact:"",team:"",achievements:"",fundingUse:"",founderEligibilityNotes:""
};
export function getSetting(k,f=null){return db.prepare("SELECT value FROM settings WHERE key=?").get(k)?.value??f;}
export function setSetting(k,v){db.prepare(`INSERT INTO settings(key,value,updated_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at`).run(k,String(v),now());}
export function getProfile(){try{return {...DEFAULT_PROFILE,...JSON.parse(getSetting("organization_profile","{}"))};}catch{return {...DEFAULT_PROFILE};}}
export function saveProfile(p){setSetting("organization_profile",JSON.stringify(p));setSetting("profile_confirmed","false");return getProfile();}
export const isProfileConfirmed=()=>getSetting("profile_confirmed","false")==="true";
export function listOpportunities(){return db.prepare("SELECT * FROM opportunities ORDER BY COALESCE(deadline,'9999-12-31') ASC,created_at DESC").all();}
export const getOpportunity=id=>db.prepare("SELECT * FROM opportunities WHERE id=?").get(id)||null;
export function addOpportunity(x){
 const stamp=now(),id=randomUUID();
 const result=db.prepare(`INSERT OR IGNORE INTO opportunities(id,title,description,url,publisher,category,discovery_query,published_at,deadline,verification_status,verification_note,eligibility_status,eligibility_note,created_at,updated_at)
 VALUES(@id,@title,@description,@url,@publisher,@category,@discovery_query,@published_at,@deadline,'unverified','','unknown','',@created_at,@updated_at)`)
 .run({id,title:x.title,description:x.description||"",url:x.url,publisher:x.publisher||"",category:x.category||"Other",discovery_query:x.discovery_query||"",published_at:x.published_at||null,deadline:x.deadline||null,created_at:stamp,updated_at:stamp});
 return result.changes?getOpportunity(id):null;
}
export function updateOpportunity(id,p){
 const allowed=["title","description","url","publisher","category","deadline","verification_status","verification_note","verified_at","eligibility_status","eligibility_note"];
 const entries=Object.entries(p).filter(([k])=>allowed.includes(k));if(!entries.length)return getOpportunity(id);
 const vals=Object.fromEntries(entries);vals.id=id;vals.updated_at=now();
 db.prepare(`UPDATE opportunities SET ${entries.map(([k])=>`${k}=@${k}`).join(",")},updated_at=@updated_at WHERE id=@id`).run(vals);
 return getOpportunity(id);
}
export function createApplication(oid,answers){const stamp=now(),id=randomUUID();db.prepare("INSERT INTO applications VALUES(?,?,?,'draft',?,?,?)").run(id,oid,"Application draft",JSON.stringify(answers),stamp,stamp);return getApplication(id);}
export function getApplication(id){const r=db.prepare(`SELECT a.*,o.title opportunity_title,o.url opportunity_url,o.verification_status,o.eligibility_status FROM applications a JOIN opportunities o ON o.id=a.opportunity_id WHERE a.id=?`).get(id);return r?{...r,answers:JSON.parse(r.answers_json)}:null;}
export function listApplications(){return db.prepare(`SELECT a.*,o.title opportunity_title,o.url opportunity_url,o.verification_status,o.eligibility_status FROM applications a JOIN opportunities o ON o.id=a.opportunity_id ORDER BY a.updated_at DESC`).all().map(r=>({...r,answers:JSON.parse(r.answers_json)}));}
export function updateApplication(id,p){const c=getApplication(id);if(!c)return null;db.prepare("UPDATE applications SET title=?,status=?,answers_json=?,updated_at=? WHERE id=?").run(typeof p.title==="string"?p.title.slice(0,180):c.title,typeof p.status==="string"?p.status:c.status,JSON.stringify(p.answers&&typeof p.answers==="object"&&!Array.isArray(p.answers)?p.answers:c.answers),now(),id);return getApplication(id);}
export function recordScanRun(s){db.prepare("INSERT INTO scan_runs VALUES(?,?,?,?,?,?,?)").run(randomUUID(),s.startedAt,s.finishedAt,s.feedsChecked,s.resultsSeen,s.addedCount,JSON.stringify(s.errors));}
export function latestScan(){const r=db.prepare("SELECT * FROM scan_runs ORDER BY finished_at DESC LIMIT 1").get();return r?{...r,errors:JSON.parse(r.errors_json)}:null;}
export function dashboardCounts(){return {
 opportunities:db.prepare("SELECT COUNT(*) n FROM opportunities").get().n,
 verified:db.prepare("SELECT COUNT(*) n FROM opportunities WHERE verification_status='verified'").get().n,
 eligible:db.prepare("SELECT COUNT(*) n FROM opportunities WHERE eligibility_status='eligible'").get().n,
 drafts:db.prepare("SELECT COUNT(*) n FROM applications WHERE status IN ('draft','ready_for_review')").get().n,
 upcoming:db.prepare("SELECT COUNT(*) n FROM opportunities WHERE deadline>=date('now')").get().n};}
export const hasAdminPassword=()=>Boolean(getSetting("admin_password_hash"));
export const storeAdminPassword=h=>setSetting("admin_password_hash",h);
