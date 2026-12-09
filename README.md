<div align="center">

# NEXORA

### Multi-Tenant AI-Powered CRM & Admission Management Platform

A modern SaaS CRM built for educational institutions to manage admissions, leads, counselors, follow-ups, documents, notifications, and AI-ready workflows.

<!-- Replace with your logo -->
<!-- ![NEXORA Logo](./frontend/public/favicon.svg) -->

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=node.js)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169E1?logo=postgresql)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?logo=prisma)
![License](https://img.shields.io/badge/License-MIT-green)

</div>

---

# Overview

NEXORA is a modern multi-tenant CRM platform designed primarily for educational institutions.

It centralizes admission workflows, lead management, counselor assignments, follow-ups, document handling, notifications, and organization management while maintaining strict tenant isolation and role-based access control.

The architecture is designed to be scalable, secure, and AI-ready for future automation features.

---

# Features

## Multi-Tenant Architecture

- Organization isolation
- Tenant-aware data access
- Platform Super Admin
- Organization Admin
- Counselor
- Viewer

---

## Lead Management

- Lead creation
- Lead assignment
- Lead pipeline
- Status tracking
- Admission stages
- Search & filtering
- Pagination

---

## Follow-up Management

- Schedule follow-ups
- Due reminders
- Overdue tracking
- Counselor follow-up workflow

---

## Document Management

- Upload documents
- View documents
- Download documents
- Lead-specific storage

---

## Notification System

- Real-time notification badge
- Read / unread tracking
- Follow-up reminders
- Activity notifications

---

## User Management & Roles

- Organization users (`ADMIN`, `COUNSELOR`, `VIEWER`) and Platform `SUPER_ADMIN`
- Strict tenant isolation and role-based access control (RBAC)
- Counselor ownership enforcement

---

## Admissions, Communication & Automation

- **Admission Payment Tracking:** Student payment ledger (`PAID`, `PENDING`, `FAILED`), summary totals, and enrollment lifecycle sync
- **Message Templates:** Tenant-scoped templates with variable resolution
- **Automation Engine:** DB-backed `AutomationRule` and `AutomationExecution` workflows triggered on CRM events with duplicate prevention
- **WhatsApp Communication:** Encrypted provider storage (`MOCK`, `META`, `TWILIO`) with Meta Cloud API delivery and signed webhook status updates (`X-Hub-Signature-256`)
- **AI Admission Calling & Voice Webhooks:** Gemini-powered (`gemini-3.5-flash-lite`) call plans, two-way spoken `<Gather input="speech">` TwiML loop, transcript persistence, AI summary, call outcome, `LeadActivity`, and automatic `FollowUp` creation
- **Organization Plans & Super Admin Dashboards:** Multi-tenant organization management (`FREE`, `PRO`, `ENTERPRISE`) and platform analytics

---

## Security

- JWT Authentication
- Refresh Tokens
- Password hashing (bcrypt)
- Role-Based Access Control (RBAC)
- Tenant isolation
- Request validation using Zod

---

# Tech Stack

## Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- React Query
- React Router
- Zustand
- Axios
- React Hook Form
- Zod

---

## Backend

- Node.js
- Express.js
- Prisma ORM
- PostgreSQL
- JWT
- bcrypt

---

## Database

- PostgreSQL
- Neon Database

---

## Deployment

- **Frontend (Vercel):** `https://nexora-admission-crm.vercel.app` (`HTTP 200`)
- **Backend API (Render):** `https://nexora-api-8a03.onrender.com` (`GET /health` -> `200 {"success":true,"message":"NEXORA API Running"}`)
- **Database (Neon PostgreSQL):** Managed serverless PostgreSQL with Prisma migrations applied

---

# Project Structure

```
nexora/
│
├── backend/
│   ├── prisma/
│   ├── src/
│   └── package.json
│
├── frontend/
│   ├── public/
│   ├── src/
│   └── package.json
│
└── README.md
```

---

# Screenshots

> Add screenshots after deployment.

- Dashboard
- Leads
- Lead Details
- Follow-ups
- Notifications
- Documents
- Organizations

---

# Installation

## Clone

```bash
git clone https://github.com/YOUR_USERNAME/nexora.git
cd nexora
```

---

## Backend

```bash
cd backend
npm install
```

Create:

```
.env
```

Run

```bash
npm run dev
```

---

## Frontend

```bash
cd frontend
npm install
```

Create

```
.env
```

Run

```bash
npm run dev
```

---

# Environment Variables

Backend (`backend/.env` — never commit secrets):

```bash
PORT=5000
NODE_ENV=development
DATABASE_URL=
JWT_SECRET=
JWT_REFRESH_SECRET=
FRONTEND_URL=
UPLOAD_DIR=uploads/documents
MAX_FILE_SIZE=10485760

# Provider Encryption & Webhooks
COMMUNICATION_ENCRYPTION_KEY=
META_WHATSAPP_ACCESS_TOKEN=
META_WHATSAPP_PHONE_NUMBER_ID=
META_WEBHOOK_VERIFY_TOKEN=
META_APP_SECRET=
META_WEBHOOK_SECRET=
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_FROM_NUMBER=
TWILIO_WEBHOOK_SECRET=
BACKEND_PUBLIC_URL=

# AI Calling Providers
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini
```

Frontend (`frontend/.env`):

```bash
VITE_API_URL=
```

---

# Architecture

```
React Frontend
        │
        ▼
Express REST API
        │
        ▼
Prisma ORM
        │
        ▼
PostgreSQL (Neon)
```

---

# Release & Verification Status (₹0-Budget Final Handover)

NEXORA is finalized and frozen as a **₹0-budget release**, distinguishing verified live behavior, mocked/unit-tested code paths, and external provider trial restrictions:

## 1. Implemented & Live-Verified Functionality

- **Core CRM, Auth, RBAC & Multi-Tenant Isolation:** Verified in production across `SUPER_ADMIN`, `ADMIN`, `COUNSELOR`, and `VIEWER` roles (login, token rotation, logout revocation, lead/follow-up/document/payment/organization isolation).
- **Meta WhatsApp Cloud API (`META` Provider — Frozen):**
  - Long-term Meta System User token stored encrypted in Neon PostgreSQL and authenticated against Meta Graph API `v21.0`.
  - Live free-tier sandbox outbound delivery verified (`200`, `wamid` reference saved in `CommunicationLog`), signed `X-Hub-Signature-256` webhook status updates verified end-to-end (`SENT` -> `DELIVERED` -> `READ`), and `Delivered` status + provider details confirmed on the live frontend.
- **Gemini AI Generation (`gemini-3.5-flash-lite` Free Tier):** Verified live on Render generating real non-simulated AI call plans/greetings (`aiProvider: "GEMINI"`, `aiSimulated: false`).

## 2. Implemented & Verified in Automated Tests (Unverified Live Over PSTN)

- **Two-Way AI Voice Call Flow (`Twilio` + `Gemini`):** Custom outbound `Calls.json` parameters, signed `?logId&sig` and native `X-Twilio-Signature` webhook auth, `<Gather input="speech" speechTimeout="auto" language="en-IN">`, `3200ms` AI turn timeout cap (under Twilio Trial's 5-second fetch timeout), `<Hangup/>`, transcript persistence, AI summary, call outcome, `LeadActivity`, automatic `FollowUp` creation, numeric Twilio error capture, and opt-in trial template URL detection.
  - Verified in isolated Express/service tests (`61/61` backend unit tests passing) and live Render public webhook endpoint auth probes (`401`/`403` fail-closed without JWT), **not** verified on a live PSTN audio call due to external trial restrictions below.

## 3. Blocked by External Provider Restrictions (Strict ₹0 Policy)

- **Custom Outbound AI Calls via Twilio Free Trial:** Per official Twilio Trial documentation (`POST /Calls.json`), pre-upgrade free-units trial accounts allow only `to`, 4 pre-defined `https://webhooks.twilio.com/v1/Voice/Template/...` URLs, and optional `statusCallback`. Custom outbound webhook URLs (`/api/communications/voice/twiml`), inline `Twiml`, `Method`, `StatusCallbackMethod`, and `StatusCallbackEvent` are rejected by Twilio with HTTP `400` (`"Invalid or disallowed parameters provided - trial accounts have limited parameter access, upgrade your account to unlock full functionality"`) until upgrading to a paid account.
- **Inbound Custom TwiML Calling from India:** Although Twilio Console *Try out Voice -> Inbound -> Custom* permits custom TwiML webhooks, the assigned Twilio trial number is a US (`+1`) number; dialing it from an Indian SIM incurs carrier ISD charges, so live inbound audio was skipped to honor the `₹0` constraint.
- **Unlocking Full Outbound AI Calling Later:** Upgrade the existing Twilio account to Pay-As-You-Go and ensure `TWILIO_VOICE_TWIML_URL` is unset so NEXORA's preserved custom outbound two-way TwiML flow runs automatically.

## 4. Verification Results (Run on Current Release)

- `cd backend && npm test` (`prisma generate && tsc` + unit tests): **61 / 61 passed** (`0` failed, `0` skipped).
- `cd backend && npm run test:postgres:safety`: **13 / 13 passed** (`0` failed, `0` skipped).
- `cd frontend && npm run build` (`tsc -b && vite build`): **Passed**.
- `cd frontend && npm run lint` (`eslint .`): **Passed**.

---

# Author

**Amit Shah**

GitHub:
https://github.com/amitshahworks

LinkedIn:
https://linkedin.com/in/amitshahstack
