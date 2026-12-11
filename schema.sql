-- SENSOTECH Opportunity Hunter — Cloudflare D1 schema
-- Run this complete file once in the D1 Console before using the Pages app.
-- D1 enforces foreign-key constraints by default.

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS opportunities (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL UNIQUE,
  publisher TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Other',
  discovery_query TEXT NOT NULL DEFAULT '',
  published_at TEXT,
  deadline TEXT,
  verification_status TEXT NOT NULL DEFAULT 'unverified',
  verification_note TEXT NOT NULL DEFAULT '',
  verified_at TEXT,
  eligibility_status TEXT NOT NULL DEFAULT 'unknown',
  eligibility_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  opportunity_id TEXT NOT NULL REFERENCES opportunities(id) ON DELETE RESTRICT,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  answers_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS scan_runs (
  id TEXT PRIMARY KEY,
  started_at TEXT NOT NULL,
  finished_at TEXT NOT NULL,
  feeds_checked INTEGER NOT NULL,
  results_seen INTEGER NOT NULL,
  added_count INTEGER NOT NULL,
  errors_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_opportunities_deadline ON opportunities(deadline);
CREATE INDEX IF NOT EXISTS idx_applications_updated ON applications(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_opportunities_created ON opportunities(created_at DESC);
