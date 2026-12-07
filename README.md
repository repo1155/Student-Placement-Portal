# Pathway — Student Placement Portal

A responsive student-to-employer placement portal built with React, Express, and MongoDB. It includes role-based accounts, opportunity discovery, saved roles, application tracking, and employer applicant management.

## Features

- **Student accounts:** secure registration and sign-in, editable profile details, summary, skills, portfolio and LinkedIn links with profile-completeness guidance, shareable resume links or private PDF upload, searchable/filterable opportunities, saved roles and searches with optional matching-role email alerts, applications with an optional resume and cover note, and a timestamped application status timeline with optional status emails.
- **Employer accounts:** editable public company profiles with website, LinkedIn, industry and company size, role publishing and closing, searchable/status-filtered applicant lists with candidate profile links and resume downloads, status updates (submitted, in review, interview, offer, or not selected), and private applicant notes/tags.
- **Student practice:** newly generated, parameterized aptitude, logical reasoning, verbal ability, and programming fundamentals quizzes with topic focus, quick/standard/mock lengths, server-scored answers, explanations, and saved progress. Question prompts are fingerprinted per student to avoid repeats while eligible variations remain; answer keys remain server-side.
- **Platform basics:** server-side validation, HTTP-only JWT session cookies, password hashing, role checks, rate-limited authentication, security headers, CORS allow-list, responsive layout, keyboard-accessible navigation and dialogs, health endpoint, and MongoDB indexes.
- **Seed data:** fourteen sample opportunities for local evaluation. These are fictional sample listings and should be removed before public launch.

The feature set follows familiar career-marketplace conventions such as keyword/category/work-style discovery, saved searches/roles, application status visibility, and employer applicant workflows. Career-readiness content references [NACE's career readiness competencies](https://www.naceweb.org/career-readiness/competencies/career-readiness-defined).

## Run locally with Docker

Requirements: Docker Engine with Compose.

```sh
cp .env.example .env
# Replace JWT_SECRET and MONGO_ROOT_PASSWORD with unique values before use.
docker compose up --build
```

Open [http://localhost:8080](http://localhost:8080). Seed sample listings in a second terminal:

```sh
docker compose exec api node src/seed.js
```

Demo employer account: `demo@northstar.example` / `PlacementDemo2026!`. For a full walkthrough, register a student account and apply to one of the sample roles.

To stop the services, run `docker compose down`. Mongo data remains in the `mongo-data` volume.

## Run without Docker

Requirements: Node.js 20+, npm, and MongoDB.

```sh
cp backend/.env.example backend/.env
# Set a unique JWT_SECRET of at least 32 characters and your MongoDB connection string.
cd backend && npm install && npm run seed
```

In another terminal:

```sh
cd frontend && npm install && npm run dev
```

The Vite development server proxies `/api` to `http://localhost:5000`. Start the API in another terminal with `cd backend && npm run dev`. Open [http://localhost:5173](http://localhost:5173).

## Configuration

The API requires `MONGODB_URI` and `JWT_SECRET`. `CLIENT_ORIGIN` is the exact allowed frontend origin (a comma-separated list is supported for multiple trusted origins); `PORT` defaults to `5000`. Compose initializes MongoDB with root credentials from `.env` and connects the API to the MongoDB service over Docker's internal network. MongoDB's port is published on loopback for local tools. Set `MONGODB_URI` to a managed database connection string when deploying externally. URL-encode credentials embedded in MongoDB URIs. In production, set `NODE_ENV=production` so session cookies are marked `Secure`, terminate TLS in front of the API, and set `CLIENT_ORIGIN` to the deployed frontend origin.

Saved-search and application-status email notifications are optional. Set `SMTP_HOST`, `SMTP_PORT` (default `587`), `SMTP_SECURE` (`true` for implicit TLS), `SMTP_USER`/`SMTP_PASS` when authentication is required, and `SMTP_FROM` to a verified sender. Docker Compose passes these optional settings to the API. Saved searches and alert preferences work without SMTP, but no email is sent; API responses include `emailAlertsConfigured` and/or an `emailNotifications` result to make that explicit. Job publishing and application status updates remain successful if a notification cannot be delivered, and employers receive a delivery result.

Students may upload one active PDF resume (maximum 5 MB) from their profile, or use a shareable HTTP(S) resume link. Uploaded PDFs are stored as private MongoDB documents and are downloadable only by the owning student or the employer who received the application. File contents are checked for a PDF signature; the portal does not provide malware scanning, so configure an appropriate scanning and retention policy before production use. When an application uses an uploaded resume, the file is retained for that application even if the student later replaces or removes their profile copy.

For standalone hosting, set `VITE_API_URL` at frontend build time to the API origin. For the included Nginx deployment, the frontend and API share one origin and `/api` is proxied internally.

## Deploy with Vercel and Render

The `render.yaml` blueprint creates the Docker-based API service. In the Render dashboard, connect this repository as a Blueprint and provide `MONGODB_URI` for a reachable MongoDB database and `CLIENT_ORIGIN` set to the Vercel site origin. Render generates `JWT_SECRET` for the service.

Import the `frontend/` directory as the Vercel project root. The included `frontend/vercel.json` proxies `/api/*` through the Render service so browser requests and secure session cookies remain on the Vercel site origin. If Render assigns a different service hostname, update the API rewrite destination in `frontend/vercel.json` to that service's `/api/:path*` URL, then redeploy Vercel. The site includes a Pathway SVG favicon and displays its compass mark in the header.

## Frontend structure

- `frontend/src/components/` contains reusable site-wide UI such as buttons, dialogs, navigation, job cards, and status labels.
- `frontend/src/features/` groups product screens and forms by workflow: opportunity discovery, student applications, employer hiring, and authentication.
- `frontend/src/hooks/usePlacementPortal.js` owns shared portal state and API actions; `App.jsx` composes the screens and dialogs.

## Site routes

- `/` — discover and search opportunities.
- `/jobs/:id` — view a single opportunity.
- `/saved` — student shortlist (sign-in required).
- `/applications` — student application tracker (sign-in required).
- `/profile` — student profile, resume link or PDF upload, profile-completeness guidance, and saved searches (student sign-in required).
- `/practice` — timed skill practice, explanations, and progress history (student sign-in required).
- `/practice/quiz/:category/:mode/:topic?` — start a quick, standard, or mock timed practice set, optionally focused on one topic.
- `/practice/attempt/:id` — resume a timed attempt.
- `/practice/results/:id` — review a completed attempt and explanations.
- `/employer/listings` — employer listings and applicant management (employer sign-in required).
- `/employer/profile` — employer company profile (employer sign-in required).

The frontend supports direct links and browser back/forward navigation. The included Nginx config falls back to the app entry point for these routes.

The API is available on port `5000` during local development. Opening its root URL redirects to the configured frontend (`CLIENT_ORIGIN`); open the frontend on port `5173` or the Docker site on port `8080` to use the website.

## Production deployment checklist

The repository provides production builds and container images; a real launch still requires environment-specific operations:

- Use HTTPS, a strong unique secret from a secret manager, and production MongoDB credentials/network rules.
- Configure MongoDB backups, monitoring, alerting, and a tested restore process.
- Use a shared rate-limit store when running multiple API replicas; the included limiter uses the process-local default store.
- Add account recovery, moderation/reporting, privacy/retention policies, and an operational admin workflow before opening signups broadly.
- Configure and verify SMTP sender/delivery monitoring before enabling email alerts. The API reports delivery counts; email delivery is not guaranteed.
- Review resume-link handling and define an approved document storage/scanning provider before accepting uploaded files. The portal stores optional external resume links only.
- Replace/remove demo data and rotate all credentials before any public deployment.

## API overview

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Liveness check |
| `POST` | `/api/auth/register` | Public | Create student/employer account |
| `POST` | `/api/auth/login` | Public | Start session |
| `POST` | `/api/auth/logout` | Public | End session |
| `GET` | `/api/auth/me` | Signed in | Current account |
| `PATCH` | `/api/auth/me` | Student or employer | Update student profile/resume link or employer and public company profile |
| `POST`, `GET`, `DELETE` | `/api/auth/me/resume` | Student | Upload (multipart field `resume`), download, or remove the private PDF resume (max 5 MB) |
| `GET` | `/api/jobs` | Public | Search/filter open opportunities (`page`, `limit`, `search`, `category`, `workMode`, `type`, `location`, `sort=recent`) |
| `GET` | `/api/jobs/:id` | Public | Opportunity details |
| `POST` | `/api/jobs` | Employer | Publish opportunity |
| `GET` | `/api/jobs/mine` | Employer | Own listings |
| `PATCH` | `/api/jobs/:id/status` | Employer | Open or close listing |
| `GET` | `/api/jobs/:id/applications` | Listing owner | View applicants |
| `POST` | `/api/applications/jobs/:jobId/applications` | Student | Apply once to an open opportunity |
| `GET` | `/api/applications/mine` | Student | Track submitted applications |
| `GET` | `/api/applications/:id/resume` | Application's listing owner | Download the PDF attached to an application |
| `PATCH` | `/api/applications/:id/status` | Listing owner | Update status and optionally employer-only note/tags |
| `PATCH` | `/api/applications/:id/management` | Listing owner | Save employer-only applicant note/tags without changing status |
| `GET`, `POST`, `DELETE` | `/api/saved`, `/api/saved/:jobId` | Student | List, save, and unsave opportunities |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/saved-searches`, `/api/saved-searches/:id` | Student | Manage search criteria and toggle email alerts |
| `GET` | `/api/practice/categories` | Public | List original practice tracks, focus topics, and quiz modes |
| `POST` | `/api/practice/attempts` | Student | Start a quick (5), standard (10), or mock (15) timed quiz; optional `topic` |
| `GET` | `/api/practice/attempts/mine` | Student | Review practice history |
| `GET` | `/api/practice/attempts/:id` | Attempt owner | Resume a quiz or review its result |
| `POST` | `/api/practice/attempts/:id/submit` | Attempt owner | Score a quiz and return explanations |

## Checks

```sh
cd backend && npm test
cd frontend && npm test && npm run build
```
