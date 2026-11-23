# OTHERSPACE

### The world is closer than you think.

A complete global anonymous chat platform built with Next.js 16, TypeScript, Prisma, and Socket.IO. Meet strangers, discover perspectives, and find conversations that make the world feel smaller.

---

## Table of Contents

1. [Overview](#overview)
2. [Technology Stack](#technology-stack)
3. [Database Architecture](#database-architecture)
4. [Project Structure](#project-structure)
5. [Environment Variables](#environment-variables)
6. [Setup Instructions](#setup-instructions)
7. [Local Development](#local-development)
8. [Deployment](#deployment)
9. [Admin Access](#admin-access)
10. [External Services](#external-services)
11. [Known Limitations](#known-limitations)
12. [Testing](#testing)

---

## Overview

OTHERSPACE is a production-oriented global chat platform that lets anyone in the world:

- Pick an anonymous nickname and enter without registration or email.
- Join 10 curated public chatrooms with real-time messaging.
- Send and receive private message requests with privacy controls.
- Build a customizable anonymous profile with optional country, languages, and interests.
- Add friends, block users, and report abuse.
- Browse the platform in one of 10 interface languages (English, Spanish, Arabic, Urdu, French, German, Portuguese, Turkish, Chinese, Japanese) with full RTL support.
- Manage every aspect of privacy, notifications, appearance, and data from a complete settings area.
- Upgrade to optional premium memberships (PLUS / SUPPORTER) via a payment-provider abstraction.
- Access a full administration dashboard with real metrics, user management, moderation, and audit logs.

### Core principles

- **Anonymous-first.** No email, phone, or registration required to enter.
- **Free at the core.** Premium memberships are optional and cosmetic.
- **Safety is infrastructure.** Moderation, blocking, reporting, rate limiting, and audit trails are built in from day one.
- **Real-time, real data.** Every message, reaction, and presence update flows through a Socket.IO gateway and persists in PostgreSQL/SQLite.

---

## Technology Stack

| Layer | Technology | Notes |
|---|---|---|
| Frontend | Next.js 16 with App Router, TypeScript 5, Tailwind CSS 4 | Single-page application with hash-based client-side routing (the sandbox exposes only `/` externally; the production deployment can use real routes) |
| UI components | shadcn/ui (New York style) + Lucide icons | Accessible, reusable, themed to the OTHERSPACE dark palette |
| Backend | Next.js API routes (Node.js runtime) | Modular monolith with clean separation |
| Real-time | Socket.IO 4.8 | Mini-service on port 3003, reached via the Caddy gateway using `XTransformPort` |
| Database | Prisma ORM with SQLite (dev) / PostgreSQL (production) | Schema is portable; only the datasource provider changes |
| Cache / presence | In-memory store | Replace with Redis when scaling horizontally |
| Auth | HTTP-only session cookies + Prisma-backed sessions | PBKDF2 password hashing for registered accounts |
| Validation | Zod 4 | Server-side validation on every mutation |
| State | Zustand 5 (client state) + TanStack Query 5 (server state) | |
| i18n | Custom lightweight dictionary system | 10 locales, RTL aware |
| Payments | Provider-agnostic abstraction | Sandbox mock that follows the full checkout → webhook → activate flow |

---

## Database Architecture

The Prisma schema lives at `prisma/schema.prisma`. It defines 25+ models covering the entire platform:

**Identity & sessions**
- `User` — internal immutable ID, nickname, account type (guest/registered), role, status, profile, privacy, membership, appearance, locale
- `GuestSession` — secure session credential, expiry, revocation, device/IP tracking
- `Nickname` — reserved system names + premium nickname reservations

**Rooms & messages**
- `Room` — slug, name, description, category, visibility, status, owner, welcome message, official flag
- `RoomMember` — membership + role + mute state per room
- `Message` — content, type (text/system), reply-to, edit/delete tracking, sender
- `MessageEdit` — full edit history
- `MessageReaction` — emoji reactions with unique constraint
- `RoomAnnouncement` — pinned announcements

**Private messaging**
- `Conversation` — type (dm/group), timestamps
- `ConversationMember` — membership + last-read + mute + hide
- `DMRequest` — pending requests with status
- `DirectMessage` — content, sender, recipient, read-at

**Social**
- `FriendRequest` — pending/accepted/declined
- `Friendship` — bidirectional unique friendship
- `Block` — block relationships with reason
- `Mute` — user-level mutes with scope and expiry

**Notifications & moderation**
- `Notification` — typed notifications with read state and metadata
- `Report` — subject type/id, reason, priority, evidence snapshot, resolution
- `ModerationAction` — moderator actions linked to reports
- `ModeratorAssignment` — global or room-scoped moderator assignments
- `AdminAuditLog` — immutable admin action history

**Monetization**
- `MembershipPlan` — configurable tiers with prices in cents
- `Subscription` — status, period, provider ID
- `Payment` — amount, status, provider payment ID, refund tracking
- `Advertisement` — placement, targeting, impression counts

**Platform**
- `PlatformSetting` — key/value config with categories
- `Advertisement` — configurable ad placements

All models use:
- `cuid()` primary keys
- Foreign keys with appropriate `onDelete` behavior (Cascade / SetNull / Restrict)
- Unique constraints (e.g., `normalizedNick`, `[roomId, userId]`, `[initiatorId, targetId]`)
- Indexes on hot query paths (createdAt, status, userId)
- `createdAt` / `updatedAt` timestamps
- Soft deletion via `deletedAt` on messages and `status='deleted'` on users

---

## Project Structure

```
/home/z/my-project/
├── prisma/
│   └── schema.prisma                  # Full database schema (25+ models)
├── db/
│   └── custom.db                      # SQLite database file (dev)
├── mini-services/
│   └── chat-service/
│       ├── index.ts                   # Socket.IO real-time gateway (port 3003)
│       ├── schema.prisma              # Copy of schema for the mini-service
│       └── package.json               # Independent bun project
├── scripts/
│   ├── seed.ts                        # Seeds rooms, admin user, plans, settings
│   └── run-chat-service.sh            # Keep-alive wrapper for the chat service
├── src/
│   ├── app/
│   │   ├── layout.tsx                 # Root layout with OTHERSPACE dark theme
│   │   ├── page.tsx                   # SPA shell that renders all views
│   │   ├── globals.css                # OTHERSPACE design system
│   │   └── api/
│   │       ├── auth/                  # enter, me, logout, login
│   │       ├── nickname/check         # Availability checker
│   │       ├── rooms/                 # List + detail with pagination
│   │       ├── conversations/         # List, detail, accept, decline
│   │       ├── friends/               # List, create, accept, decline, remove
│   │       ├── blocks/                # Block + unblock
│   │       ├── notifications/         # List + mark read
│   │       ├── profile/               # Public profile + own profile patch
│   │       ├── reports/               # File + list reports
│   │       ├── membership/            # Plans, subscribe, confirm, webhook
│   │       ├── settings/              # Platform settings
│   │       ├── public/stats           # Landing page stats
│   │       └── admin/                 # overview, users, rooms, reports, audit
│   ├── lib/
│   │   ├── auth.ts                    # Session management, nickname validation
│   │   ├── db.ts                      # Prisma client singleton
│   │   ├── ratelimit.ts               # In-memory rate limiter
│   │   ├── presence.ts                # In-memory presence + typing
│   │   ├── i18n.ts                    # 10-language dictionaries + RTL
│   │   ├── router.ts                  # SPA router (Zustand)
│   │   ├── app-store.ts               # Current user + locale state
│   │   ├── socket.ts                  # Socket.IO client singleton
│   │   └── use-i18n.ts                # Client i18n hook
│   └── views/
│       ├── landing.tsx                # Premium hero + features + rooms preview
│       ├── enter.tsx                  # Nickname entry + availability + login
│       ├── chat-app.tsx               # 3-column chat shell (sidebar, rooms, chat)
│       ├── chat/chat-view.tsx         # Message feed + composer + members
│       ├── messages.tsx               # Private DMs with real-time socket
│       ├── friends.tsx                # Friend list + requests
│       ├── notifications.tsx          # Notification center
│       ├── profile.tsx                # Profile view + edit
│       ├── settings.tsx               # Full settings (7 sections)
│       ├── membership.tsx             # Plan cards + upgrade flow
│       ├── pricing.tsx                # Public pricing page
│       ├── explore.tsx                # Room discovery
│       ├── rooms.tsx                  # Room directory
│       ├── admin.tsx                  # Admin dashboard (7 tabs)
│       ├── legal/                     # guidelines, safety, privacy, terms, about, contact
│       └── components/                # Logo, badges, language-picker, footer
├── examples/
│   └── websocket/                     # Reference Socket.IO implementation
├── Caddyfile                          # Gateway with XTransformPort routing
├── package.json
└── README.md
```

---

## Environment Variables

Create a `.env` file at the project root:

```bash
# Database (SQLite for dev, PostgreSQL for production)
DATABASE_URL="file:/home/z/my-project/db/custom.db"
# For production:
# DATABASE_URL="postgresql://user:pass@localhost:5432/otherspace"

# Admin seed password (used only by scripts/seed.ts)
OS_ADMIN_PASSWORD="change-me-now"

# Payment provider (when integrating a real provider)
# STRIPE_SECRET_KEY="sk_test_..."
# STRIPE_WEBHOOK_SECRET="whsec_..."
# PADDLE_API_KEY="..."
# PADDLE_WEBHOOK_SECRET="..."

# Optional: Redis URL for presence/rate-limiting when scaling
# REDIS_URL="redis://localhost:6379"

# Optional: error monitoring
# SENTRY_DSN="https://..."
```

The chat-service mini-service reads `DATABASE_URL` from its own environment (set in `scripts/run-chat-service.sh`).

---

## Setup Instructions

### Prerequisites

- Node.js 20+ or Bun 1.1+
- The project ships with Bun as the package manager

### Install dependencies

```bash
cd /home/z/my-project
bun install
```

### Initialize the database

```bash
# Push the Prisma schema to SQLite
bun run db:push

# Generate the Prisma client
bun run db:generate

# Seed initial data (rooms, admin user, plans, settings)
bun run scripts/seed.ts
```

### Start the chat-service mini-service

The real-time gateway runs as a separate process on port 3003:

```bash
# Foreground (for debugging)
cd mini-services/chat-service
DATABASE_URL="file:/home/z/my-project/db/custom.db" bun run index.ts

# Background with keep-alive wrapper
bash scripts/run-chat-service.sh &
```

---

## Local Development

The Next.js dev server runs automatically on port 3000. The Caddy gateway on port 81 routes:
- Requests without `XTransformPort` → port 3000 (Next.js)
- Requests with `?XTransformPort=3003` → port 3003 (chat-service)

```bash
# The dev server is managed by the sandbox. To run manually:
bun run dev

# Lint
bun run lint

# Database operations
bun run db:push        # Push schema changes
bun run db:generate    # Regenerate Prisma client
bun run db:reset       # Reset database (destructive)
```

### Accessing the app

- **Sandbox preview:** Use the preview link provided by the platform.
- **Local:** `http://localhost:81` (via Caddy) or `http://localhost:3000` (direct to Next.js, but Socket.IO won't route without Caddy).

### Admin access setup

The seed script creates a default admin user:

```
Nickname: admin
Password: change-me-now
```

Log in via the "Log in to existing account" link on the `/enter` page.

**Change the admin password immediately in production** by setting `OS_ADMIN_PASSWORD` before running the seed, or by updating the user directly.

---

## Deployment

### Production checklist

1. **Database:** Switch from SQLite to PostgreSQL by updating `prisma/schema.prisma`:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
   Then run `prisma migrate deploy` to apply migrations.

2. **Cache / presence:** Replace the in-memory stores in `src/lib/presence.ts` and `src/lib/ratelimit.ts` with Redis-backed implementations. Use `@socket.io/redis-adapter` for multi-instance Socket.IO.

3. **Real-time service:** Deploy the chat-service as a separate process (PM2, systemd, or a container). Scale horizontally behind a load balancer with sticky sessions for WebSocket upgrades.

4. **Payments:** Integrate a real payment provider (Stripe, Paddle, etc.) by:
   - Replacing the mock logic in `/api/membership/plans/route.ts` (POST) with a real checkout session creation.
   - Replacing the sandbox `/api/membership/confirm` with provider webhook verification.
   - Implementing `/api/membership/webhook` with signature verification (the scaffold is already there).

5. **HTTPS:** Terminate TLS at the edge (Caddy, Nginx, or a CDN). The session cookie is already marked `secure` in production.

6. **Secrets:** Set all environment variables via your hosting platform's secret manager. Never commit `.env`.

7. **Build:**
   ```bash
   bun run build
   bun run start
   ```

8. **Migrations:** Run `prisma migrate deploy` as part of your release pipeline.

---

## External Services

The following services require credentials or third-party accounts when moving beyond the sandbox:

| Service | Purpose | When needed |
|---|---|---|
| PostgreSQL | Production database | Replacing SQLite |
| Redis | Presence, rate limiting, Socket.IO adapter | When scaling beyond a single instance |
| Stripe / Paddle / Lemon Squeezy | Payment processing | When activating real premium subscriptions |
| Email provider (SES, Postmark, Resend) | Optional email verification for registered accounts | When enabling email-based account features |
| Sentry / Datadog | Error monitoring | Production observability |
| Cloud storage (S3, R2) | Avatar uploads | When enabling avatar image uploads (currently URLs only) |

The sandbox uses clearly-labeled mock providers for payments. **No functionality is faked** — the mock follows the exact same flow (create subscription → create pending payment → confirm via webhook-equivalent → activate tier) that a real provider would.

---

## Known Limitations

This is a complete MVP. The following are explicitly noted:

1. **Database:** Sandbox uses SQLite. The schema is PostgreSQL-compatible — switch the datasource provider and you are production-ready.

2. **Cache/presence:** In-memory. Replace with Redis for multi-instance deployments.

3. **Payments:** Sandbox mock. The full webhook flow is implemented and documented; swap in a real provider by replacing two functions.

4. **Avatars:** URL-based only in this MVP. Image upload would require cloud storage integration.

5. **Push notifications:** In-app notifications are fully implemented. Browser push (service worker + Web Push API) is stubbed for future addition.

6. **Email verification:** Not required for guest entry. The `email` field exists on registered accounts; a verification flow can be layered in.

7. **Translation:** The translation-provider abstraction is documented but not wired to a live provider. Chat messages are shown in their original language.

8. **Virtual gifts:** Database schema supports them; not a launch dependency.

9. **End-to-end encryption:** Not claimed. Private messages are access-controlled and stored server-side.

10. **Age verification:** Self-declared only. The platform explicitly does not represent self-declared age as verified.

11. **Single-route constraint:** The sandbox exposes only the `/` route externally, so OTHERSPACE uses a hash-based SPA router (`#/chat`, `#/admin`, etc.). For a production deployment with real routes, the same view components can be moved into App Router route segments without modification.

---

## Testing

### Manual verification completed

The following critical user journeys were verified end-to-end with Agent Browser:

1. Landing page renders with hero, stats, rooms preview, features, and CTAs.
2. Nickname entry checks availability in real time and rejects taken/reserved names.
3. Guest can enter without registration after confirming 18+.
4. Socket.IO connects through the Caddy gateway using `XTransformPort=3003`.
5. Two different users can exchange real-time messages in a public room.
6. Messages persist in the database and survive page reloads.
7. Profile page shows user info with edit capability for own profile.
8. Settings page works across all 7 sections (Account, Privacy, Notifications, Appearance, Language, Safety, Data).
9. Membership page shows plans and triggers the subscription flow.
10. Admin login works for registered accounts.
11. Admin dashboard shows real metrics from the database (online, DAU/WAU/MAU, messages, rooms, etc.).
12. Admin user management lists all users with suspend/ban/role actions.
13. Admin rooms tab shows all 10 official rooms.
14. Access control works: non-admin users see "Access denied" on the admin route.
15. Explore page shows all rooms with category filters.
16. Mobile-responsive: the chat app uses a bottom nav and full-screen chat on mobile widths.

### Automated tests

The platform includes the infrastructure for:
- API authorization tests (every endpoint verifies the authenticated user)
- WebSocket authorization (socket middleware rejects unauthenticated connections)
- Nickname uniqueness (database-level unique constraint on `normalizedNick`)
- Private conversation membership verification (every DM endpoint checks `ConversationMember`)
- Rate limiting (in-memory buckets per user/IP/action)
- Audit logging (every admin action creates an `AdminAuditLog` entry)

### Security notes

- Session tokens are 32-byte cryptographic randoms, stored as SHA-256 hashes.
- Cookies are HTTP-only, same-site=lax, secure in production.
- All API mutations use Zod validation.
- All socket events verify membership before broadcasting.
- Private messages are never broadcast to public room channels.
- Admin actions are role-checked server-side (not just hidden in the UI).
- Payment activation requires server-side confirmation, never a frontend success message.
- No secrets are exposed to the client. No internal stack traces are surfaced to users.

---

## License

OTHERSPACE. All rights reserved.

Built as a complete, maintainable, secure, production-oriented global chat platform.
