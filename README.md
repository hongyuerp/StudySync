# StudySync — Study Group Tracker

A lightweight study group and attendance tracker. Runs entirely in the browser — no backend required, no build step, no dependencies to install.

## Features

- Sign up / sign in (demo-only auth, stored in `localStorage`)
- Create and join study groups
- Schedule study sessions
- Attendance tracking, restricted to the group leader
- Dashboard with stats and a weekly activity chart (via Chart.js)

## Running it

Just open `index.html` in a browser, or serve the folder with any static file server:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

It also works out of the box with **GitHub Pages** — enable Pages on this repo (Settings → Pages → deploy from the branch root) and it'll be live at `https://<username>.github.io/<repo>/`.

## Project structure

```
.
├── index.html   # markup
├── style.css    # styling
└── script.js    # app logic (state, rendering, routing)
```

## Known limitations

- **Client-side only, no server.** All data lives in the browser's `localStorage`. There's no real authentication or authorization — a user with browser DevTools access could bypass UI-level restrictions (e.g. the leader-only attendance controls) by calling functions or editing `localStorage` directly. Don't rely on this for anything where attendance/records need to be tamper-proof.
- Passwords are stored with a trivial base64 "hash," not a real one — fine for a demo, not for production.
- Data is per-browser/per-device; it doesn't sync across devices since there's no backend.
