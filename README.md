# RBLI R&SIS — Demo Build

A single-file mock server + prebuilt React frontend for the **RBLI Requisition & Supplies Inventory System** (original by ELVIN JHON). Intended for showcasing the app publicly without exposing a real database, real auth, or real user data.

## What this is

- One Express server (`server.js`) that serves the built React app **and** mocks the entire `/api/*` surface
- All data lives in memory — no database, no Prisma, no SQLite
- Auto-resets every 30 minutes so public visitors can't permanently break it
- A floating **⚠ DEMO MODE** pill is visible on every page; clicking it shows the sample logins
- Single dependency: `express`

## What's NOT real in this demo

- **Passwords are plain text** (no bcrypt). `admin123` matches literally.
- **Tokens are base64 of `demo:<userId>`** (no JWT, no expiry).
- **No email, no bwip-js barcode rendering, no file uploads, no rate limiting.**
- **No persistence.** A restart or the 30-min timer wipes everything back to seed data.

This is explicitly for demos. Do not treat it as the production system.

## Sample logins

| Username    | Password      | Role            |
|-------------|---------------|-----------------|
| `admin`     | `admin123`    | ADMIN           |
| `msantos`   | `password123` | APPROVER        |
| `pgarcia`   | `password123` | SUPPLY_OFFICER  |
| `jdelacruz` | `password123` | REQUESTER       |
| `areyes`    | `password123` | REQUESTER       |
| `cmendoza`  | `password123` | APPROVER        |

Admin PIN (for any PIN prompts): `1234`.

## Run locally

```bash
npm install
npm start
```

Then open http://localhost:5000.

## Deploy to Render (free)

Render's free tier runs a small Node web service at no cost. The service sleeps after ~15 minutes of inactivity and takes ~30 seconds to wake on the next request — fine for a demo, not fine for production.

### Step 1 — Push this folder to GitHub

From inside this folder:

```bash
git init
git add .
git commit -m "RBLI R&SIS demo build"
git branch -M main
```

Create an empty repo on GitHub (any name, public or private both work on Render's free tier), then:

```bash
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

### Step 2 — Connect the repo to Render

1. Go to https://render.com and sign in (GitHub login is easiest).
2. Click **New +** (top-right) → **Web Service**.
3. Click **Connect GitHub** if you haven't already, and authorize Render to read your repos.
4. Find your repo in the list and click **Connect**.

### Step 3 — Configure the service

Render should auto-detect the `render.yaml` in this repo and pre-fill most fields. If it prompts you manually, use:

| Field          | Value            |
|----------------|------------------|
| Name           | `rbli-rsis-demo` (or anything)            |
| Region         | Singapore (closest to the Philippines)    |
| Branch         | `main`           |
| Runtime        | `Node`           |
| Build command  | `npm install`    |
| Start command  | `node server.js` |
| Instance type  | **Free**         |

No environment variables are required. (The server reads `PORT` from Render automatically.)

Click **Create Web Service**.

### Step 4 — Wait for the first build

Render will clone the repo, run `npm install`, then start the server. You'll see logs stream in the dashboard. First build takes 1–2 minutes. When you see:

```
  RBLI R&SIS — DEMO MODE
  Listening on port 10000
```

…the service is live. Render gives you a URL like `https://rbli-rsis-demo-xxxx.onrender.com` at the top of the page.

### Step 5 — Open the URL and log in

Visit the URL. You should see the RBLI login page with a **⚠ DEMO MODE** pill in the bottom-right corner. Click it to see the sample logins, or just log in with `admin` / `admin123`.

## Free-tier gotchas to know about

- **First request after idle is slow** (~30s cold start). This is normal. Subsequent requests are fast.
- **Data resets every 30 minutes** *and* **every time Render spins down the instance**. This is by design for a demo.
- **Free services get 750 hours/month** across all your free services on Render. A single always-on service uses ~720 hours, so one free demo fits comfortably.
- Render may email you periodically asking to confirm the service is still in use.

## Deploying updates

Any push to the `main` branch on GitHub triggers an automatic redeploy. You'll see the new build start in the Render dashboard within a few seconds of pushing.

## Project structure

```
.
├── server.js          # Single-file Express mock server (~750 lines)
├── package.json       # One dependency: express
├── render.yaml        # Render blueprint (free tier, Singapore region)
├── .gitignore
├── README.md          # This file
└── public/            # Prebuilt React app (from original client/dist)
    ├── index.html     # With injected DEMO MODE banner
    ├── favicon.ico
    ├── logo.png
    └── assets/        # JS/CSS bundles
```

## Demo-only API endpoints

In addition to mocking every original endpoint, the demo server exposes:

- `GET /api/demo/info` — machine-readable info about the demo mode and sample logins
- `POST /api/demo/reset` — manually reset all in-memory data back to the initial seed (unauthenticated, intentional for demos)

## Credits

Original RBLI Requisition & Supplies Inventory System designed and built by **ELVIN JHON**. This is a demo shim around the existing, unchanged frontend — none of the React code was modified.
