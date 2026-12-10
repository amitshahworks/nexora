"use strict";

const assert = require("node:assert/strict");
const { generateKeyPairSync, randomBytes } = require("node:crypto");
const http = require("node:http");
const { PassThrough } = require("node:stream");
const { test } = require("node:test");
const bcrypt = require("bcrypt");

const { Plan, Role, OrganizationCreationSource, SubscriptionManagementType } = require("@prisma/client");
const { prisma } = require("../dist/src/config/prisma.js");
const { generateAccessToken } = require("../dist/src/utils/jwt.js");
const {
  clearGoogleJwksCache,
} = require("../dist/src/modules/auth/google-auth.helper.js");
const {
  clearConsumedGoogleJtiCache,
  AuthService,
} = require("../dist/src/modules/auth/auth.service.js");
const {
  provisionDemoTenant,
  DEMO_ORG_SLUG,
} = require("../dist/prisma/setup-demo-tenant.js");
const app = require("../dist/src/app.js").default;

function stub(t, target, method, implementation) {
  const original = target[method];
  target[method] = implementation;
  t.after(() => {
    target[method] = original;
  });
}

function setJwtEnv(t) {
  const prevSecret = process.env.JWT_SECRET;
  const prevRefresh = process.env.JWT_REFRESH_SECRET;
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  process.env.JWT_REFRESH_SECRET = randomBytes(32).toString("hex");
  t.after(() => {
    if (prevSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevSecret;
    if (prevRefresh === undefined) delete process.env.JWT_REFRESH_SECRET;
    else process.env.JWT_REFRESH_SECRET = prevRefresh;
  });
}

function invokeApp({ method = "GET", url, headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    socket.remoteAddress = "127.0.0.1";
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = { ...headers };

    let payloadBuffer = null;
    if (body !== undefined) {
      const json = typeof body === "string" ? body : JSON.stringify(body);
      payloadBuffer = Buffer.from(json, "utf8");
      if (!req.headers["content-type"]) {
        req.headers["content-type"] = "application/json";
      }
      req.headers["content-length"] = String(payloadBuffer.length);
    }

    const res = new http.ServerResponse(req);
    const chunks = [];
    res.assignSocket({
      writable: true,
      _writableState: { corked: 0 },
      cork() {
        this._writableState.corked += 1;
      },
      uncork() {
        this._writableState.corked = Math.max(0, this._writableState.corked - 1);
      },
      on() {},
      once() {},
      emit() {},
      removeListener() {},
      write(chunk, encoding, cb) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
        if (typeof encoding === "function") encoding();
        else if (typeof cb === "function") cb();
        return true;
      },
      end(chunk, encoding, cb) {
        if (chunk) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
        }
        if (typeof encoding === "function") encoding();
        else if (typeof cb === "function") cb();
      },
      destroy() {},
    });

    res.on("finish", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      const separatorIndex = raw.indexOf("\r\n\r\n");
      const responseBody = separatorIndex >= 0 ? raw.slice(separatorIndex + 4) : raw;
      let parsedBody = responseBody;
      try {
        parsedBody = JSON.parse(responseBody);
      } catch {
        // Keep plain text body if not JSON
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        text: responseBody,
        body: parsedBody,
        json() {
          return JSON.parse(responseBody);
        },
      });
    });

    res.on("error", reject);
    app.handle(req, res, (err) => {
      if (err) reject(err);
    });
    if (payloadBuffer) {
      req.push(payloadBuffer);
    }
    req.push(null);
  });
}

function makeDemoUserRecord(overrides = {}) {
  return {
    id: "demo-user-id",
    name: "Nexora Demo User",
    email: "demo@nexora.ai",
    role: Role.VIEWER,
    organizationId: "demo-org-id",
    isActive: true,
    emailVerified: false,
    requiresEmailVerification: false,
    googleId: null,
    refreshToken: "persisted-refresh-hash",
    organization: {
      id: "demo-org-id",
      name: "Nexora Demo University",
      slug: "nexora-demo-university",
      plan: Plan.PRO,
      isActive: true,
    },
    ...overrides,
  };
}

test("Demo VIEWER account is blocked from all CRM writes, billing, AI calling, WhatsApp, user/org admin, and notification mutations", async (t) => {
  setJwtEnv(t);
  const demoUser = makeDemoUserRecord();
  const demoToken = generateAccessToken({
    userId: demoUser.id,
    organizationId: demoUser.organizationId,
    role: Role.VIEWER,
  });

  stub(t, prisma.user, "findUnique", async () => demoUser);

  const blockedRequests = [
    { method: "POST", url: "/api/leads", body: { name: "Test", phone: "+919000000001" } },
    { method: "PATCH", url: "/api/leads/lead-1", body: { name: "Hijack" } },
    { method: "DELETE", url: "/api/leads/lead-1" },
    { method: "PATCH", url: "/api/leads/lead-1/assign", body: { assignedToId: "u-1" } },
    { method: "POST", url: "/api/leads/lead-1/payments", body: { amount: 1000 } },
    { method: "PATCH", url: "/api/followups/fu-1/complete" },
    { method: "DELETE", url: "/api/followups/fu-1" },
    { method: "POST", url: "/api/message-templates", body: { name: "Spam", category: "WELCOME", content: "Hi" } },
    { method: "POST", url: "/api/automations/rules", body: { name: "Rule", trigger: "LEAD_CREATED" } },
    { method: "POST", url: "/api/communications/whatsapp/send", body: { leadId: "lead-1", content: "Spam" } },
    { method: "POST", url: "/api/communications/voice/initiate", body: { leadId: "lead-1" } },
    { method: "POST", url: "/api/subscriptions/checkout/order", body: { plan: "PRO" } },
    { method: "POST", url: "/api/subscriptions/cancel", body: {} },
    { method: "POST", url: "/api/users", body: { name: "Evil", email: "evil@test.local", role: "ADMIN" } },
    { method: "PATCH", url: "/api/users/u-1/role", body: { role: "ADMIN" } },
    { method: "GET", url: "/api/organizations" },
    { method: "GET", url: "/api/platform-dashboard/health" },
    { method: "PATCH", url: "/api/notifications/notif-1/read" },
    { method: "PATCH", url: "/api/notifications/read-all" },
  ];

  for (const reqSpec of blockedRequests) {
    const res = await invokeApp({
      method: reqSpec.method,
      url: reqSpec.url,
      headers: { authorization: `Bearer ${demoToken}` },
      body: reqSpec.body,
    });
    assert.equal(
      res.status,
      403,
      `Expected 403 for ${reqSpec.method} ${reqSpec.url}, got ${res.status}: ${res.text}`
    );
  }
});

test("Demo account resists password takeover, password reset OTP abuse, Google linking, and logout session wiping", async (t) => {
  setJwtEnv(t);
  clearGoogleJwksCache();
  clearConsumedGoogleJtiCache();

  const demoPasswordHash = await bcrypt.hash("DemoPass!123", 4);
  const demoUser = makeDemoUserRecord({
    password: demoPasswordHash,
    emailVerified: true,
  });
  const demoToken = generateAccessToken({
    userId: demoUser.id,
    organizationId: demoUser.organizationId,
    role: Role.VIEWER,
  });

  let userUpdateCalls = 0;
  let otpCreateCalls = 0;
  let brevoFetchCalls = 0;
  const origFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = origFetch;
  });

  stub(t, prisma.user, "findUnique", async (args) => {
    if (args.where?.googleId) return null;
    if (args.where?.email === "demo@nexora.ai" || args.where?.id === demoUser.id) {
      return demoUser;
    }
    return null;
  });
  stub(t, prisma.user, "update", async () => {
    userUpdateCalls += 1;
    return demoUser;
  });
  stub(t, prisma.emailOtp, "create", async () => {
    otpCreateCalls += 1;
    return { id: "should-not-exist" };
  });

  // 1. Change password rejected with 403
  const changeRes = await invokeApp({
    method: "POST",
    url: "/api/auth/change-password",
    headers: { authorization: `Bearer ${demoToken}` },
    body: {
      currentPassword: "DemoPass!123",
      newPassword: "NewPassword!999",
      confirmPassword: "NewPassword!999",
    },
  });
  assert.equal(changeRes.status, 403);
  assert.equal(userUpdateCalls, 0);

  // 2. Forgot password produces generic 200 without creating OTP or calling Brevo
  globalThis.fetch = async (url) => {
    if (String(url).includes("brevo.com")) {
      brevoFetchCalls += 1;
    }
    throw new Error("Unexpected external fetch");
  };
  const forgotRes = await invokeApp({
    method: "POST",
    url: "/api/auth/forgot-password",
    body: { email: "demo@nexora.ai" },
  });
  assert.equal(forgotRes.status, 200);
  assert.equal(otpCreateCalls, 0);
  assert.equal(brevoFetchCalls, 0);

  // 3. Google auth & linking blocked for demo@nexora.ai
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = publicKey.export({ format: "jwk" });
  jwk.kid = "demo-kid";
  jwk.use = "sig";
  jwk.alg = "RS256";
  process.env.GOOGLE_CLIENT_ID = "demo-test-client.apps.googleusercontent.com";
  t.after(() => {
    delete process.env.GOOGLE_CLIENT_ID;
  });
  globalThis.fetch = async (url) => {
    if (String(url).includes("googleapis.com/oauth2/v3/certs")) {
      return new Response(JSON.stringify({ keys: [jwk] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };
  const headerB64 = Buffer.from(JSON.stringify({ alg: "RS256", kid: "demo-kid" })).toString("base64url");
  const payloadB64 = Buffer.from(
    JSON.stringify({
      iss: "https://accounts.google.com",
      aud: process.env.GOOGLE_CLIENT_ID,
      sub: "google-sub-attacker",
      email: "demo@nexora.ai",
      email_verified: true,
      name: "Attacker",
      jti: "jti-demo-attack-1",
      exp: Math.floor(Date.now() / 1000) + 300,
    })
  ).toString("base64url");
  const sigB64 = require("node:crypto")
    .createSign("RSA-SHA256")
    .update(`${headerB64}.${payloadB64}`)
    .sign(privateKey)
    .toString("base64url");
  const idToken = `${headerB64}.${payloadB64}.${sigB64}`;

  const googleRes = await invokeApp({
    method: "POST",
    url: "/api/auth/google",
    body: { idToken },
  });
  assert.equal(googleRes.status, 403);

  const linkRes = await invokeApp({
    method: "POST",
    url: "/api/auth/google/link",
    headers: { authorization: `Bearer ${demoToken}` },
    body: { idToken, password: "DemoPass!123" },
  });
  assert.equal(linkRes.status, 403);
  assert.equal(userUpdateCalls, 0);

  // 4. Logout preserves shared demo refreshToken instead of revoking concurrent sessions
  const logoutRes = await invokeApp({
    method: "POST",
    url: "/api/auth/logout",
    headers: { authorization: `Bearer ${demoToken}` },
  });
  assert.equal(logoutRes.status, 200);
  assert.equal(userUpdateCalls, 0);
});

test("Demo VIEWER tenant isolation scopes leads strictly to Nexora Demo University and normal users retain permissions", async (t) => {
  setJwtEnv(t);
  const demoUser = makeDemoUserRecord();
  const demoToken = generateAccessToken({
    userId: demoUser.id,
    organizationId: demoUser.organizationId,
    role: Role.VIEWER,
  });

  const queriedOrgIds = [];
  stub(t, prisma.user, "findUnique", async (args) => {
    if (args.where?.id === demoUser.id) return demoUser;
    if (args.where?.id === "normal-viewer-id") {
      return {
        id: "normal-viewer-id",
        email: "viewer@college.edu",
        role: Role.VIEWER,
        organizationId: "college-org-id",
        isActive: true,
        organization: { isActive: true },
      };
    }
    return null;
  });
  stub(t, prisma.lead, "findFirst", async (args) => {
    queriedOrgIds.push(args.where?.organizationId);
    return null;
  });

  // Cross-tenant lead lookup fails closed with 404 scoped to demo-org-id
  const crossTenantLead = await invokeApp({
    method: "GET",
    url: "/api/leads/customer-lead-99",
    headers: { authorization: `Bearer ${demoToken}` },
  });
  assert.equal(crossTenantLead.status, 404);
  assert.deepEqual(queriedOrgIds, ["demo-org-id"]);

  // Normal non-demo VIEWER can still mark their own notifications read
  const normalToken = generateAccessToken({
    userId: "normal-viewer-id",
    organizationId: "college-org-id",
    role: Role.VIEWER,
  });
  stub(t, prisma.notification, "updateMany", async () => ({ count: 1 }));
  const normalMarkAll = await invokeApp({
    method: "PATCH",
    url: "/api/notifications/read-all",
    headers: { authorization: `Bearer ${normalToken}` },
  });
  assert.equal(normalMarkAll.status, 200);

  // Normal user logout still revokes refresh token
  let normalLogoutCleared = false;
  stub(t, prisma.user, "update", async (args) => {
    if (args.where?.id === "normal-viewer-id" && args.data?.refreshToken === null) {
      normalLogoutCleared = true;
    }
    return { id: "normal-viewer-id" };
  });
  const authService = new AuthService();
  await authService.logout("normal-viewer-id");
  assert.equal(normalLogoutCleared, true);
});

test("Concurrent demo logins, independent refresh rotation, per-session logout, revocation, and expiration work without cross-session interference", async (t) => {
  setJwtEnv(t);
  const demoPasswordHash = await bcrypt.hash("PublicDemo!2026", 4);
  const demoUser = makeDemoUserRecord({
    password: demoPasswordHash,
    refreshToken: null,
  });

  stub(t, prisma.user, "findUnique", async (args) => {
    if (args.where?.email === "demo@nexora.ai" || args.where?.id === demoUser.id) {
      return { ...demoUser };
    }
    return null;
  });
  stub(t, prisma.user, "update", async (args) => {
    if (args.where?.id === demoUser.id && args.data?.refreshToken !== undefined) {
      demoUser.refreshToken = args.data.refreshToken;
    }
    if (args.where?.id === demoUser.id && args.data?.isActive !== undefined) {
      demoUser.isActive = args.data.isActive;
    }
    return { ...demoUser };
  });

  // 1. Two independent recruiters log into the demo account concurrently
  const loginA = await invokeApp({
    method: "POST",
    url: "/api/auth/login",
    body: { email: "demo@nexora.ai", password: "PublicDemo!2026" },
  });
  assert.equal(loginA.status, 200);
  const refreshA1 = loginA.body.data.refreshToken;
  const accessA1 = loginA.body.data.accessToken;

  const loginB = await invokeApp({
    method: "POST",
    url: "/api/auth/login",
    body: { email: "demo@nexora.ai", password: "PublicDemo!2026" },
  });
  assert.equal(loginB.status, 200);
  const refreshB1 = loginB.body.data.refreshToken;
  const accessB1 = loginB.body.data.accessToken;
  assert.notEqual(refreshA1, refreshB1);

  // 2. Recruiter A rotates refresh token; old token is invalidated while Recruiter B stays valid
  const refreshResA = await invokeApp({
    method: "POST",
    url: "/api/auth/refresh",
    body: { refreshToken: refreshA1 },
  });
  assert.equal(refreshResA.status, 200);
  const refreshA2 = refreshResA.body.data.refreshToken;
  assert.notEqual(refreshA2, refreshA1);

  const replayOldA = await invokeApp({
    method: "POST",
    url: "/api/auth/refresh",
    body: { refreshToken: refreshA1 },
  });
  assert.equal(replayOldA.status, 401);

  const refreshResB = await invokeApp({
    method: "POST",
    url: "/api/auth/refresh",
    body: { refreshToken: refreshB1 },
  });
  assert.equal(refreshResB.status, 200);
  const refreshB2 = refreshResB.body.data.refreshToken;

  // 3. Recruiter A logs out with their refresh token -> A is revoked, B remains valid
  const logoutA = await invokeApp({
    method: "POST",
    url: "/api/auth/logout",
    headers: { authorization: `Bearer ${accessA1}` },
    body: { refreshToken: refreshA2 },
  });
  assert.equal(logoutA.status, 200);

  const reuseRevokedA = await invokeApp({
    method: "POST",
    url: "/api/auth/refresh",
    body: { refreshToken: refreshA2 },
  });
  assert.equal(reuseRevokedA.status, 401);

  // Logout without refreshToken body also does not invalidate Recruiter B
  const logoutWithoutToken = await invokeApp({
    method: "POST",
    url: "/api/auth/logout",
    headers: { authorization: `Bearer ${accessB1}` },
  });
  assert.equal(logoutWithoutToken.status, 200);

  const refreshResBStillValid = await invokeApp({
    method: "POST",
    url: "/api/auth/refresh",
    body: { refreshToken: refreshB2 },
  });
  assert.equal(refreshResBStillValid.status, 200);
  const refreshB3 = refreshResBStillValid.body.data.refreshToken;

  // 4. Global revocation (clearing refreshToken or disabling account) invalidates all demo sessions
  demoUser.refreshToken = null;
  const globalRevokedRefresh = await invokeApp({
    method: "POST",
    url: "/api/auth/refresh",
    body: { refreshToken: refreshB3 },
  });
  assert.equal(globalRevokedRefresh.status, 401);

  // Expired refresh token is rejected cleanly
  const jwt = require("jsonwebtoken");
  const expiredRefresh = jwt.sign(
    { userId: demoUser.id, jti: "expired-demo-jti", iat: 1000, exp: 1001 },
    process.env.JWT_REFRESH_SECRET
  );
  const expiredRes = await invokeApp({
    method: "POST",
    url: "/api/auth/refresh",
    body: { refreshToken: expiredRefresh },
  });
  assert.equal(expiredRes.status, 401);
});

test("Demo provisioning script refuses to repurpose existing non-demo accounts or organizations and isolates synthetic data", async () => {
  const buildMockPrisma = ({ existingOrg = null, existingDemoUser = null, existingCounselor = null } = {}) => ({
    organization: {
      findUnique: async () => existingOrg,
      create: async (args) => ({ id: "demo-org-created", ...args.data }),
      update: async (args) => ({ id: existingOrg.id, ...args.data }),
    },
    user: {
      findUnique: async (args) => {
        if (args.where?.email === "demo@nexora.ai") return existingDemoUser;
        if (args.where?.email === "counselor.synthetic@demo.nexora.invalid") return existingCounselor;
        return null;
      },
      upsert: async (args) => ({
        id: `user-${args.where.email}`,
        email: args.where.email,
        role: args.create.role,
        organizationId: args.create.organizationId,
      }),
    },
    communicationProvider: {
      findFirst: async () => null,
      create: async () => ({ id: "prov-1" }),
    },
    messageTemplate: {
      count: async () => 1,
    },
    lead: {
      count: async () => 8,
    },
  });

  // 1. Refuses non-demo organization with same slug
  await assert.rejects(
    provisionDemoTenant(
      buildMockPrisma({
        existingOrg: {
          id: "real-org",
          slug: DEMO_ORG_SLUG,
          creationSource: OrganizationCreationSource.SELF_SERVE_OTP,
          subscriptionManagement: SubscriptionManagementType.SELF_SERVE,
          users: [],
        },
      }),
      { demoEmail: "demo@nexora.ai", demoPassword: "PublicDemo!2026" }
    ),
    /non-demo organization/i
  );

  // 2. Refuses organization containing non-demo users
  await assert.rejects(
    provisionDemoTenant(
      buildMockPrisma({
        existingOrg: {
          id: "shared-org",
          slug: DEMO_ORG_SLUG,
          creationSource: OrganizationCreationSource.SUPER_ADMIN,
          subscriptionManagement: SubscriptionManagementType.SUPER_ADMIN_MANAGED,
          users: [{ id: "u-real", email: "customer@college.edu", role: Role.ADMIN }],
        },
      }),
      { demoEmail: "demo@nexora.ai", demoPassword: "PublicDemo!2026" }
    ),
    /non-demo user/i
  );

  // 3. Refuses existing ADMIN/COUNSELOR account
  await assert.rejects(
    provisionDemoTenant(
      buildMockPrisma({
        existingDemoUser: {
          id: "u-admin",
          email: "demo@nexora.ai",
          role: Role.ADMIN,
          googleId: null,
          organizationId: "other-org",
          organization: { id: "other-org", slug: "real-customer" },
        },
      }),
      { demoEmail: "demo@nexora.ai", demoPassword: "PublicDemo!2026" }
    ),
    /non-VIEWER account/i
  );

  // 4. Refuses existing VIEWER belonging to another organization
  await assert.rejects(
    provisionDemoTenant(
      buildMockPrisma({
        existingDemoUser: {
          id: "u-other-viewer",
          email: "demo@nexora.ai",
          role: Role.VIEWER,
          googleId: null,
          organizationId: "other-org",
          organization: { id: "other-org", slug: "nexora-university" },
        },
      }),
      { demoEmail: "demo@nexora.ai", demoPassword: "PublicDemo!2026" }
    ),
    /another organization/i
  );

  // 5. Succeeds cleanly on fresh isolated Nexora Demo University tenant
  const result = await provisionDemoTenant(buildMockPrisma(), {
    demoEmail: "demo@nexora-demo.ai",
    demoPassword: "PublicDemo!2026",
  });
  assert.equal(result.organization.slug, DEMO_ORG_SLUG);
  assert.equal(result.demoUser.role, Role.VIEWER);
  assert.equal(result.demoUser.email, "demo@nexora-demo.ai");
});

test("Setting DEMO_USER_EMAIL to demo@nexora-demo.ai protects both demo@nexora-demo.ai and existing demo@nexora.ai", async (t) => {
  setJwtEnv(t);
  const prevDemoEmail = process.env.DEMO_USER_EMAIL;
  process.env.DEMO_USER_EMAIL = "demo@nexora-demo.ai";
  t.after(() => {
    if (prevDemoEmail === undefined) delete process.env.DEMO_USER_EMAIL;
    else process.env.DEMO_USER_EMAIL = prevDemoEmail;
  });

  const newDemo = makeDemoUserRecord({
    id: "new-demo-id",
    email: "demo@nexora-demo.ai",
  });
  const legacyDemo = makeDemoUserRecord({
    id: "legacy-demo-id",
    email: "demo@nexora.ai",
    organizationId: "nexora-university-id",
  });

  stub(t, prisma.user, "findUnique", async (args) => {
    if (args.where?.id === newDemo.id) return newDemo;
    if (args.where?.id === legacyDemo.id) return legacyDemo;
    return null;
  });

  for (const account of [newDemo, legacyDemo]) {
    const token = generateAccessToken({
      userId: account.id,
      organizationId: account.organizationId,
      role: Role.VIEWER,
    });
    const pwRes = await invokeApp({
      method: "POST",
      url: "/api/auth/change-password",
      headers: { authorization: `Bearer ${token}` },
      body: {
        currentPassword: "OldPassword!123",
        newPassword: "NewPassword!999",
        confirmPassword: "NewPassword!999",
      },
    });
    assert.equal(pwRes.status, 403, `Expected 403 change-password for ${account.email}`);

    const notifRes = await invokeApp({
      method: "PATCH",
      url: "/api/notifications/read-all",
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(notifRes.status, 403, `Expected 403 notification mutation for ${account.email}`);
  }
});

