# Changelog

All notable changes to the **NEXORA** Multi-Tenant CRM and Admissions Management SaaS platform are documented in this file.

The format loosely follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased] — Proposed Patch Release `v1.0.1`

### Added
- **Authentication Enhancement (`20261209180000_add_auth_otp_and_google`):**
  - Google OAuth 2.0 / OIDC sign-in and workspace self-registration (`GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID`), RS256 JWKS verification, `jti` replay protection, `SUPER_ADMIN` denial, and password-verified linking (`409 GOOGLE_LINK_VERIFICATION_REQUIRED`) for existing privileged/unverified accounts.
  - Self-serve email + password organization registration with 6-digit OTP verification (`EmailOtp`, 10-minute expiry, 60-second cooldown, max 5 attempts, keyed HMAC storage) via Brevo HTTPS API (`BREVO_API_KEY`).
  - Enumeration-safe Forgot Password OTP and single-use `PasswordResetSession` reset flow (blocking legacy unverified and `SUPER_ADMIN` accounts from self-serve takeover) plus authenticated Change Password with Google reauthentication in `SettingsPage`.
  - Pre-OTP email syntax validation (Zod + normalization on frontend/backend) and bounded Node.js `node:dns/promises` domain MX resolution (`email-validation.helper.ts`) rejecting malformed formats, nonexistent domains, and RFC 7505 Null MX domains while handling `A`/`AAAA` fallback, 5-minute caching, rate-limit ordering, and transient DNS timeouts gracefully.
- **SaaS Subscription, Entitlement & Billing System (`20261209190000_add_saas_subscriptions_and_billing`):**
  - Centralized plan catalog (`FREE` ₹0/mo, `PRO` ₹1,499/mo, `ENTERPRISE` ₹4,999/mo) with strict feature gating (`FEATURE_NOT_AVAILABLE`) across CRM premium endpoints and background automation execution (`AutomationExecutor`).
  - Concurrency-safe lead and active user quota enforcement (`PLAN_LIMIT_REACHED`) via PostgreSQL `SELECT ... FOR UPDATE` transactions, plus safe automatic expiry downgrades preserving all tenant records.
  - Public Pricing page (`/pricing`), Admin Billing page (`/billing`) with payment receipts, expiry banners, locked-module upgrade prompts, and Super Admin subscription controls (`Organizations -> Subscription & Limits` with complimentary access expiry, custom limits/features, payments, and `SubscriptionAuditLog`).
  - Razorpay Orders API backend integration with captured-payment/amount/currency verification, idempotent webhook handling (`SubscriptionWebhookEvent`), production test-mode activation block (`RAZORPAY_ALLOW_TEST_SUBSCRIPTION_ACTIVATION=false`), and graceful disabled-checkout state until gateway credentials are configured.

### Security
- Prevented Brevo quota exhaustion and DB OTP writes for syntactically invalid or confirmed undeliverable email domains.
- Protected existing legacy user logins (`requiresEmailVerification: false`) without falsely marking unverified email addresses as verified.

---

## [1.0.0] — Baseline Release (Existing Tag `v1.0.0`)

### Added
- Multi-tenant CRM backend (Express, TypeScript, Prisma ORM, Neon PostgreSQL) and React 19 + Vite + Tailwind CSS + shadcn/ui frontend.
- Role-Based Access Control across `SUPER_ADMIN`, `ADMIN`, `COUNSELOR`, and `VIEWER` roles with strict organization-level isolation and counselor ownership rules.
- Lead management, admission pipeline stages, notes, activities, follow-ups, notifications, CSV import/export (formula-injection sanitized), secure document uploads/downloads, message templates, DB-backed automation engine, student admission payment tracking (`AdmissionPayment`), Meta WhatsApp Cloud API + webhook delivery status tracking, Twilio Voice integration hooks, Gemini `gemini-3.5-flash-lite` AI admission calling workflow, and Super Admin platform dashboard.
