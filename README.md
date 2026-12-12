# SENSOTECH Opportunity Hunter

A single-admin workspace to discover startup, AgriTech, climate-tech, student innovation, incubation and funding opportunities relevant to SENSOTECH, then prepare accurate application drafts.

## Cloudflare deployment (recommended)

The Cloudflare version uses:

- **Cloudflare Pages** for the public dashboard and Pages Functions API.
- **Cloudflare D1** for persistent profile, opportunity, scan and application data.
- **Web Crypto PBKDF2 + signed sessions** for the admin password and secure login cookie.
- **Google News RSS** for lead discovery when the admin clicks Find opportunities.

The Cloudflare deployment does not require a laptop, local Node.js installation, Express, or SQLite. The old server/ folder is retained as the original local MVP; Cloudflare Pages runs functions/ and serves public/.

### 1. Connect the GitHub repository to Cloudflare Pages

1. Open the Cloudflare Dashboard: https://dash.cloudflare.com/
2. Go to **Workers & Pages** → **Create application** → **Pages** → **Connect to Git**.
3. Connect GitHub and select sarvadnyaadhau-glitch/sensotech-opportunity-hunter.
4. For the first deployment, select the main production branch after the Cloudflare migration PR has been merged.
5. Framework preset: **None**.
6. Build command: leave blank.
7. Build output directory: public.
8. Root directory: / (repository root).
9. Save and deploy.

Cloudflare Pages detects the repository-level functions/ directory and deploys the API routes as Pages Functions. The static site is served from public/.

### 2. Create the D1 database

1. In Cloudflare, open **Storage & databases** → **D1 SQL Database** (or **Workers & Pages** → **D1**).
2. Create a database named senso-opportunity-hunter-db.
3. Open the database's **Console**.
4. Open schema.sql in this GitHub repository, copy the full file, paste it into the D1 Console, and run it.
5. Confirm the tables settings, opportunities, applications, scan_runs, and rate_limits exist.

### 3. Bind D1 to the Pages project

1. Open the new Pages project.
2. Go to **Settings** → **Bindings** → **Add** → **D1 database**.
3. Set **Variable name** to exactly DB.
4. Select senso-opportunity-hunter-db.
5. Save the binding.

### 4. Add the required secrets

1. In the Pages project, go to **Settings** → **Variables and Secrets**.
2. Keep the encrypted **secret** named SESSION_SECRET. It signs secure login sessions and is never entered into the website.
3. Add an encrypted **secret** named ACCESS_PIN with your chosen four-digit PIN. Keep the value private; do not commit it to the repository.
4. Add ACCESS_PIN to the **Production** environment. Add it to **Preview** only if you use preview deployments.
5. Remove the old SETUP_TOKEN secret; PIN-only login no longer uses it.
6. Save, then trigger a new production deployment so the binding and secrets are available to Functions.

### 5. Unlock the workspace

1. Open the deployed https://<project-name>.pages.dev URL.
2. Enter the four-digit access PIN that you configured in Cloudflare.
3. The server creates a secure, time-limited session. There is no admin-password creation screen or separate setup token.
4. Keep the PIN private. Anyone who knows it can access the workspace; use a longer PIN if the workspace contains sensitive opportunity or application data.
5. Complete the organization profile using only verifiable facts.

The dashboard is publicly reachable, but all saved profile, opportunity and application APIs require the admin session. Keep the repository free of passwords, secrets and private application documents.

### 6. Use the workspace

1. Select **Find opportunities** to search seven Google News RSS queries.
2. Treat every result as an unverified lead. Open the original program-owner website and verify the active call, deadline and applicant rules yourself.
3. Record source evidence and separately assess eligibility.
4. Prepare and edit application drafts. Missing facts stay as placeholders; the system does not invent traction, awards, metrics, team credentials or legal eligibility.
5. The form helper only fills matching blank fields after confirmation. It never submits forms.
6. Final applications must be reviewed and submitted by an authorized human. Follow any age, guardian, school, institutional or legal requirements.

### Important operational notes

- Discovery is **admin-triggered** in this version. Cloudflare Pages Functions do not run scheduled Cron jobs; a separate Cloudflare Worker with a Cron Trigger can be added later for automatic daily scans.
- RSS leads can be stale, duplicated, closed or point to news coverage rather than the official call. They are not funding recommendations.
- Fit percentages are keyword similarity, not AI eligibility decisions.
- Deadlines are never inferred from article text.
- Data is stored in D1, not in the browser or an ephemeral local filesystem.
- Back up the D1 database periodically before making major changes.
- Do not publicly share your access PIN or expose the session secret.

## Local development (optional; not required for deployment)

The original Express + SQLite MVP is retained in server/. It needs Node.js 20.11+ and npm:

~~~bash
cp .env.example .env
npm install
npm start
~~~

Then visit http://localhost:3000. To run the legacy test suite: npm test.

## Architecture

- public/ — static dashboard, styles, Cloudflare Pages headers and route configuration.
- functions/api/ — Cloudflare Pages API route.
- functions/_lib/worker.js — Cloudflare-compatible API, auth, RSS parsing, matching and application workflows.
- functions/healthz.js — deployment health check.
- schema.sql — one-time D1 schema.
- server/ — original local Express + SQLite implementation.
- tests/ — Node test suite for original utilities and Cloudflare-compatible helpers.

## Licensing

All rights reserved by the repository owner. This software is not legal, tax or funding advice.
