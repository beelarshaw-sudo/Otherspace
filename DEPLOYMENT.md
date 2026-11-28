# OTHERSPACE — Vercel Deployment Guide

OTHERSPACE has two components that need separate hosting:

1. **Next.js app** → Deploy on Vercel
2. **Socket.IO chat-service** → Deploy on Railway (or Render/Fly.io)

This is because Vercel runs serverless functions (no persistent WebSocket connections), and the chat-service needs to run as a long-running process.

---

## Step 1: Set up PostgreSQL (Neon)

Vercel's serverless functions can't use SQLite (read-only filesystem). Use Neon — free serverless PostgreSQL.

1. Go to [neon.tech](https://neon.tech) and sign up (free, no credit card)
2. Create a new project called "otherspace"
3. Copy the connection string (looks like `postgresql://user:pass@ep-xxx.neon.tech/otherspace?sslmode=require`)

---

## Step 2: Deploy the chat-service on Railway

1. Go to [railway.app](https://railway.app) and sign up (free tier)
2. Click "New Project" → "Deploy from GitHub repo"
3. Select your `Otherspace` repo
4. Set the **root directory** to `mini-services/chat-service`
5. Railway will detect it's a Bun project. Add these environment variables:
   - `DATABASE_URL` = your Neon connection string (same as above)
   - `OS_ALLOWED_ORIGINS` = your Vercel domain (e.g., `https://otherspace.vercel.app`)
6. Deploy. Railway will give you a URL like `https://otherspace-chat.up.railway.app`
7. Test it: visit `https://otherspace-chat.up.railway.app/health` — should return JSON

---

## Step 3: Deploy on Vercel

1. Go to [vercel.com](https://vercel.com) and import your GitHub repo
2. Vercel auto-detects Next.js — no build settings needed
3. Add these **Environment Variables** in Vercel's dashboard:

| Variable | Value |
|----------|-------|
| `DATABASE_URL` | Your Neon connection string |
| `OS_ADMIN_PASSWORD` | A strong password (min 12 chars) |
| `OS_ALLOWED_ORIGINS` | `https://your-app.vercel.app` (your Vercel domain) |
| `OS_PAYMENT_WEBHOOK_SECRET` | `openssl rand -hex 32` (run locally) |
| `NEXT_PUBLIC_SOCKET_URL` | `https://otherspace-chat.up.railway.app` (your Railway URL) |

4. Deploy. Vercel will build and deploy automatically.

---

## Step 4: Initialize the database

After the first deploy, run the seed script to create rooms, admin user, and settings:

**Option A: Run locally with the Neon database**

```bash
# Set your .env to use the Neon database
DATABASE_URL="postgresql://user:pass@ep-xxx.neon.tech/otherspace?sslmode=require"
OS_ADMIN_PASSWORD="YourStrongPassword123"

# Push the schema to Neon
bun run db:push

# Seed the data
bun run scripts/seed.ts
```

**Option B: Use Vercel's CLI**

```bash
npm i -g vercel
vercel login
vercel link  # link to your project
vercel env pull .env  # download env vars

bun run db:push
bun run scripts/seed.ts
```

---

## Step 5: Configure the chat-service CORS

The chat-service needs to accept connections from your Vercel domain. On Railway:

1. Go to your Railway project → Variables
2. Set `OS_ALLOWED_ORIGINS` to your Vercel domain:
   - `https://your-app.vercel.app`
   - If you have a custom domain: `https://otherspace.app,https://www.otherspace.app`
3. Redeploy the Railway service

---

## Step 6: Test

1. Visit your Vercel URL
2. Click "Enter the conversation" → "Surprise me"
3. You should enter the chat and see the Global Lounge
4. The Socket.IO should connect (check browser console for "socket connected")
5. Send a message — it should appear in real-time

---

## Troubleshooting

### "Cross-origin request blocked"
The CSRF middleware is blocking the request. Set `OS_ALLOWED_ORIGINS` on Vercel to your exact domain.

### "Not connected" / socket errors
The chat-service isn't reachable. Check:
- Is the Railway service running? Visit `https://your-railway-url/health`
- Is `NEXT_PUBLIC_SOCKET_URL` set on Vercel? (Must be set BEFORE the build, since it's a `NEXT_PUBLIC_` variable)
- Is `OS_ALLOWED_ORIGINS` set on Railway to include your Vercel domain?

### Database errors
Make sure `DATABASE_URL` on Vercel points to your Neon database (not SQLite).
Make sure you ran `bun run db:push` against the Neon database.

### "Could not generate a nickname"
The database connection is failing. Check Vercel function logs for the error.

### Cookie not persisting
Make sure the Vercel domain uses HTTPS (it does by default). The cookie is set with `secure: true` in production.

---

## Architecture overview

```
Browser
  │
  ├── HTTPS → Vercel (Next.js app)
  │           ├── API routes (auth, rooms, messages, etc.)
  │           └── Server-side rendering
  │
  └── WSS → Railway (Socket.IO chat-service)
              ├── Real-time messaging
              ├── Presence/typing
              └── Poke/wave/highfive
                    │
                    └── Neon (PostgreSQL)
                        ├── Users, sessions, rooms
                        ├── Messages, conversations
                        └── Reports, moderation
```

Both Vercel and Railway connect to the same Neon PostgreSQL database, so data is shared between them.

---

## Cost estimate (free tiers)

| Service | Free tier | What it covers |
|---------|-----------|---------------|
| Vercel | Hobby | 100GB bandwidth, unlimited deployments |
| Neon | Free | 0.5GB storage, 100 compute hours/month |
| Railway | Trial | $5 credit (~500 hours) |

For production with real users, expect to pay ~$5-20/month total for Neon + Railway paid tiers.
