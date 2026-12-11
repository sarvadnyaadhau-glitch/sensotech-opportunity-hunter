# SENSOTECH Opportunity Hunter

A standalone single-admin workspace to discover startup, AgriTech, climate-tech, student innovation, incubation and funding opportunities relevant to SENSOTECH, then prepare accurate application drafts.

## Included

- **Opportunity discovery:** searches seven Google News RSS queries, including targeted searches of Startup India, Atal Innovation Mission, BIRAC, DST and MeitY Startup Hub domains.
- **Official directories:** direct links to government and program-owner websites.
- **Explainable topic matching:** keyword similarity against the editable SENSOTECH profile, with matched terms. This is not an eligibility prediction.
- **Verification workflow:** manually record the official source checked, eligibility assessment, evidence notes and verified deadline.
- **Application drafts:** creates editable answers from the organization profile and marks missing facts with explicit placeholders.
- **Export:** download an application draft as Markdown.
- **Assisted form filling:** copy a one-time browser helper from a draft; on the official form, run it manually in the browser console. It fills only matching blank text fields, skips personal/contact and non-text controls, asks for confirmation, and never submits.
- **Approval gate:** requires a confirmed profile, verified official source, separately assessed eligibility and complete answers before an internal “approved for manual submission” state.
- **Single-admin protection:** first-run password setup, scrypt password hashing, signed HTTP-only session cookie, login rate limiting and security headers.
- **Local-first data:** SQLite database in the configured data directory; database files and secrets are excluded from Git.

## Important limits

1. Discovery results are leads, not verified open competitions. They can be stale, duplicated, closed, or link to a news report rather than the original call.
2. A topic-match percentage is keyword similarity only. It does not establish age, founder, entity, geography, stage, legal or program eligibility.
3. Deadlines are never guessed. Enter a deadline only after checking the current official call document.
4. The starter profile contains a short project description only. Add facts you can substantiate. Never inflate traction or claim unearned awards, revenue, farmer impact, testing results or team credentials.
5. This application prepares drafts; it does not log in to third-party portals, bypass OTP/CAPTCHA, sign declarations or submit applications. Final external submission must be completed by an authorized human.
6. Review program-specific age, applicant, entity, incorporation, geography, IP, team and funding rules. Obtain any required guardian, school, institution or legal sign-off before applying.

## Requirements

- Node.js 20.11+ (Node 22 LTS recommended)
- npm

## Run locally

Clone this repository, enter its directory, and copy the environment example:

~~~bash
git clone https://github.com/sarvadnyaadhau-glitch/sensotech-opportunity-hunter.git
cd sensotech-opportunity-hunter
cp .env.example .env
~~~

Edit the environment file and set a long random SESSION_SECRET. Then run:

~~~bash
npm install
npm start
~~~

Open http://localhost:3000 and create a strong admin password (minimum 12 characters). The app creates the SQLite database in the data directory automatically.

For automatic restart while developing:

~~~bash
npm run dev
~~~

Run automated tests:

~~~bash
npm test
~~~

## Configuration

| Variable | Purpose | Default |
|---|---|---|
| PORT | HTTP port | 3000 |
| NODE_ENV | Set to production on deployment | development |
| SESSION_SECRET | Cookie signing key; required in production | Random ephemeral local key |
| DATA_DIR | Directory for SQLite database | ./data |

**Deployment storage:** mount a persistent volume at DATA_DIR. An ephemeral container filesystem can lose the SQLite database on redeploy or restart. Back up the database securely. Never put environment files, database files, passwords or private application documents in Git.

## Workflow

1. Unlock the admin workspace.
2. Complete the SENSOTECH organization profile using substantiated facts.
3. Run Find opportunities. Results are saved as unverified leads.
4. Open each source and verify the original announcement, publication date, open/closed status, call document and deadline.
5. Record evidence in Review / verify. Assess eligibility separately; the app intentionally does not decide age, founder or entity eligibility.
6. Create an application draft. Replace every placeholder and adapt the answers to the exact program questions and word limits.
7. Confirm the organization profile, verify the opportunity and mark eligibility only after checking the official rules.
8. Optionally copy the form helper, open the official form, paste it into the browser DevTools Console and run it after reviewing the target page. The helper may miss custom/dynamic fields; manually check every field.
9. Approve the draft for manual submission, then review and submit the official portal yourself. Keep the acknowledgement/receipt separately.

## API overview

All endpoints except health, status, setup and login require the admin session.

- GET /healthz
- GET /api/status
- POST /api/setup, POST /api/login, POST /api/logout
- GET /api/dashboard
- GET /api/profile, PUT /api/profile, POST /api/profile/confirm
- GET /api/opportunities, POST /api/opportunities, POST /api/discover, PATCH /api/opportunities/:id
- GET /api/applications, POST /api/applications, PATCH /api/applications/:id, GET /api/applications/:id/export, GET /api/applications/:id/form-helper.js
- GET /api/resources, GET /api/meta

## Stack

Node.js, Express, SQLite via better-sqlite3, Google News RSS discovery, vanilla JavaScript, HTML and CSS. No paid AI API key is required for the current version.

## License

All rights reserved by the repository owner. This software is not legal, tax or funding advice.
