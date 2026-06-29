# StudySync — C270 Phase 1 Prototype

Study group & session tracker built for the C270 DevOps Essentials midterm assessment.

## Problem

RP students struggle to organise study groups effectively. They rely on scattered messaging apps with no central platform, no way to find study partners, no session tracking, and no progress visibility.

## Solution

StudySync gives students a single web app to form study groups, schedule sessions, track attendance, and see their study habits over time.

## How to run

No installation needed.

1. Download `StudySync.html`
2. Double-click to open in your browser
3. Register an account and start using the app

Data is stored locally in your browser (localStorage).

## Features

| Feature              | Owner    | What it does                                     |
|----------------------|----------|--------------------------------------------------|
| Auth & Profiles      | Member 1 | Register, login, edit profile and bio            |
| Group Management     | Member 2 | Create, browse, join, leave study groups         |
| Session Scheduling   | Member 3 | Schedule sessions with date, time, location      |
| Attendance Tracking  | Member 4 | Mark presence, view who attended, see history    |
| Progress Dashboard   | Member 5 | Stats, weekly activity chart, streak tracking    |

## Tech Stack — Phase 1

- **Frontend:** HTML, CSS, vanilla JavaScript
- **Storage:** Browser localStorage
- **Charts:** Chart.js (CDN)

## Tech Stack — Phase 2 (planned)

- Refactor to React + Node.js/Express + SQLite
- Dockerise the application
- GitHub Actions CI/CD pipeline
- Ansible automation scripts
- Cloud deployment

## Team

- Member 1 — Auth & Profiles
- Member 2 — Group Management
- Member 3 — Session Scheduling
- Member 4 — Attendance Tracking
- Member 5 — Progress Dashboard

## Branching strategy

- `main` — stable, demo-ready code only
- `feature/*` — one branch per member per feature
- All changes merged via Pull Request with at least one review
