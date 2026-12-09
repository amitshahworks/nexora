"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { PassThrough } = require("node:stream");
const { test } = require("node:test");
const dotenv = require("dotenv");

function assertIsolatedLocalPostgresUrl(env) {
  if (env.NODE_ENV !== "test") {
    throw new Error("Local PostgreSQL integration tests require NODE_ENV=test.");
  }
  if (env.NEXORA_LOCAL_TEST_CONFIRMATION !== "I_CONFIRM_LOCAL_ISOLATED_POSTGRES") {
    throw new Error(
      "Local PostgreSQL integration tests require NEXORA_LOCAL_TEST_CONFIRMATION=I_CONFIRM_LOCAL_ISOLATED_POSTGRES."
    );
  }
  const localUrl = env.LOCAL_TEST_DATABASE_URL;
  if (!localUrl || typeof localUrl !== "string") {
    throw new Error("LOCAL_TEST_DATABASE_URL is required.");
  }

  const parsed = new URL(localUrl);
  if (parsed.protocol !== "postgresql:" && parsed.protocol !== "postgres:") {
    throw new Error("LOCAL_TEST_DATABASE_URL must be a postgresql:// URL.");
  }
  if (parsed.hostname !== "127.0.0.1" && parsed.hostname !== "localhost") {
    throw new Error(
      `Refusing non-local database host ${parsed.hostname}; only localhost/127.0.0.1 is allowed.`
    );
  }
  if (parsed.pathname !== "/nexora_local_test") {
    throw new Error(
      `Refusing unexpected local database ${parsed.pathname}; expected /nexora_local_test.`
    );
  }

  // Explicitly ensure backend/.env DATABASE_URL is never targeted.
  const backendEnvPath = path.resolve(__dirname, "../../.env");
  if (fs.existsSync(backendEnvPath)) {
    const appEnv = dotenv.parse(fs.readFileSync(backendEnvPath, "utf8"));
    if (appEnv.DATABASE_URL && appEnv.DATABASE_URL.trim() === localUrl.trim()) {
      throw new Error("LOCAL_TEST_DATABASE_URL must never match backend/.env DATABASE_URL.");
    }
  }

  return localUrl;
}

test("NEXORA Isolated Local PostgreSQL Integration Suite", async (t) => {
  const localDatabaseUrl = assertIsolatedLocalPostgresUrl(process.env);
  process.env.DATABASE_URL = localDatabaseUrl;
  process.env.JWT_SECRET =
    process.env.JWT_SECRET || "local-integration-jwt-secret-min-32-chars-ok";
  process.env.JWT_REFRESH_SECRET =
    process.env.JWT_REFRESH_SECRET ||
    "local-integration-refresh-secret-min-32-chars-ok";

  const {
    ActivityType,
    AutomationActionType,
    AutomationExecutionStatus,
    AutomationTrigger,
    CommunicationChannel,
    CommunicationProviderType,
    CommunicationStatus,
    FollowUpStatus,
    LeadStage,
    LeadStatus,
    MessageTemplateCategory,
    Plan,
    Role,
  } = require("@prisma/client");
  const { prisma } = require("../../dist/src/config/prisma.js");
  const { LeadService } = require("../../dist/src/modules/lead/lead.service.js");
  const {
    FollowUpService,
  } = require("../../dist/src/modules/followup/followup.service.js");
  const {
    CommunicationService,
  } = require("../../dist/src/modules/communication/communication.service.js");
  const {
    AutomationService,
  } = require("../../dist/src/modules/automation/automation.service.js");
  const app = require("../../dist/src/app.js").default;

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
          // Keep text body
        }
        resolve({
          status: res.statusCode,
          headers: res.getHeaders(),
          body: parsedBody,
        });
      });

      app.handle(req, res, (err) => {
        if (err) reject(err);
      });

      if (payloadBuffer) {
        req.push(payloadBuffer);
      }
      req.push(null);
    });
  }

  const runSuffix = crypto.randomBytes(4).toString("hex");
  const createdOrgIds = [];
  const createdSuperAdminIds = [];

  t.after(async () => {
    // Clean up only rows created by this test run in reverse FK order.
    if (createdOrgIds.length > 0) {
      await prisma.automationExecution.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.automationRule.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.communicationLog.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.messageTemplate.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.communicationProvider.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.notification.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.leadActivity.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.followUp.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.leadDocument.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.leadNote.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.subscriptionAuditLog.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.subscriptionPayment.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.subscriptionWebhookEvent.deleteMany({});
      await prisma.admissionPayment.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.lead.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.user.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.organization.deleteMany({
        where: { id: { in: createdOrgIds } },
      });
    }
    if (createdSuperAdminIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdSuperAdminIds } },
      });
    }
    await prisma.$disconnect();
  });

  async function seedTwoTenants(tag) {
    const orgA = await prisma.organization.create({
      data: {
        name: `Local Test Academy A ${tag}`,
        slug: `local-a-${tag}-${runSuffix}`,
        plan: Plan.PRO,
        isActive: true,
      },
    });
    const orgB = await prisma.organization.create({
      data: {
        name: `Local Test Academy B ${tag}`,
        slug: `local-b-${tag}-${runSuffix}`,
        plan: Plan.FREE,
        isActive: true,
      },
    });
    createdOrgIds.push(orgA.id, orgB.id);

    const adminA = await prisma.user.create({
      data: {
        organizationId: orgA.id,
        name: "Admin A",
        email: `admin-a-${tag}-${runSuffix}@nexora.local`,
        password: "hashed-not-used-in-service-test",
        role: Role.ADMIN,
      },
    });
    const counselorA = await prisma.user.create({
      data: {
        organizationId: orgA.id,
        name: "Counselor A",
        email: `counselor-a-${tag}-${runSuffix}@nexora.local`,
        password: "hashed-not-used-in-service-test",
        role: Role.COUNSELOR,
      },
    });
    const counselorA2 = await prisma.user.create({
      data: {
        organizationId: orgA.id,
        name: "Counselor A2",
        email: `counselor-a2-${tag}-${runSuffix}@nexora.local`,
        password: "hashed-not-used-in-service-test",
        role: Role.COUNSELOR,
      },
    });
    const adminB = await prisma.user.create({
      data: {
        organizationId: orgB.id,
        name: "Admin B",
        email: `admin-b-${tag}-${runSuffix}@nexora.local`,
        password: "hashed-not-used-in-service-test",
        role: Role.ADMIN,
      },
    });

    return { orgA, orgB, adminA, counselorA, counselorA2, adminB };
  }

  await t.test(
    "lead lifecycle, atomic activity/notification, and cross-tenant isolation against real PostgreSQL",
    async () => {
      const { orgA, orgB, adminA, counselorA, counselorA2, adminB } =
        await seedTwoTenants("crm");
      const leadService = new LeadService();

      const created = await leadService.createLead(
        orgA.id,
        adminA.id,
        Role.ADMIN,
        {
          name: "Riya Sharma",
          phone: "+919800000111",
          email: "riya@example.com",
          source: "Website",
          notes: "MBA Fall Intake enquiry",
          assignedToId: counselorA.id,
        }
      );

      assert.equal(created.organizationId, orgA.id);
      assert.equal(created.assignedToId, counselorA.id);

      const activities = await prisma.leadActivity.findMany({
        where: { leadId: created.id },
      });
      const notifications = await prisma.notification.findMany({
        where: { organizationId: orgA.id, entityId: created.id },
      });
      assert.ok(activities.some((a) => a.type === ActivityType.CREATED));
      assert.ok(notifications.length >= 1);

      // Cross-tenant admin cannot read Org A's lead
      await assert.rejects(
        () =>
          leadService.getLeadById(
            orgB.id,
            adminB.id,
            Role.ADMIN,
            created.id
          ),
        { statusCode: 404 }
      );

      // Unassigned sibling counselor cannot read Counselor A's lead
      await assert.rejects(
        () =>
          leadService.getLeadById(
            orgA.id,
            counselorA2.id,
            Role.COUNSELOR,
            created.id
          ),
        { statusCode: 404 }
      );

      // Stage payment -> admission completion syncs status in DB
      await leadService.updateLeadStage(
        orgA.id,
        counselorA.id,
        Role.COUNSELOR,
        created.id,
        { stage: LeadStage.PAYMENT_PENDING }
      );
      const afterAdmission = await leadService.updateLeadStage(
        orgA.id,
        counselorA.id,
        Role.COUNSELOR,
        created.id,
        { stage: LeadStage.ADMISSION_DONE }
      );
      assert.equal(afterAdmission.stage, LeadStage.ADMISSION_DONE);
      assert.equal(afterAdmission.status, LeadStatus.ADMISSION_DONE);
    }
  );

  await t.test(
    "AI admission calling, outcome -> follow-up creation, and automation execution persist atomically in PostgreSQL",
    async () => {
      const { orgA, adminA, counselorA } = await seedTwoTenants("ai");
      const commService = new CommunicationService();
      const automationService = new AutomationService();
      const leadService = new LeadService();
      const followUpService = new FollowUpService();

      const whatsappProv = await prisma.communicationProvider.create({
        data: {
          organizationId: orgA.id,
          name: "Mock WhatsApp",
          channel: CommunicationChannel.WHATSAPP,
          provider: CommunicationProviderType.MOCK,
          isDefault: true,
          isActive: true,
          encryptedConfig: { simulated: true },
        },
      });
      assert.ok(whatsappProv.id);

      await prisma.communicationProvider.create({
        data: {
          organizationId: orgA.id,
          name: "Mock AI Voice",
          channel: CommunicationChannel.VOICE,
          provider: CommunicationProviderType.MOCK,
          isDefault: true,
          isActive: true,
          encryptedConfig: { simulated: true },
        },
      });

      const template = await prisma.messageTemplate.create({
        data: {
          organizationId: orgA.id,
          name: "Welcome Admission Enquiry",
          category: MessageTemplateCategory.WELCOME,
          content: "Hi {{leadName}}, welcome to {{organizationName}}!",
          isActive: true,
          createdById: adminA.id,
        },
      });

      const rule = await automationService.createRule(orgA.id, adminA.id, {
        name: "Auto Welcome Lead",
        trigger: AutomationTrigger.LEAD_CREATED,
        actionType: AutomationActionType.SEND_WHATSAPP_TEMPLATE,
        templateId: template.id,
        isActive: true,
      });
      assert.ok(rule.id);

      const lead = await leadService.createLead(
        orgA.id,
        adminA.id,
        Role.ADMIN,
        {
          name: "Kabir Patel",
          phone: "+919811112222",
          email: "kabir@example.com",
          source: "Campaign",
          notes: "Enquired about B.Tech AI",
          assignedToId: counselorA.id,
        }
      );

      // Automation rule should have fired and persisted a COMPLETED execution + outbound WhatsApp log
      const executions = await prisma.automationExecution.findMany({
        where: {
          organizationId: orgA.id,
          leadId: lead.id,
          automationRuleId: rule.id,
        },
      });
      assert.equal(executions.length, 1);
      assert.equal(executions[0].status, AutomationExecutionStatus.COMPLETED);

      // Initiate AI Admission Call
      const callLog = await commService.initiateVoiceCall({
        organizationId: orgA.id,
        leadId: lead.id,
        userId: counselorA.id,
        purpose: "Scholarship & Admission Interview",
      });
      assert.equal(callLog.channel, CommunicationChannel.VOICE);
      assert.equal(callLog.status, CommunicationStatus.PROCESSING);
      assert.equal(callLog.metadata.aiPowered, true);
      assert.ok(callLog.metadata.aiScript.includes("Kabir Patel"));

      // Record AI Call Outcome with automatic follow-up + stage update to PAYMENT_PENDING
      const updatedCall = await commService.updateCallOutcome(
        { organizationId: orgA.id, userId: counselorA.id, role: Role.COUNSELOR },
        callLog.id,
        {
          outcome: "INTERESTED",
          notes: "Applicant ready for fee payment link",
          durationSeconds: 140,
          scheduleFollowUp: true,
          updateStage: LeadStage.PAYMENT_PENDING,
        }
      );
      assert.equal(updatedCall.status, CommunicationStatus.DELIVERED);
      assert.equal(updatedCall.metadata.outcome, "INTERESTED");
      assert.ok(updatedCall.metadata.followUpId);

      const followUps = await followUpService.getLeadFollowUps(
        { organizationId: orgA.id, userId: counselorA.id, role: Role.COUNSELOR },
        lead.id
      );
      assert.equal(followUps.length, 1);
      assert.equal(followUps[0].status, FollowUpStatus.PENDING);

      const refreshedLead = await prisma.lead.findUnique({
        where: { id: lead.id },
      });
      assert.equal(refreshedLead.stage, LeadStage.PAYMENT_PENDING);
    }
  );

  await t.test(
    "Express HTTP workflows verify OTP registration, all 4 roles, AI calling, automations, and plan display against PostgreSQL",
    async () => {
      const regEmail = `e2e-admin-${runSuffix}@nexora.local`;
      const prevBrevoKey = process.env.BREVO_API_KEY;
      const prevFromAddr = process.env.EMAIL_FROM_ADDRESS;
      const prevFetch = globalThis.fetch;
      let capturedOtp = null;
      process.env.BREVO_API_KEY = "test-brevo-key";
      process.env.EMAIL_FROM_ADDRESS = "no-reply@nexora.local";
      globalThis.fetch = async (url, init) => {
        if (String(url).includes("api.brevo.com")) {
          const parsed = JSON.parse(String(init.body));
          const match = /\b(\d{6})\b/.exec(parsed.textContent || "");
          capturedOtp = match ? match[1] : null;
          return { ok: true, status: 201, json: async () => ({ messageId: "test" }) };
        }
        return prevFetch(url, init);
      };
      try {
        const otpReqRes = await invokeApp({
          method: "POST",
          url: "/api/auth/register/request-otp",
          body: {
            organizationName: `E2E College ${runSuffix}`,
            name: "E2E Admin",
            email: regEmail,
            password: "TestPassword!2026",
            confirmPassword: "TestPassword!2026",
          },
        });
        assert.equal(otpReqRes.status, 200);
        assert.ok(capturedOtp);
      } finally {
        globalThis.fetch = prevFetch;
        if (prevBrevoKey === undefined) delete process.env.BREVO_API_KEY;
        else process.env.BREVO_API_KEY = prevBrevoKey;
        if (prevFromAddr === undefined) delete process.env.EMAIL_FROM_ADDRESS;
        else process.env.EMAIL_FROM_ADDRESS = prevFromAddr;
      }

      const regRes = await invokeApp({
        method: "POST",
        url: "/api/auth/register/verify-otp",
        body: {
          email: regEmail,
          otp: capturedOtp,
        },
      });
      assert.equal(regRes.status, 201);
      const adminToken = regRes.body.data.accessToken;
      const orgId = regRes.body.data.organization.id;
      assert.equal(regRes.body.data.organization.plan, "FREE");
      createdOrgIds.push(orgId);

      // /users/me exposes organization plan
      const meRes = await invokeApp({
        method: "GET",
        url: "/api/users/me",
        headers: { authorization: `Bearer ${adminToken}` },
      });
      assert.equal(meRes.status, 200);
      assert.equal(meRes.body.data.organization.plan, "FREE");

      // Create counselor (2nd active user on FREE succeeds; 3rd user rejected with PLAN_LIMIT_REACHED)
      const counselorEmail = `e2e-counselor-${runSuffix}@nexora.local`;
      const viewerEmail = `e2e-viewer-${runSuffix}@nexora.local`;
      const counselorCreate = await invokeApp({
        method: "POST",
        url: "/api/users",
        headers: { authorization: `Bearer ${adminToken}` },
        body: {
          name: "E2E Counselor",
          email: counselorEmail,
          password: "TestPassword!2026",
          role: "COUNSELOR",
        },
      });
      assert.equal(counselorCreate.status, 201);
      const counselorId = counselorCreate.body.data.id;

      const blockedThirdUser = await invokeApp({
        method: "POST",
        url: "/api/users",
        headers: { authorization: `Bearer ${adminToken}` },
        body: {
          name: "Blocked Viewer",
          email: viewerEmail,
          password: "TestPassword!2026",
          role: "VIEWER",
        },
      });
      assert.equal(blockedThirdUser.status, 403);
      assert.equal(blockedThirdUser.body.code, "PLAN_LIMIT_REACHED");

      // FREE plan blocks AI calling before upgrade
      const leadCreateRes = await invokeApp({
        method: "POST",
        url: "/api/leads",
        headers: { authorization: `Bearer ${adminToken}` },
        body: {
          name: "Aarav Mehta",
          phone: "+919844556677",
          email: "aarav@example.com",
          source: "Referral",
          assignedToId: counselorId,
        },
      });
      assert.equal(leadCreateRes.status, 201);
      const leadId = leadCreateRes.body.data.id;

      const freeCallDenied = await invokeApp({
        method: "POST",
        url: "/api/communications/voice/initiate",
        headers: { authorization: `Bearer ${adminToken}` },
        body: { leadId, purpose: "Should be blocked on FREE" },
      });
      assert.equal(freeCallDenied.status, 403);
      assert.equal(freeCallDenied.body.code, "FEATURE_NOT_AVAILABLE");

      // Upgrade org via Razorpay Test-Mode checkout verification
      process.env.RAZORPAY_KEY_ID = "rzp_test_local_pg_key";
      process.env.RAZORPAY_KEY_SECRET = "local_pg_razorpay_secret_1234";
      process.env.RAZORPAY_WEBHOOK_SECRET = "local_pg_webhook_secret_5678";
      const prevFetchForRzp = globalThis.fetch;
      globalThis.fetch = async (url, init) => {
        if (String(url).includes("api.razorpay.com/v1/orders")) {
          const parsed = JSON.parse(String(init.body));
          return {
            ok: true,
            status: 200,
            json: async () => ({
              id: `order_pg_${runSuffix}`,
              amount: parsed.amount,
              currency: "INR",
            }),
          };
        }
        if (String(url).includes("api.razorpay.com/v1/payments/")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              id: `pay_pg_${runSuffix}`,
              order_id: `order_pg_${runSuffix}`,
              status: "captured",
              amount: 149900,
              currency: "INR",
            }),
          };
        }
        return prevFetchForRzp(url, init);
      };
      try {
        const orderRes = await invokeApp({
          method: "POST",
          url: "/api/subscriptions/checkout/order",
          headers: { authorization: `Bearer ${adminToken}` },
          body: { plan: "PRO" },
        });
        assert.equal(orderRes.status, 201);
        assert.equal(orderRes.body.data.amountInPaise, 149900);

        const orderId = orderRes.body.data.orderId;
        const paymentId = `pay_pg_${runSuffix}`;
        const sig = crypto
          .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
          .update(`${orderId}|${paymentId}`)
          .digest("hex");

        const verifyRes = await invokeApp({
          method: "POST",
          url: "/api/subscriptions/checkout/verify",
          headers: { authorization: `Bearer ${adminToken}` },
          body: { orderId, paymentId, signature: sig },
        });
        assert.equal(verifyRes.status, 200);
        assert.equal(verifyRes.body.data.effectivePlan, "PRO");
      } finally {
        globalThis.fetch = prevFetchForRzp;
      }

      // Now PRO is active: 3rd active user (VIEWER) succeeds
      const viewerCreate = await invokeApp({
        method: "POST",
        url: "/api/users",
        headers: { authorization: `Bearer ${adminToken}` },
        body: {
          name: "E2E Viewer",
          email: viewerEmail,
          password: "TestPassword!2026",
          role: "VIEWER",
        },
      });
      assert.equal(viewerCreate.status, 201);

      // Configure mock voice provider + initiate AI call + record outcome
      const voiceProvRes = await invokeApp({
        method: "POST",
        url: "/api/communications/providers",
        headers: { authorization: `Bearer ${adminToken}` },
        body: {
          name: "Mock Voice",
          channel: "VOICE",
          provider: "MOCK",
          isDefault: true,
          isActive: true,
        },
      });
      assert.equal(voiceProvRes.status, 201);

      // Counselor signs in and initiates AI admission call
      const counselorLogin = await invokeApp({
        method: "POST",
        url: "/api/auth/login",
        body: { email: counselorEmail, password: "TestPassword!2026" },
      });
      assert.equal(counselorLogin.status, 200);
      assert.equal(counselorLogin.body.data.user.organizationPlan, "PRO");
      const counselorToken = counselorLogin.body.data.accessToken;

      const aiCallRes = await invokeApp({
        method: "POST",
        url: "/api/communications/voice/initiate",
        headers: { authorization: `Bearer ${counselorToken}` },
        body: {
          leadId,
          purpose: "Verify scholarship eligibility and schedule campus visit",
        },
      });
      assert.equal(aiCallRes.status, 200);
      assert.equal(aiCallRes.body.data.metadata.aiPowered, true);

      // Viewer reads leads cleanly, but write operations are rejected 403
      const viewerLogin = await invokeApp({
        method: "POST",
        url: "/api/auth/login",
        body: { email: viewerEmail, password: "TestPassword!2026" },
      });
      assert.equal(viewerLogin.status, 200);
      const viewerToken = viewerLogin.body.data.accessToken;

      const viewerLeadsRes = await invokeApp({
        method: "GET",
        url: "/api/leads",
        headers: { authorization: `Bearer ${viewerToken}` },
      });
      assert.equal(viewerLeadsRes.status, 200);
      assert.equal(viewerLeadsRes.body.data.leads.length, 1);

      const viewerDeniedCall = await invokeApp({
        method: "POST",
        url: "/api/communications/voice/initiate",
        headers: { authorization: `Bearer ${viewerToken}` },
        body: { leadId, purpose: "Should be denied" },
      });
      assert.equal(viewerDeniedCall.status, 403);

      // SUPER_ADMIN signs in, accesses platform health & orgs, denied tenant followups/notifications
      const bcrypt = require("bcrypt");
      const saPasswordHash = await bcrypt.hash("SuperSecret!2026", 10);
      const superAdmin = await prisma.user.create({
        data: {
          organizationId: null,
          name: "E2E Super Admin",
          email: `e2e-sa-${runSuffix}@nexora.local`,
          password: saPasswordHash,
          role: Role.SUPER_ADMIN,
        },
      });
      createdSuperAdminIds.push(superAdmin.id);

      const saLogin = await invokeApp({
        method: "POST",
        url: "/api/auth/login",
        body: { email: superAdmin.email, password: "SuperSecret!2026" },
      });
      assert.equal(saLogin.status, 200);
      const saToken = saLogin.body.data.accessToken;

      const healthRes = await invokeApp({
        method: "GET",
        url: "/api/platform-dashboard/health",
        headers: { authorization: `Bearer ${saToken}` },
      });
      assert.equal(healthRes.status, 200);
      assert.equal(healthRes.body.data.overallStatus, "HEALTHY");

      const saNotifDenied = await invokeApp({
        method: "GET",
        url: "/api/notifications",
        headers: { authorization: `Bearer ${saToken}` },
      });
      assert.equal(saNotifDenied.status, 403);

      // Record an Admission Payment -> verify summary & automatic ADMISSION_DONE transition in PostgreSQL
      const payCreateRes = await invokeApp({
        method: "POST",
        url: `/api/leads/${leadId}/payments`,
        headers: { authorization: `Bearer ${counselorToken}` },
        body: {
          amount: 45000,
          status: "PAID",
          method: "UPI",
          referenceNumber: "TXN-LOCAL-900",
          notes: "Full admission fee",
          markAdmissionDone: true,
        },
      });
      assert.equal(payCreateRes.status, 201);
      assert.equal(payCreateRes.body.data.amount, 45000);

      const payListRes = await invokeApp({
        method: "GET",
        url: `/api/leads/${leadId}/payments`,
        headers: { authorization: `Bearer ${viewerToken}` },
      });
      assert.equal(payListRes.status, 200);
      assert.equal(payListRes.body.data.summary.totalPaid, 45000);

      const paidLead = await prisma.lead.findUnique({ where: { id: leadId } });
      assert.equal(paidLead.stage, LeadStage.ADMISSION_DONE);
      assert.equal(paidLead.status, LeadStatus.ADMISSION_DONE);
    }
  );

  await t.test(
    "PostgreSQL SELECT FOR UPDATE prevents concurrent lead/user limit bypass and enforces webhook idempotency & safe expiry downgrade",
    async () => {
      const { LeadService } = require("../../dist/src/modules/lead/lead.service.js");
      const { UserService } = require("../../dist/src/modules/user/user.service.js");
      const { SubscriptionService } = require("../../dist/src/modules/subscription/subscription.service.js");

      const leadSvc = new LeadService();
      leadSvc.automationExecutor.execute = async () => ({ executed: false });
      const userSvc = new UserService();
      const subSvc = new SubscriptionService();

      const org = await prisma.organization.create({
        data: {
          name: `Concurrent Quota Org ${runSuffix}`,
          slug: `concurrent-quota-${runSuffix}`,
          plan: Plan.FREE,
          creationSource: "SELF_SERVE_OTP",
          subscriptionManagement: "SELF_SERVE",
          subscriptionStatus: "FREE",
          isActive: true,
        },
      });
      createdOrgIds.push(org.id);

      const adminUser = await prisma.user.create({
        data: {
          organizationId: org.id,
          name: "Quota Admin",
          email: `quota-admin-${runSuffix}@nexora.local`,
          password: "hash",
          role: Role.ADMIN,
          isActive: true,
        },
      });

      // Pre-fill 49 leads cleanly
      await prisma.lead.createMany({
        data: Array.from({ length: 49 }, (_, i) => ({
          organizationId: org.id,
          name: `Pre Lead ${i + 1}`,
          phone: `+919800000${String(i).padStart(3, "0")}`,
        })),
      });

      // Fire 5 concurrent createLead requests at 49/50 quota -> strictly 1 must succeed!
      const leadAttempts = await Promise.allSettled(
        Array.from({ length: 5 }, (_, i) =>
          leadSvc.createLead(org.id, adminUser.id, Role.ADMIN, {
            name: `Race Lead ${i + 1}`,
            phone: `+91989999000${i}`,
          })
        )
      );
      const leadSuccesses = leadAttempts.filter((r) => r.status === "fulfilled");
      const leadRejected = leadAttempts.filter((r) => r.status === "rejected");
      assert.equal(leadSuccesses.length, 1);
      assert.equal(leadRejected.length, 4);
      for (const rej of leadRejected) {
        assert.equal(rej.reason.code, "PLAN_LIMIT_REACHED");
      }
      const totalLeadsInDb = await prisma.lead.count({ where: { organizationId: org.id } });
      assert.equal(totalLeadsInDb, 50);

      // Fire 3 concurrent createUser requests at 1/2 active user quota -> strictly 1 must succeed!
      const userAttempts = await Promise.allSettled(
        Array.from({ length: 3 }, (_, i) =>
          userSvc.createUser(Role.ADMIN, org.id, {
            name: `Race User ${i + 1}`,
            email: `race-user-${i}-${runSuffix}@nexora.local`,
            password: "StrongPassword!2026",
            role: Role.COUNSELOR,
          })
        )
      );
      const userSuccesses = userAttempts.filter((r) => r.status === "fulfilled");
      const userRejected = userAttempts.filter((r) => r.status === "rejected");
      assert.equal(userSuccesses.length, 1);
      assert.equal(userRejected.length, 2);
      const totalUsersInDb = await prisma.user.count({
        where: { organizationId: org.id, isActive: true },
      });
      assert.equal(totalUsersInDb, 2);

      // Test Razorpay webhook idempotency & auto-expiry preserving all 50 leads
      process.env.RAZORPAY_KEY_SECRET = "local_pg_secret";
      process.env.RAZORPAY_WEBHOOK_SECRET = "local_pg_wh_secret";
      await prisma.subscriptionPayment.create({
        data: {
          organizationId: org.id,
          initiatedById: adminUser.id,
          plan: Plan.PRO,
          amount: "1499.00",
          currency: "INR",
          status: "CREATED",
          mode: "TEST",
          gateway: "RAZORPAY",
          gatewayOrderId: `order_wh_pg_${runSuffix}`,
          receiptNumber: `RCP-WH-${runSuffix}`,
        },
      });

      const whBody = Buffer.from(
        JSON.stringify({
          event: "payment.captured",
          payload: {
            payment: {
              entity: {
                id: `pay_wh_pg_${runSuffix}`,
                order_id: `order_wh_pg_${runSuffix}`,
                status: "captured",
                amount: 149900,
                currency: "INR",
              },
            },
          },
        }),
        "utf8"
      );
      const whSig = crypto
        .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(whBody)
        .digest("hex");

      const firstWh = await subSvc.handleRazorpayWebhook(whBody, whSig, `evt_pg_${runSuffix}`);
      assert.equal(firstWh.processed, true);
      assert.equal(firstWh.duplicate, false);

      const dupWh = await subSvc.handleRazorpayWebhook(whBody, whSig, `evt_pg_${runSuffix}`);
      assert.equal(dupWh.duplicate, true);
      assert.equal(dupWh.processed, false);

      // Simulate expired PRO -> safe downgrade to FREE without deleting leads
      await prisma.organization.update({
        where: { id: org.id },
        data: { currentPeriodEnd: new Date(Date.now() - 60_000) },
      });
      const afterExpiry = await subSvc.getOrganizationSubscriptionSummary(org.id);
      assert.equal(afterExpiry.effectivePlan, Plan.FREE);
      assert.equal(afterExpiry.subscriptionStatus, "EXPIRED");
      assert.equal(afterExpiry.usage.leadsCount, 50);

      const auditCount = await prisma.subscriptionAuditLog.count({
        where: { organizationId: org.id, action: "EXPIRED_DOWNGRADE" },
      });
      assert.equal(auditCount, 1);
    }
  );
});
