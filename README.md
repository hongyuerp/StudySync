# StudySync

Study group & session tracker for RP students. Built for the C270 DevOps Essentials midterm assessment.

> ⚠️ **Do not push directly to `main`.** Create a `feature/*` branch and open a Pull Request.

## Problem

RP students have no central platform for organising study groups. They rely on scattered messaging apps with no way to track sessions, find study partners, or measure study consistency.

## Solution

A single web app to form groups, schedule sessions, track attendance, and see study habits at a glance.

## How to run

No installation needed:

1. Clone the repo
2. Double-click `index.html`
3. That's it

## Team & Features

| Member | Feature              | File                    | Status |
|--------|----------------------|-------------------------|--------|
| Member 1 | Auth & Profiles      | `js/auth.js`            | ✅ Done (reference) |
| Member 2 | Group Management     | `js/groups.js`          | 🚧 To build |
| Member 3 | Session Scheduling   | `js/sessions.js`        | 🚧 To build |
| Member 4 | Attendance Tracking  | `js/attendance.js`      | 🚧 To build |
| Member 5 | Progress Dashboard   | `js/dashboard.js`       | 🚧 To build |

## Tech Stack

- **Frontend:** HTML, CSS, vanilla JavaScript (no frameworks)
- **Storage:** Browser localStorage (Phase 1a) via `js/db.js` abstraction layer
- **Charts:** Chart.js (loaded from CDN)
- **Version control:** GitHub with feature branches and Pull Requests

## Project Structure

```
studysync/
├── index.html              ← app shell (script tags loaded here)
├── css/
│   └── styles.css          ← shared design system
├── js/
│   ├── db.js               ← storage abstraction — DO NOT bypass
│   ├── auth.js             ← Member 1 (reference impl)
│   ├── groups.js           ← Member 2 (TODO)
│   ├── sessions.js         ← Member 3 (TODO)
│   ├── attendance.js       ← Member 4 (TODO)
│   ├── dashboard.js        ← Member 5 (TODO)
│   └── app.js              ← routing + sidebar (shared)
├── StudySync_Wireframes.html      ← design spec
├── StudySync_Team_Briefing.docx   ← what each member builds
└── README.md
```

## For Team Members

Before you code:
1. Read `StudySync_Team_Briefing.docx` — focus on Section 3 (your feature)
2. Open `StudySync_Wireframes.html` — look at your assigned screen
3. Look at `js/auth.js` — this is the reference pattern to follow

To build your feature:
1. Open your assigned file in `js/`
2. Read the TODO comments — they list the acceptance criteria
3. Follow the same IIFE + public API structure as `auth.js`
4. All data access goes through `DB.*` (never `localStorage.*` directly)

## Branching Strategy

- `main` — stable, demo-ready code only
- `feature/auth` (M1), `feature/groups` (M2), `feature/sessions` (M3), `feature/attendance` (M4), `feature/dashboard` (M5)
- All changes merged via Pull Request with ≥1 review

## Daily Workflow

```bash
# Start of day
git checkout main
git pull

# Work on your feature branch
git checkout -b feature/your-feature   # first time only
# ... edit your file ...

# End of day
git add .
git commit -m "feat(area): what you changed"
git push -u origin feature/your-feature

# Then open a PR on GitHub
```

## Phase 2 (planned)

- Migrate storage from localStorage → Supabase (cloud PostgreSQL)
- Dockerise the app
- GitHub Actions CI/CD pipeline
- Ansible automation
- Cloud deployment

## Run with Docker

### Using Docker Compose

```bash
docker compose up --build -d
```

Open **http://localhost:8081** in a browser.

Check the container status:

```bash
docker compose ps
```

View logs:

```bash
docker compose logs -f studysync
```

Stop the application:

```bash
docker compose down
```

### Using Docker directly

```bash
docker build -t studysync:1.0.0 .
docker run -d --name studysync -p 8081:80 --restart unless-stopped studysync:1.0.0
```

The application stores its current data in each user's browser `localStorage`. Recreating the container does not erase browser data. The external CDN libraries referenced by `index.html` still require internet access from the user's browser.
