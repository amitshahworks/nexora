"use strict";

const assert = require("node:assert/strict");
const {
  createHmac,
  createSign,
  generateKeyPairSync,
  randomBytes,
} = require("node:crypto");
const http = require("node:http");
const { PassThrough, Readable } = require("node:stream");
const { test } = require("node:test");

const {
  ActivityType,
  AdmissionPaymentStatus,
  AutomationActionType,
  AutomationExecutionStatus,
  AutomationTrigger,
  CommunicationChannel,
  CommunicationDirection,
  CommunicationProviderType,
  CommunicationStatus,
  EmailOtpPurpose,
  FollowUpStatus,
  LeadStage,
  LeadStatus,
  PaymentMethod,
  Plan,
  Role,
  SubscriptionPaymentMode,
  SubscriptionStatus,
} = require("@prisma/client");
const { SubscriptionService, subscriptionService } = require("../dist/src/modules/subscription/subscription.service.js");
const { clearGoogleJwksCache } = require("../dist/src/modules/auth/google-auth.helper.js");
const { clearConsumedGoogleJtiCache } = require("../dist/src/modules/auth/auth.service.js");
const {
  clearEmailDomainCache,
  normalizeAndValidateEmailSyntax,
  setEmailDnsResolverForTests,
  verifyEmailDomainDeliverable,
} = require("../dist/src/modules/auth/email-validation.helper.js");

const { prisma } = require("../dist/src/config/prisma.js");
const { AppError } = require("../dist/src/utils/app-error.js");
const { AuthService } = require("../dist/src/modules/auth/auth.service.js");
const { UserService } = require("../dist/src/modules/user/user.service.js");
const { LeadService } = require("../dist/src/modules/lead/lead.service.js");
const { LeadController } = require("../dist/src/modules/lead/lead.controller.js");
const { FollowUpService } = require("../dist/src/modules/followup/followup.service.js");
const { DocumentService } = require("../dist/src/modules/document/document.service.js");
const { DashboardService } = require("../dist/src/modules/dashboard/dashboard.service.js");
const { OrganizationService } = require("../dist/src/modules/organization/organization.service.js");
const {
  CommunicationService,
  signVoiceCallbackToken,
} = require("../dist/src/modules/communication/communication.service.js");
const {
  TwilioCommunicationProvider,
} = require("../dist/src/modules/communication/providers/twilio-communication.provider.js");
const {
  generateAiAdmissionCallPlan,
  generateAiConversationTurn,
} = require("../dist/src/modules/communication/ai-calling.service.js");
const { PaymentService } = require("../dist/src/modules/payment/payment.service.js");
const { CommunicationProviderFactory } = require("../dist/src/modules/communication/communication-provider.factory.js");
const {
  encryptProviderConfig,
  decryptProviderConfig,
  extractSafeProviderHints,
} = require("../dist/src/modules/communication/communication-crypto.js");
const { MessageTemplateService } = require("../dist/src/modules/message-template/message-template.service.js");
const { AutomationExecutor } = require("../dist/src/modules/automation/automation.executor.js");
const { AutomationService } = require("../dist/src/modules/automation/automation.service.js");
const { AutomationEvent } = require("../dist/src/modules/automation/automation.events.js");
const { documentUpload } = require("../dist/src/middlewares/upload.middleware.js");

const { generateAccessToken } = require("../dist/src/utils/jwt.js");
const app = require("../dist/src/app.js").default;

const followUpRoutes = require("../dist/src/modules/followup/followup.routes.js").default;
const notificationRoutes = require("../dist/src/modules/notification/notification.routes.js").default;
const documentRoutes = require("../dist/src/modules/document/document.routes.js").default;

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

function createMultipartDocRequest({ filename, content, mimeType }) {
  const boundary = "----NexoraDocUploadBoundary";
  const parts = [];
  if (filename !== undefined) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\n` +
          `Content-Disposition: form-data; name="file"; filename="${filename}"\r\n` +
          `Content-Type: ${mimeType}\r\n\r\n`
      )
    );
    parts.push(Buffer.isBuffer(content) ? content : Buffer.from(content ?? ""));
    parts.push(Buffer.from("\r\n"));
  }
  parts.push(Buffer.from(`--${boundary}--\r\n`));
  const body = Buffer.concat(parts);
  const req = Readable.from([body]);
  req.headers = {
    "content-type": `multipart/form-data; boundary=${boundary}`,
    "content-length": String(body.length),
  };
  req.method = "POST";
  return req;
}

const adminA = {
  organizationId: "org-a",
  userId: "admin-a",
  role: Role.ADMIN,
};

const counselorA = {
  organizationId: "org-a",
  userId: "counselor-a",
  role: Role.COUNSELOR,
};

test("FollowUpService today/upcoming/overdue queries omit user password and refreshToken", async (t) => {
  const capturedIncludes = [];
  stub(t, prisma.followUp, "findMany", async (args) => {
    capturedIncludes.push(args.include);
    return [];
  });

  const service = new FollowUpService();
  await service.getTodayFollowUps(adminA);
  await service.getUpcomingFollowUps(adminA);
  await service.getOverdueFollowUps(adminA);

  assert.equal(capturedIncludes.length, 3);
  for (const include of capturedIncludes) {
    assert.notEqual(include.user, true);
    assert.deepEqual(include.user.select, {
      id: true,
      name: true,
      email: true,
    });
    assert.equal(Object.hasOwn(include.user.select, "password"), false);
    assert.equal(Object.hasOwn(include.user.select, "refreshToken"), false);
  }
});

test("AuthService hashes and rotates refresh tokens and prevents login status enumeration", async (t) => {
  setJwtEnv(t);
  const bcrypt = require("bcrypt");
  const validHash = await bcrypt.hash("Correct@123", 4);

  let storedRefreshHash = null;
  stub(t, prisma.user, "findUnique", async () => ({
    id: "user-1",
    name: "User One",
    email: "user@example.com",
    password: validHash,
    role: Role.ADMIN,
    organizationId: "org-1",
    isActive: false,
    refreshToken: storedRefreshHash,
    organization: { id: "org-1", name: "Org", slug: "org", isActive: false },
  }));

  const authService = new AuthService();
  await assert.rejects(
    authService.login({ email: "user@example.com", password: "WrongPassword" }),
    (err) => err instanceof AppError && err.statusCode === 401
  );
  await assert.rejects(
    authService.login({ email: "user@example.com", password: "Correct@123" }),
    (err) => err instanceof AppError && err.statusCode === 403
  );

  stub(t, prisma.user, "findUnique", async () => ({
    id: "user-1",
    name: "User One",
    email: "user@example.com",
    password: validHash,
    role: Role.ADMIN,
    organizationId: "org-1",
    isActive: true,
    refreshToken: storedRefreshHash,
    organization: { id: "org-1", name: "Org", slug: "org", isActive: true },
  }));
  stub(t, prisma.user, "update", async (args) => {
    storedRefreshHash = args.data.refreshToken;
    return { id: "user-1" };
  });

  const loginResult = await authService.login({
    email: "USER@example.com",
    password: "Correct@123",
  });
  assert.ok(loginResult.accessToken);
  assert.ok(loginResult.refreshToken);
  assert.notEqual(storedRefreshHash, loginResult.refreshToken);

  const rotated = await authService.refreshToken(loginResult.refreshToken);
  assert.ok(rotated.accessToken);
  assert.ok(rotated.refreshToken);
  assert.notEqual(rotated.refreshToken, loginResult.refreshToken);

  await assert.rejects(
    authService.refreshToken(loginResult.refreshToken),
    (err) => err instanceof AppError && err.statusCode === 401
  );
});

test("UserService blocks Super Admin cross-boundary role assignments and clears refreshToken", async (t) => {
  let updatedData = null;
  stub(t, prisma, "$transaction", async (cb) =>
    cb({
      user: {
        count: async () => 1,
        update: async (args) => {
          updatedData = args.data;
          return { id: "tenant-user", ...args.data };
        },
      },
    })
  );
  stub(t, prisma.user, "findFirst", async () => ({
    id: "tenant-user",
    organizationId: "org-a",
    role: Role.COUNSELOR,
    isActive: true,
  }));

  const userService = new UserService();
  await assert.rejects(
    userService.updateUserRole(
      "super-1",
      Role.SUPER_ADMIN,
      "tenant-user",
      null,
      { role: Role.SUPER_ADMIN }
    ),
    (err) => err instanceof AppError && err.statusCode === 400
  );

  await userService.updateUserStatus(
    "super-1",
    Role.SUPER_ADMIN,
    "tenant-user",
    null,
    { isActive: false }
  );
  assert.equal(updatedData.isActive, false);
  assert.equal(updatedData.refreshToken, null);
});

test("documentUpload rejects disallowed extensions and MIME types with HTTP 400", async () => {
  const req = createMultipartDocRequest({
    filename: "xss.html",
    mimeType: "text/html",
    content: "<script>alert(1)</script>",
  });

  await assert.rejects(
    new Promise((resolve, reject) => {
      documentUpload(req, {}, (err) => (err ? reject(err) : resolve()));
    }),
    (err) => err instanceof AppError && err.statusCode === 400
  );
});

test("LeadController.exportLeads sanitizes spreadsheet formula injection", async (t) => {
  stub(t, prisma.lead, "findMany", async () => [
    {
      name: "=CMD|'/C calc'!A0",
      phone: "+1234567890",
      email: "a@example.com",
      source: "@Website",
      status: LeadStatus.NEW,
      stage: LeadStage.NEW,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    },
  ]);

  const controller = new LeadController();
  let sentCsv = "";
  const headers = {};
  await new Promise((resolve, reject) => {
    const res = {
      header(k, v) {
        headers[k] = v;
        return this;
      },
      attachment() {
        return this;
      },
      send(body) {
        sentCsv = body;
        resolve();
        return this;
      },
    };
    controller.exportLeads({ user: adminA }, res, reject);
  });

  assert.match(sentCsv, /'=CMD/);
  assert.match(sentCsv, /'\+1234567890/);
  assert.match(sentCsv, /'@Website/);
});

test("LeadService validates query filters, caps CSV import rows, syncs terminal status/stage, and logs UPDATED", async (t) => {
  stub(t, prisma.organization, "findUnique", async () => ({
    id: "org-a",
    name: "Org A",
    isActive: true,
    plan: "PRO",
    creationSource: "LEGACY",
    subscriptionManagement: "LEGACY_MANAGED",
    subscriptionStatus: "ACTIVE",
    currentPeriodStart: null,
    currentPeriodEnd: null,
    complimentaryExpiresAt: null,
    cancelAtPeriodEnd: false,
    cancelledAt: null,
    customMaxLeads: null,
    customMaxUsers: null,
    customFeatures: null,
  }));
  const leadService = new LeadService();
  leadService.automationExecutor.execute = async () => ({ executed: false });

  await assert.rejects(
    leadService.getLeads("org-a", "admin-a", Role.ADMIN, { sortBy: "password" }),
    (err) => err instanceof AppError && err.statusCode === 400
  );
  await assert.rejects(
    leadService.getLeads("org-a", "admin-a", Role.ADMIN, { startDate: "not-a-date" }),
    (err) => err instanceof AppError && err.statusCode === 400
  );
  await assert.rejects(
    leadService.importLeads(
      "org-a",
      Array.from({ length: 2001 }, () => ({ name: "A", phone: "1234567890" }))
    ),
    (err) => err instanceof AppError && err.statusCode === 400
  );

  const activities = [];
  const leadUpdates = [];
  stub(t, prisma.lead, "findFirst", async () => ({
    id: "lead-1",
    organizationId: "org-a",
    assignedToId: "counselor-a",
    name: "Test Lead",
    status: LeadStatus.NEW,
    stage: LeadStage.NEW,
  }));
  stub(t, prisma, "$transaction", async (cb) =>
    cb({
      lead: {
        update: async (args) => {
          leadUpdates.push(args.data);
          return {
            id: "lead-1",
            organizationId: "org-a",
            name: "Test Lead",
            ...args.data,
          };
        },
      },
      leadActivity: {
        create: async (args) => {
          activities.push(args.data);
          return args.data;
        },
      },
      notification: {
        create: async (args) => args.data,
      },
    })
  );

  await leadService.updateLead("org-a", "admin-a", Role.ADMIN, "lead-1", {
    name: "Renamed Lead",
  });
  assert.equal(activities[0].type, ActivityType.UPDATED);

  await leadService.updateLeadStage("org-a", "admin-a", Role.ADMIN, "lead-1", {
    stage: LeadStage.ADMISSION_DONE,
  });
  assert.equal(leadUpdates[1].stage, LeadStage.ADMISSION_DONE);
  assert.equal(leadUpdates[1].status, LeadStatus.ADMISSION_DONE);
});

test("DashboardService.getSources counts null sources accurately and OrganizationService validates plan filter", async (t) => {
  let groupByArgs;
  stub(t, prisma.lead, "groupBy", async (args) => {
    groupByArgs = args;
    return [
      { source: null, _count: { _all: 4 } },
      { source: "Website", _count: { _all: 9 } },
    ];
  });

  const sources = await new DashboardService().getSources(adminA);
  assert.deepEqual(groupByArgs._count, { _all: true });
  assert.deepEqual(sources, [
    { source: "Unknown", count: 4 },
    { source: "Website", count: 9 },
  ]);

  await assert.rejects(
    new OrganizationService().getOrganizations({ plan: "INVALID_PLAN" }),
    (err) => err instanceof AppError && err.statusCode === 400
  );
});

test("Communication crypto, factory, mock metadata merge, and call outcome work safely", async (t) => {
  setJwtEnv(t);

  const encrypted = encryptProviderConfig(
    { accessToken: "secret-token", phoneNumberId: "12345" },
    { phoneNumberId: "12345" }
  );
  assert.equal(JSON.stringify(encrypted).includes("secret-token"), false);
  assert.deepEqual(decryptProviderConfig(encrypted), {
    accessToken: "secret-token",
    phoneNumberId: "12345",
  });
  assert.deepEqual(extractSafeProviderHints(encrypted), {
    phoneNumberId: "12345",
  });

  assert.ok(CommunicationProviderFactory.create(CommunicationProviderType.MOCK));
  assert.ok(CommunicationProviderFactory.create(CommunicationProviderType.META));
  assert.ok(CommunicationProviderFactory.create(CommunicationProviderType.TWILIO));
  assert.throws(() =>
    CommunicationProviderFactory.create(CommunicationProviderType.EXOTEL)
  );

  stub(t, prisma.organization, "findFirst", async () => ({
    id: "org-a",
    name: "Acme Academy",
  }));
  stub(t, prisma.user, "findFirst", async () => ({
    id: "counselor-a",
    name: "Counselor A",
    role: Role.COUNSELOR,
  }));
  stub(t, prisma.lead, "findFirst", async () => ({
    id: "lead-a",
    name: "Student A",
    phone: "+919999999999",
    email: "student@example.com",
    source: "Website",
    status: LeadStatus.CONTACTED,
    stage: LeadStage.COUNSELLING,
    assignedToId: "counselor-a",
    notes: "Interested in B.Tech CSE",
    LeadNotes: [{ note: "Asked about hostel fees" }],
  }));
  stub(t, prisma.communicationProvider, "findFirst", async () => ({
    id: "prov-1",
    organizationId: "org-a",
    name: "Mock WhatsApp",
    channel: CommunicationChannel.WHATSAPP,
    provider: CommunicationProviderType.MOCK,
    isActive: true,
    encryptedConfig: { simulated: true },
  }));
  stub(t, prisma.communicationLog, "create", async (args) => ({
    id: "log-1",
    ...args.data,
  }));
  stub(t, prisma.communicationLog, "update", async (args) => ({
    id: args.where.id,
    provider: CommunicationProviderType.MOCK,
    ...args.data,
  }));

  const commService = new CommunicationService();
  const sent = await commService.sendWhatsAppMessage({
    organizationId: "org-a",
    leadId: "lead-a",
    userId: "counselor-a",
    content: "Welcome!",
  });

  assert.equal(sent.status, CommunicationStatus.SENT);
  assert.equal(sent.metadata.simulated, true);
  assert.equal(sent.metadata.leadName, "Student A");
  assert.equal(sent.metadata.initiatedBy, "Counselor A");

  const activitiesCreated = [];
  const followUpsCreated = [];
  const stageUpdates = [];
  stub(t, prisma.leadActivity, "create", async (args) => {
    activitiesCreated.push(args.data);
    return { id: `act-${activitiesCreated.length}`, ...args.data };
  });
  stub(t, prisma.followUp, "create", async (args) => {
    followUpsCreated.push(args.data);
    return { id: `fu-${followUpsCreated.length}`, ...args.data };
  });
  stub(t, prisma.lead, "update", async (args) => {
    stageUpdates.push(args.data);
    return { id: args.where.id, ...args.data };
  });
  stub(t, prisma, "$transaction", async (callback) =>
    callback({
      followUp: prisma.followUp,
      lead: prisma.lead,
      leadActivity: prisma.leadActivity,
      communicationLog: prisma.communicationLog,
    })
  );

  // Test AI admission calling workflow
  stub(t, prisma.communicationProvider, "findFirst", async () => ({
    id: "prov-voice-1",
    organizationId: "org-a",
    name: "Mock Voice AI",
    channel: CommunicationChannel.VOICE,
    provider: CommunicationProviderType.MOCK,
    isActive: true,
    encryptedConfig: { simulated: true },
  }));

  const aiCallLog = await commService.initiateVoiceCall({
    organizationId: "org-a",
    leadId: "lead-a",
    userId: "counselor-a",
    purpose: "Counselling & scholarship discussion",
  });

  assert.equal(aiCallLog.status, CommunicationStatus.PROCESSING);
  assert.equal(aiCallLog.metadata.aiPowered, true);
  assert.equal(aiCallLog.metadata.aiProvider, "SIMULATED_AI");
  assert.equal(aiCallLog.metadata.aiSimulated, true);
  assert.ok(aiCallLog.metadata.aiScript.includes("Student A"));
  assert.ok(aiCallLog.metadata.aiScript.includes("Acme Academy"));
  assert.ok(Array.isArray(aiCallLog.metadata.aiTalkingPoints));
  assert.ok(aiCallLog.metadata.aiTalkingPoints.length >= 3);

  stub(t, prisma.communicationLog, "findFirst", async () => ({
    id: "voice-log-1",
    organizationId: "org-a",
    leadId: "lead-a",
    channel: CommunicationChannel.VOICE,
    metadata: { simulated: true, recipient: "+919999999999" },
    deliveredAt: null,
    failedAt: null,
    errorMessage: null,
    lead: {
      id: "lead-a",
      stage: LeadStage.COUNSELLING,
      assignedToId: "counselor-a",
    },
  }));

  const outcomeUpdated = await commService.updateCallOutcome(
    counselorA,
    "voice-log-1",
    {
      outcome: "INTERESTED",
      durationSeconds: 95,
      notes: "Requested fee structure follow-up",
      scheduleFollowUp: true,
      updateStage: LeadStage.PAYMENT_PENDING,
    }
  );
  assert.equal(outcomeUpdated.status, CommunicationStatus.DELIVERED);
  assert.equal(outcomeUpdated.metadata.outcome, "INTERESTED");
  assert.equal(outcomeUpdated.metadata.durationSeconds, 95);
  assert.equal(outcomeUpdated.metadata.simulated, true);
  assert.equal(outcomeUpdated.metadata.followUpId, "fu-1");
  assert.equal(outcomeUpdated.metadata.updatedStage, LeadStage.PAYMENT_PENDING);
  assert.equal(followUpsCreated.length, 1);
  assert.equal(stageUpdates.length, 1);
  assert.equal(stageUpdates[0].stage, LeadStage.PAYMENT_PENDING);
  assert.ok(activitiesCreated.length >= 3);
});

test("MessageTemplateService enforces tenant isolation and duplicate name protection", async (t) => {
  stub(t, prisma.user, "findFirst", async () => ({ id: "admin-a" }));
  stub(t, prisma.messageTemplate, "findFirst", async () => ({
    id: "existing-tpl",
    name: "Welcome",
  }));

  await assert.rejects(
    new MessageTemplateService().createTemplate({
      organizationId: "org-a",
      createdById: "admin-a",
      name: "welcome",
      category: "WELCOME",
      content: "Hello {{leadName}}",
    }),
    (err) => err instanceof AppError && err.statusCode === 409
  );
});

test("AutomationExecutor executes DB rules, evaluates conditions, prevents duplicates, and logs executions", async (t) => {
  const executions = [];
  let duplicateCheck = null;

  stub(t, prisma.automationRule, "findMany", async () => [
    {
      id: "rule-1",
      organizationId: "org-a",
      trigger: AutomationTrigger.LEAD_CREATED,
      actionType: AutomationActionType.SEND_WHATSAPP_TEMPLATE,
      actionConfig: { leadSource: "Website" },
      isActive: true,
      template: {
        id: "tpl-1",
        organizationId: "org-a",
        name: "Admission Welcome Message",
        content: "Hi {{leadName}} from {{organizationName}} ({{counselorName}})",
        isActive: true,
      },
    },
  ]);

  stub(t, prisma.lead, "findFirst", async () => ({
    id: "lead-1",
    name: "Asha",
    phone: "+919876543210",
    status: LeadStatus.NEW,
    stage: LeadStage.NEW,
    source: "Website",
    assignedToId: "counselor-a",
    assignedTo: { name: "Counselor A" },
  }));
  stub(t, prisma.organization, "findFirst", async () => ({
    id: "org-a",
    name: "Nexora Institute",
  }));
  stub(t, prisma.organization, "findUnique", async () => ({
    id: "org-a",
    name: "Nexora Institute",
    isActive: true,
    plan: "PRO",
    creationSource: "LEGACY",
    subscriptionManagement: "LEGACY_MANAGED",
    subscriptionStatus: "ACTIVE",
    currentPeriodStart: null,
    currentPeriodEnd: null,
    complimentaryExpiresAt: null,
    cancelAtPeriodEnd: false,
    cancelledAt: null,
    customMaxLeads: null,
    customMaxUsers: null,
    customFeatures: null,
  }));
  stub(t, prisma.user, "findFirst", async () => ({
    id: "admin-a",
    name: "Admin A",
    role: Role.ADMIN,
  }));
  stub(t, prisma.automationExecution, "findFirst", async () => duplicateCheck);
  stub(t, prisma.automationExecution, "create", async (args) => {
    const row = { id: `exec-${executions.length + 1}`, ...args.data };
    executions.push(row);
    return row;
  });
  stub(t, prisma.automationExecution, "update", async (args) => {
    const target = executions.find((e) => e.id === args.where.id);
    Object.assign(target, args.data);
    return target;
  });

  const executor = new AutomationExecutor();
  executor.communicationService.sendWhatsAppMessage = async (input) => ({
    id: "comm-log-1",
    status: CommunicationStatus.SENT,
    content: input.content,
  });

  const firstRun = await executor.execute({
    event: AutomationEvent.LEAD_CREATED,
    organizationId: "org-a",
    leadId: "lead-1",
    triggeredByUserId: "admin-a",
    dedupeKey: "lead-created:lead-1",
  });

  assert.equal(firstRun.executed, true);
  assert.equal(firstRun.communicationLogId, "comm-log-1");
  assert.equal(executions[0].status, AutomationExecutionStatus.COMPLETED);

  // Duplicate trigger is skipped
  duplicateCheck = { id: "exec-1" };
  const secondRun = await executor.execute({
    event: AutomationEvent.LEAD_CREATED,
    organizationId: "org-a",
    leadId: "lead-1",
    triggeredByUserId: "admin-a",
    dedupeKey: "lead-created:lead-1",
  });
  assert.equal(secondRun.executed, false);
  assert.equal(executions[1].status, AutomationExecutionStatus.SKIPPED);
});

test("AutomationService rejects invalid trigger filters and missing templates", async (t) => {
  const service = new AutomationService();
  await assert.rejects(
    service.getRules("org-a", { trigger: "NOT_A_TRIGGER" }),
    (err) => err instanceof AppError && err.statusCode === 400
  );

  stub(t, prisma.user, "findFirst", async () => ({ id: "admin-a" }));
  stub(t, prisma.messageTemplate, "findFirst", async () => null);
  await assert.rejects(
    service.createRule("org-a", "admin-a", {
      name: "Test Rule",
      trigger: AutomationTrigger.LEAD_CREATED,
      templateId: "00000000-0000-0000-0000-000000000000",
    }),
    (err) => err instanceof AppError && err.statusCode === 404
  );
});

test("Follow-up GET, notification, and document routes reject SUPER_ADMIN at middleware", () => {
  const superAdminReq = {
    user: { userId: "super-1", organizationId: null, role: Role.SUPER_ADMIN },
  };

  function checkForbidden(middleware) {
    let statusCode;
    let nextCalled = false;
    middleware(
      superAdminReq,
      {
        status(code) {
          statusCode = code;
          return this;
        },
        json() {
          return this;
        },
      },
      () => {
        nextCalled = true;
      }
    );
    assert.equal(statusCode, 403);
    assert.equal(nextCalled, false);
  }

  const followUpGet = followUpRoutes.stack.find(
    (l) => l.route?.path === "/" && l.route.methods.get
  );
  assert.ok(followUpGet);
  checkForbidden(followUpGet.route.stack[1].handle);

  const notifAuthz = notificationRoutes.stack[1]?.handle;
  assert.ok(notifAuthz);
  checkForbidden(notifAuthz);

  const docsGet = documentRoutes.stack.find(
    (l) => l.route?.path === "/documents" && l.route.methods.get
  );
  assert.ok(docsGet);
  checkForbidden(docsGet.route.stack[1].handle);
});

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
        // Keep text body (e.g., webhook challenge)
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

test("Express HTTP stack enforces helmet, validation, role isolation, and webhook callbacks end-to-end", async (t) => {
  setJwtEnv(t);
  process.env.META_WEBHOOK_VERIFY_TOKEN = "meta-verify-test";
  process.env.META_WEBHOOK_SECRET = "meta-secret-test";
  t.after(() => {
    delete process.env.META_WEBHOOK_VERIFY_TOKEN;
    delete process.env.META_WEBHOOK_SECRET;
  });

  // 1. Health + Helmet security headers
  const health = await invokeApp({ method: "GET", url: "/health" });
  assert.equal(health.status, 200);
  assert.equal(health.body.success, true);
  assert.equal(health.headers["x-content-type-options"], "nosniff");

  // 2. Empty refresh body returns controlled 400 (not 500)
  const badRefresh = await invokeApp({
    method: "POST",
    url: "/api/auth/refresh",
    body: {},
  });
  assert.equal(badRefresh.status, 400);
  assert.equal(badRefresh.body.success, false);

  // 3. Role-based end-to-end checks through authMiddleware + authorize + controllers
  const superAdminToken = generateAccessToken({
    userId: "super-1",
    organizationId: null,
    role: Role.SUPER_ADMIN,
  });
  const adminToken = generateAccessToken({
    userId: "admin-a",
    organizationId: "org-a",
    role: Role.ADMIN,
  });
  const viewerToken = generateAccessToken({
    userId: "viewer-a",
    organizationId: "org-a",
    role: Role.VIEWER,
  });

  stub(t, prisma.user, "findUnique", async (args) => {
    if (args.where.id === "super-1") {
      return {
        id: "super-1",
        role: Role.SUPER_ADMIN,
        organizationId: null,
        isActive: true,
        organization: null,
      };
    }
    if (args.where.id === "admin-a") {
      return {
        id: "admin-a",
        role: Role.ADMIN,
        organizationId: "org-a",
        isActive: true,
        organization: { isActive: true },
      };
    }
    if (args.where.id === "viewer-a") {
      return {
        id: "viewer-a",
        role: Role.VIEWER,
        organizationId: "org-a",
        isActive: true,
        organization: { isActive: true },
      };
    }
    return null;
  });

  for (const tenantRoute of [
    "/api/leads",
    "/api/followups",
    "/api/documents",
    "/api/notifications",
    "/api/automations/rules",
  ]) {
    const res = await invokeApp({
      method: "GET",
      url: tenantRoute,
      headers: { authorization: `Bearer ${superAdminToken}` },
    });
    assert.equal(res.status, 403, `Expected 403 for SUPER_ADMIN on ${tenantRoute}`);
  }

  const viewerCreateLead = await invokeApp({
    method: "POST",
    url: "/api/leads",
    headers: { authorization: `Bearer ${viewerToken}` },
    body: { name: "Student", phone: "9876543210" },
  });
  assert.equal(viewerCreateLead.status, 403);

  const adminOrgRoute = await invokeApp({
    method: "GET",
    url: "/api/organizations",
    headers: { authorization: `Bearer ${adminToken}` },
  });
  assert.equal(adminOrgRoute.status, 403);

  stub(t, prisma.organization, "count", async () => 1);
  stub(t, prisma.organization, "findMany", async () => [
    {
      id: "org-a",
      name: "Org A",
      slug: "org-a",
      plan: "FREE",
      isActive: true,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      _count: { users: 1, leads: 0 },
    },
  ]);

  const superOrgRoute = await invokeApp({
    method: "GET",
    url: "/api/organizations",
    headers: { authorization: `Bearer ${superAdminToken}` },
  });
  assert.equal(superOrgRoute.status, 200);
  assert.equal(superOrgRoute.body.data.organizations.length, 1);

  // 4. Meta webhook challenge + status callback
  const challengeOk = await invokeApp({
    method: "GET",
    url: "/api/communications/webhooks/meta?hub.mode=subscribe&hub.verify_token=meta-verify-test&hub.challenge=12345",
  });
  assert.equal(challengeOk.status, 200);
  assert.equal(String(challengeOk.body), "12345");

  let webhookUpdatedStatus = null;
  stub(t, prisma.communicationLog, "findFirst", async () => ({
    id: "log-webhook-1",
    sentAt: new Date(),
    deliveredAt: null,
    failedAt: null,
    errorMessage: null,
    metadata: { simulated: false },
  }));
  stub(t, prisma.communicationLog, "update", async (args) => {
    webhookUpdatedStatus = args.data.status;
    return { id: args.where.id, ...args.data };
  });

  const webhookPost = await invokeApp({
    method: "POST",
    url: "/api/communications/webhooks/meta",
    headers: { "x-nexora-webhook-secret": "meta-secret-test" },
    body: {
      entry: [
        {
          changes: [
            {
              value: {
                statuses: [{ id: "wamid.123", status: "delivered" }],
              },
            },
          ],
        },
      ],
    },
  });
  assert.equal(webhookPost.status, 200);
  assert.equal(webhookUpdatedStatus, CommunicationStatus.DELIVERED);
});

test("Gemini AI is preferred over OpenAI and generates two-way spoken conversation turns cleanly", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const calledUrls = [];
  globalThis.fetch = async (url) => {
    calledUrls.push(String(url));
    return {
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    openingGreeting: "Hello Aarav from Gemini!",
                    script: "Hello Aarav, calling about B.Tech CSE fees at Acme Academy.",
                    talkingPoints: ["Confirm B.Tech interest", "Discuss fee deadline"],
                    suggestedFollowUpAction: "Send WhatsApp fee summary",
                    replyText:
                      "Great to hear you are ready! I will send the fee receipt details on WhatsApp right away.",
                    shouldEndCall: true,
                    detectedOutcome: "INTERESTED",
                    recommendedStage: "PAYMENT_PENDING",
                    scheduleFollowUp: true,
                    followUpTitle: "Confirm fee payment receipt",
                    followUpOffsetHours: 12,
                    sendWhatsAppFollowUp: true,
                    whatsAppFollowUpMessage: "Hi Aarav, please find your fee link.",
                    summary: "Applicant confirmed interest in proceeding to fee payment.",
                  }),
                },
              ],
            },
          },
        ],
      }),
    };
  };

  const plan = await generateAiAdmissionCallPlan({
    leadName: "Aarav",
    leadStatus: LeadStatus.QUALIFIED,
    leadStage: LeadStage.DOCUMENT_PENDING,
    recentNotes: ["Verified marksheets"],
    organizationName: "Acme Academy",
    counselorName: "Rahul",
    purpose: "Fee payment readiness check",
    config: {
      geminiApiKey: "fake-gemini-key",
      openaiApiKey: "fake-openai-key",
    },
  });

  assert.equal(plan.aiProvider, "GEMINI");
  assert.equal(plan.aiSimulated, false);
  assert.ok(calledUrls[0].includes("generativelanguage.googleapis.com"));
  assert.equal(calledUrls.some((u) => u.includes("api.openai.com")), false);

  const turn = await generateAiConversationTurn({
    leadName: "Aarav",
    leadStatus: LeadStatus.QUALIFIED,
    leadStage: LeadStage.DOCUMENT_PENDING,
    recentNotes: [],
    organizationName: "Acme Academy",
    counselorName: "Rahul",
    purpose: "Fee payment readiness check",
    studentSpeech: "Yes, I am ready to pay the admission fee today.",
    conversationHistory: [{ speaker: "AI", text: plan.openingGreeting, timestamp: new Date().toISOString() }],
    turnCount: 2,
    config: {
      geminiApiKey: "fake-gemini-key",
      openaiApiKey: "fake-openai-key",
    },
  });

  assert.equal(turn.aiProvider, "GEMINI");
  assert.equal(turn.detectedOutcome, "INTERESTED");
  assert.equal(turn.recommendedStage, LeadStage.PAYMENT_PENDING);
  assert.equal(turn.shouldEndCall, true);
  assert.equal(turn.scheduleFollowUp, true);
  assert.equal(turn.sendWhatsAppFollowUp, true);
});

test("Twilio two-way /voice/twiml validates HMAC signature, handles <Gather>, and reconciles CRM + WhatsApp", async (t) => {
  setJwtEnv(t);
  process.env.BACKEND_PUBLIC_URL = "https://api.example.test";
  t.after(() => {
    delete process.env.BACKEND_PUBLIC_URL;
  });

  const validSig = signVoiceCallbackToken("voice-log-twiml", "org-a");

  // 1. Missing/invalid signature rejects 401
  stub(t, prisma.communicationLog, "findUnique", async () => ({
    id: "voice-log-twiml",
    organizationId: "org-a",
    leadId: "lead-a",
    userId: "counselor-a",
    content: "Fee counseling",
    deliveredAt: null,
    failedAt: null,
    metadata: {
      aiOpeningGreeting: "Hello Student!",
      conversationHistory: [{ speaker: "AI", text: "Hello Student!", timestamp: "2026-12-08T00:00:00.000Z" }],
      turnCount: 1,
    },
    organization: { id: "org-a", name: "Acme Academy" },
    user: { id: "counselor-a", name: "Counselor A" },
    communicationProvider: { encryptedConfig: { simulated: true } },
    lead: {
      id: "lead-a",
      name: "Student A",
      phone: "+919999999999",
      status: LeadStatus.CONTACTED,
      stage: LeadStage.COUNSELLING,
      assignedToId: "counselor-a",
      notes: "B.Tech enquiry",
      LeadNotes: [],
    },
  }));

  const unauthorized = await invokeApp({
    method: "POST",
    url: `/api/communications/voice/twiml?logId=voice-log-twiml&sig=bad-sig`,
  });
  assert.equal(unauthorized.status, 401);

  // 2. Initial turn without SpeechResult returns <Gather input="speech"> XML
  const initialTurn = await invokeApp({
    method: "POST",
    url: `/api/communications/voice/twiml?logId=voice-log-twiml&sig=${validSig}`,
    body: { CallSid: "CA123" },
  });
  assert.equal(initialTurn.status, 200);
  assert.ok(String(initialTurn.body).includes("<Gather input=\"speech\""));
  assert.ok(String(initialTurn.body).includes("Hello Student!"));

  // 3. Spoken student response triggers CRM follow-up, activity, WhatsApp follow-up, and <Hangup/>
  let createdFollowUpCount = 0;
  let sentWhatsAppFollowUp = false;
  stub(t, prisma, "$transaction", async (cb) =>
    cb({
      followUp: {
        create: async () => {
          createdFollowUpCount += 1;
          return { id: "fu-twiml-1" };
        },
      },
      lead: { update: async () => ({ id: "lead-a" }) },
      leadActivity: { create: async () => ({ id: "act-twiml-1" }) },
      communicationLog: {
        update: async (args) => ({ id: args.where.id, ...args.data }),
      },
    })
  );
  stub(t, prisma.communicationLog, "update", async (args) => ({
    id: args.where.id,
    ...args.data,
  }));
  stub(t, prisma.organization, "findFirst", async () => ({ id: "org-a", name: "Acme Academy" }));
  stub(t, prisma.user, "findFirst", async () => ({
    id: "counselor-a",
    name: "Counselor A",
    role: Role.COUNSELOR,
  }));
  stub(t, prisma.lead, "findFirst", async () => ({
    id: "lead-a",
    name: "Student A",
    phone: "+919999999999",
    email: null,
    source: "Website",
    status: LeadStatus.CONTACTED,
    stage: LeadStage.COUNSELLING,
    assignedToId: "counselor-a",
    notes: null,
    LeadNotes: [],
  }));
  stub(t, prisma.communicationProvider, "findFirst", async () => ({
    id: "prov-wa",
    organizationId: "org-a",
    name: "Mock WhatsApp",
    channel: CommunicationChannel.WHATSAPP,
    provider: CommunicationProviderType.MOCK,
    isActive: true,
    encryptedConfig: { simulated: true },
  }));
  stub(t, prisma.communicationLog, "create", async (args) => {
    if (args.data.channel === CommunicationChannel.WHATSAPP) {
      sentWhatsAppFollowUp = true;
    }
    return { id: "log-wa-1", ...args.data };
  });

  const spokenTurn = await invokeApp({
    method: "POST",
    url: `/api/communications/voice/twiml?logId=voice-log-twiml&sig=${validSig}`,
    body: {
      CallSid: "CA123",
      SpeechResult: "Please call me back tomorrow evening on WhatsApp",
    },
  });
  assert.equal(spokenTurn.status, 200);
  assert.ok(String(spokenTurn.body).includes("<Hangup/>"));
  assert.equal(createdFollowUpCount, 1);
  assert.equal(sentWhatsAppFollowUp, true);
});

test("Admission PaymentService records payments, summarizes totals, advances stage, and enforces RBAC", async (t) => {
  const paymentService = new PaymentService();

  await assert.rejects(
    paymentService.createLeadPayment(
      { organizationId: "org-a", userId: "viewer-a", role: Role.VIEWER },
      "lead-a",
      { amount: 5000 }
    ),
    { statusCode: 403 }
  );

  stub(t, prisma.lead, "findFirst", async () => ({
    id: "lead-a",
    organizationId: "org-a",
    stage: LeadStage.PAYMENT_PENDING,
    status: LeadStatus.QUALIFIED,
    assignedToId: "counselor-a",
  }));

  let updatedLeadStage = null;
  stub(t, prisma, "$transaction", async (cb) =>
    cb({
      admissionPayment: {
        create: async (args) => ({
          id: "pay-1",
          ...args.data,
          createdAt: new Date(),
          updatedAt: new Date(),
          recordedBy: { id: "counselor-a", name: "Counselor A", role: Role.COUNSELOR },
        }),
      },
      leadActivity: { create: async () => ({ id: "act-pay-1" }) },
      lead: {
        update: async (args) => {
          updatedLeadStage = args.data.stage;
          return { id: args.where.id, ...args.data };
        },
      },
    })
  );

  const created = await paymentService.createLeadPayment(counselorA, "lead-a", {
    amount: 25000,
    status: AdmissionPaymentStatus.PAID,
    method: PaymentMethod.UPI,
    referenceNumber: "UPI-1001",
    markAdmissionDone: true,
  });

  assert.equal(created.amount, 25000);
  assert.equal(created.status, AdmissionPaymentStatus.PAID);
  assert.equal(updatedLeadStage, LeadStage.ADMISSION_DONE);

  stub(t, prisma.admissionPayment, "findMany", async () => [
    { id: "pay-1", amount: "25000.00", status: AdmissionPaymentStatus.PAID },
    { id: "pay-2", amount: "10000.00", status: AdmissionPaymentStatus.PENDING },
  ]);

  const summaryRes = await paymentService.getLeadPayments(counselorA, "lead-a");
  assert.equal(summaryRes.summary.totalPaid, 25000);
  assert.equal(summaryRes.summary.totalPending, 10000);
  assert.equal(summaryRes.summary.paymentCount, 2);
});

test("Twilio provider preserves numeric error code and distinguishes full outbound vs trial template params", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const provider = new TwilioCommunicationProvider();
  const capturedBodies = [];

  globalThis.fetch = async (_url, opts) => {
    capturedBodies.push(new URLSearchParams(String(opts.body)));
    if (capturedBodies.length === 1) {
      return {
        ok: false,
        status: 400,
        json: async () => ({
          code: 21265,
          message: "Trial accounts have limited parameter access",
        }),
      };
    }
    return {
      ok: true,
      status: 201,
      json: async () => ({ sid: "CA999", status: "queued" }),
    };
  };

  await assert.rejects(
    provider.initiateCall({
      to: "+919999999999",
      twimlUrl: "https://api.example.test/api/communications/voice/twiml?logId=1&sig=2",
      statusCallbackUrl: "https://api.example.test/api/communications/webhooks/twilio?logId=1&sig=2",
      config: { accountSid: "AC123", authToken: "tok123", fromNumber: "+15551234567" },
    }),
    /\(HTTP 400\) \[Twilio code 21265\]/
  );

  // Full custom outbound call preserves Method, StatusCallbackMethod, and StatusCallbackEvent.
  assert.equal(
    capturedBodies[0].get("Url"),
    "https://api.example.test/api/communications/voice/twiml?logId=1&sig=2"
  );
  assert.equal(capturedBodies[0].get("Method"), "POST");
  assert.equal(capturedBodies[0].get("StatusCallbackMethod"), "POST");
  assert.deepEqual(capturedBodies[0].getAll("StatusCallbackEvent"), [
    "initiated",
    "ringing",
    "answered",
    "completed",
  ]);

  // Official Twilio Trial template URL switches to allowlisted outbound parameters cleanly.
  const trialResult = await provider.initiateCall({
    to: "+919999999999",
    twimlUrl: "https://webhooks.twilio.com/v1/Voice/Template/voice_speech_recognition",
    statusCallbackUrl: "https://api.example.test/api/communications/webhooks/twilio?logId=1&sig=2",
    config: { accountSid: "AC123", authToken: "tok123", fromNumber: "+15551234567" },
  });
  assert.equal(trialResult.providerReference, "CA999");
  assert.equal(
    capturedBodies[1].get("Url"),
    "https://webhooks.twilio.com/v1/Voice/Template/voice_speech_recognition"
  );
  assert.equal(capturedBodies[1].get("Method"), null);
  assert.equal(capturedBodies[1].get("StatusCallbackMethod"), null);
  assert.deepEqual(capturedBodies[1].getAll("StatusCallbackEvent"), []);
  assert.equal(
    capturedBodies[1].get("StatusCallback"),
    "https://api.example.test/api/communications/webhooks/twilio?logId=1&sig=2"
  );
});

test("Inbound Twilio /voice/twiml authenticates X-Twilio-Signature, matches lead, and starts <Gather> loop", async (t) => {
  setJwtEnv(t);
  process.env.BACKEND_PUBLIC_URL = "https://api.example.test";
  process.env.TWILIO_AUTH_TOKEN = "twilio-test-auth-token";
  t.after(() => {
    delete process.env.BACKEND_PUBLIC_URL;
    delete process.env.TWILIO_AUTH_TOKEN;
  });

  // 1. Invalid X-Twilio-Signature without logId rejects 401
  stub(t, prisma.communicationProvider, "findMany", async () => [
    {
      id: "prov-twilio-voice",
      organizationId: "org-a",
      channel: CommunicationChannel.VOICE,
      provider: CommunicationProviderType.TWILIO,
      isActive: true,
      isDefault: true,
      encryptedConfig: { fromNumber: "+17372508034" },
      organization: { id: "org-a", name: "Nexora University" },
    },
  ]);

  const invalidSigRes = await invokeApp({
    method: "POST",
    url: "/api/communications/voice/twiml",
    headers: {
      host: "api.example.test",
      "x-twilio-signature": "invalid-signature",
    },
    body: {
      CallSid: "CAinbound1",
      From: "+919510876336",
      To: "+17372508034",
    },
  });
  assert.equal(invalidSigRes.status, 401);

  // 2. Valid X-Twilio-Signature creates INBOUND CommunicationLog and returns <Gather> with signed action URL
  const params = {
    CallSid: "CAinbound1",
    From: "+919510876336",
    To: "+17372508034",
  };
  let sigInput = "https://api.example.test/api/communications/voice/twiml";
  for (const key of Object.keys(params).sort()) {
    sigInput += key + params[key];
  }
  const validTwilioSig = createHmac("sha1", "twilio-test-auth-token")
    .update(sigInput)
    .digest("base64");

  stub(t, prisma.communicationLog, "findFirst", async () => null);
  stub(t, prisma.lead, "findFirst", async () => ({
    id: "lead-inbound-1",
    name: "Test Applicant",
    phone: "+919510876336",
    email: null,
    source: "Test",
    status: LeadStatus.NEW,
    stage: LeadStage.NEW,
    assignedToId: "counselor-a",
    notes: "B.Tech enquiry",
    LeadNotes: [],
  }));
  stub(t, prisma.user, "findFirst", async () => ({
    id: "counselor-a",
    name: "Counselor A",
  }));

  let createdDirection = null;
  stub(t, prisma.communicationLog, "create", async (args) => {
    createdDirection = args.data.direction;
    return {
      id: "log-inbound-1",
      ...args.data,
    };
  });
  stub(t, prisma.communicationLog, "update", async (args) => ({
    id: args.where.id,
    ...args.data,
  }));
  stub(t, prisma.leadActivity, "create", async () => ({ id: "act-inbound-1" }));

  const inboundOk = await invokeApp({
    method: "POST",
    url: "/api/communications/voice/twiml",
    headers: {
      host: "api.example.test",
      "x-twilio-signature": validTwilioSig,
    },
    body: params,
  });

  assert.equal(inboundOk.status, 200);
  assert.equal(createdDirection, CommunicationDirection.INBOUND);
  assert.ok(String(inboundOk.body).includes("<Gather input=\"speech\""));
  assert.ok(String(inboundOk.body).includes("logId=log-inbound-1"));
  assert.ok(String(inboundOk.body).includes("&amp;sig="));
});

test("generateAiConversationTurn falls back quickly when AI request aborts/times out", async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  globalThis.fetch = async () => {
    const err = new Error("The operation was aborted due to timeout");
    err.name = "TimeoutError";
    throw err;
  };

  const turn = await generateAiConversationTurn({
    leadName: "Student Timeout",
    leadStatus: LeadStatus.NEW,
    leadStage: LeadStage.NEW,
    recentNotes: [],
    organizationName: "Nexora University",
    counselorName: "Admin",
    purpose: "Admission counseling",
    studentSpeech: "Yes I am interested in B.Tech fees",
    conversationHistory: [],
    turnCount: 2,
    config: { geminiApiKey: "fake-key" },
  });

  assert.equal(turn.aiProvider, "SIMULATED_AI");
  assert.equal(turn.detectedOutcome, "INTERESTED");
  assert.equal(turn.scheduleFollowUp, true);
});

test("Meta /webhooks/meta verifies native X-Hub-Signature-256 and updates delivery status", async (t) => {
  setJwtEnv(t);
  process.env.META_APP_SECRET = "meta-app-secret-test";
  t.after(() => {
    delete process.env.META_APP_SECRET;
  });

  const payload = {
    entry: [
      {
        changes: [
          {
            value: {
              statuses: [{ id: "wamid.meta-sig-1", status: "delivered" }],
            },
          },
        ],
      },
    ],
  };

  const badSigRes = await invokeApp({
    method: "POST",
    url: "/api/communications/webhooks/meta",
    headers: { "x-hub-signature-256": "sha256=deadbeef" },
    body: payload,
  });
  assert.equal(badSigRes.status, 401);

  let updatedStatus = null;
  stub(t, prisma.communicationLog, "findFirst", async () => ({
    id: "log-meta-sig-1",
    channel: CommunicationChannel.WHATSAPP,
    provider: CommunicationProviderType.META,
    sentAt: new Date(),
    deliveredAt: null,
    failedAt: null,
    errorMessage: null,
    metadata: { simulated: false },
    organization: { name: "Nexora University" },
    communicationProvider: { encryptedConfig: null },
    lead: { id: "lead-1", name: "Test", stage: LeadStage.NEW, assignedToId: null },
  }));
  stub(t, prisma.communicationLog, "update", async (args) => {
    updatedStatus = args.data.status;
    return { id: args.where.id, ...args.data };
  });

  const rawJson = JSON.stringify(payload);
  const validHubSig =
    "sha256=" +
    createHmac("sha256", "meta-app-secret-test").update(rawJson).digest("hex");

  const validSigRes = await invokeApp({
    method: "POST",
    url: "/api/communications/webhooks/meta",
    headers: { "x-hub-signature-256": validHubSig },
    body: payload,
  });
  assert.equal(validSigRes.status, 200);
  assert.equal(updatedStatus, CommunicationStatus.DELIVERED);
});

function createSignedGoogleToken(privateKeyPem, payload, kid = "test-kid-1") {
  const headerSeg = Buffer.from(
    JSON.stringify({ alg: "RS256", typ: "JWT", kid })
  ).toString("base64url");
  const payloadSeg = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signer = createSign("RSA-SHA256");
  signer.update(`${headerSeg}.${payloadSeg}`);
  const sigSeg = signer.sign(privateKeyPem).toString("base64url");
  return `${headerSeg}.${payloadSeg}.${sigSeg}`;
}

test("Registration Email OTP enforces Brevo fail-closed, keyed hashing, 60s cooldown, 5 attempts, expiry, and FREE org provisioning", async (t) => {
  setJwtEnv(t);
  clearEmailDomainCache();
  setEmailDnsResolverForTests({
    resolveMx: async () => [{ exchange: "mx.alpha.edu", priority: 10 }],
    resolve4: async () => [],
    resolve6: async () => [],
  });
  const bcrypt = require("bcrypt");
  const origFetch = globalThis.fetch;
  t.after(() => {
    setEmailDnsResolverForTests(null);
    clearEmailDomainCache();
    globalThis.fetch = origFetch;
    delete process.env.BREVO_API_KEY;
    delete process.env.EMAIL_FROM_ADDRESS;
  });

  // 1. Fails closed when Brevo config is missing without leaving wedged OTP
  delete process.env.BREVO_API_KEY;
  delete process.env.EMAIL_FROM_ADDRESS;

  const otpStore = [];
  let deletedIds = [];
  stub(t, prisma.user, "findUnique", async () => null);
  stub(t, prisma.organization, "findUnique", async () => null);
  stub(t, prisma, "$transaction", async (cb) =>
    cb({
      emailOtp: {
        findFirst: async (args) => {
          const filtered = otpStore.filter(
            (r) =>
              r.email === args.where.email &&
              r.purpose === args.where.purpose &&
              r.consumedAt === null
          );
          return filtered[filtered.length - 1] || null;
        },
        updateMany: async (args) => {
          let count = 0;
          for (const r of otpStore) {
            if (
              (!args.where.id || r.id === args.where.id) &&
              (!args.where.email || r.email === args.where.email) &&
              (!args.where.purpose || r.purpose === args.where.purpose) &&
              r.consumedAt === null &&
              (!args.where.expiresAt?.gt || r.expiresAt > args.where.expiresAt.gt) &&
              (args.where.attempts?.lt === undefined || r.attempts < args.where.attempts.lt)
            ) {
              Object.assign(r, args.data);
              count += 1;
            }
          }
          return { count };
        },
        create: async (args) => {
          const row = {
            id: `otp-${otpStore.length + 1}`,
            consumedAt: null,
            ...args.data,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          otpStore.push(row);
          return row;
        },
      },
      user: {
        findUnique: async () => null,
        create: async (args) => ({ id: "new-admin-1", ...args.data }),
      },
      organization: {
        create: async (args) => ({
          id: "new-org-1",
          ...args.data,
          plan: args.data.plan || Plan.FREE,
        }),
      },
    })
  );
  stub(t, prisma.emailOtp, "delete", async (args) => {
    deletedIds.push(args.where.id);
    const idx = otpStore.findIndex((r) => r.id === args.where.id);
    if (idx >= 0) otpStore.splice(idx, 1);
    return { id: args.where.id };
  });

  const missingBrevo = await invokeApp({
    method: "POST",
    url: "/api/auth/register/request-otp",
    body: {
      organizationName: "Alpha College",
      name: "Alice Admin",
      email: "Alice@Alpha.edu",
      password: "Password!123",
      confirmPassword: "Password!123",
    },
  });
  assert.equal(missingBrevo.status, 503);
  assert.equal(deletedIds.length, 1);
  assert.equal(otpStore.length, 0);

  // 2. Configure Brevo mock and capture 6-digit OTP
  process.env.BREVO_API_KEY = "brevo-test-key";
  process.env.EMAIL_FROM_ADDRESS = "noreply@nexora.test";
  let lastSentOtp = null;
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), "https://api.brevo.com/v3/smtp/email");
    assert.equal(init.headers["api-key"], "brevo-test-key");
    const parsed = JSON.parse(String(init.body));
    assert.equal(parsed.to[0].email, "alice@alpha.edu");
    const m = /\b(\d{6})\b/.exec(parsed.textContent);
    lastSentOtp = m ? m[1] : null;
    return { ok: true, status: 201, json: async () => ({ messageId: "m-1" }) };
  };

  const otpRes = await invokeApp({
    method: "POST",
    url: "/api/auth/register",
    body: {
      organizationName: "Alpha College",
      name: "Alice Admin",
      email: "Alice@Alpha.edu",
      password: "Password!123",
      confirmPassword: "Password!123",
    },
  });
  assert.equal(otpRes.status, 200);
  assert.equal(otpRes.body.data.verificationRequired, true);
  assert.ok(/^\d{6}$/.test(lastSentOtp));
  assert.equal(otpStore.length, 1);
  assert.notEqual(otpStore[0].otpHash, lastSentOtp);
  assert.ok(!JSON.stringify(otpStore[0].payload).includes("Password!123"));
  assert.equal(
    await bcrypt.compare("Password!123", otpStore[0].payload.passwordHash),
    true
  );

  // 3. Enforce 60s resend cooldown
  const resendTooSoon = await invokeApp({
    method: "POST",
    url: "/api/auth/register/request-otp",
    body: {
      organizationName: "Alpha College",
      name: "Alice Admin",
      email: "alice@alpha.edu",
      password: "Password!123",
      confirmPassword: "Password!123",
    },
  });
  assert.equal(resendTooSoon.status, 429);

  // 4. Enforce max 5 wrong OTP attempts
  stub(t, prisma.emailOtp, "findFirst", async (args) => {
    const filtered = otpStore.filter(
      (r) =>
        r.email === args.where.email &&
        r.purpose === args.where.purpose &&
        r.consumedAt === null
    );
    return filtered[filtered.length - 1] || null;
  });
  stub(t, prisma.emailOtp, "updateMany", async (args) => {
    let count = 0;
    for (const r of otpStore) {
      if (r.id === args.where.id && r.consumedAt === null) {
        if (args.data.attempts?.increment) {
          r.attempts += args.data.attempts.increment;
        }
        if (args.data.consumedAt) {
          r.consumedAt = args.data.consumedAt;
        }
        count += 1;
      }
    }
    return { count };
  });

  const wrongOtp = lastSentOtp === "000000" ? "111111" : "000000";
  for (let i = 1; i <= 5; i++) {
    const badAttempt = await invokeApp({
      method: "POST",
      url: "/api/auth/register/verify-otp",
      body: { email: "alice@alpha.edu", otp: wrongOtp },
    });
    assert.equal(badAttempt.status, 400);
  }
  assert.equal(otpStore[0].attempts, 5);
  assert.ok(otpStore[0].consumedAt instanceof Date);

  // Even the real OTP fails now after 5 failed attempts
  const afterMax = await invokeApp({
    method: "POST",
    url: "/api/auth/register/verify-otp",
    body: { email: "alice@alpha.edu", otp: lastSentOtp },
  });
  assert.equal(afterMax.status, 400);

  // 5. Simulate cooldown elapsed -> issue new OTP, test expiry & valid verification
  otpStore[0].lastSentAt = new Date(Date.now() - 61_000);
  otpStore[0].consumedAt = new Date();
  const secondOtpRes = await invokeApp({
    method: "POST",
    url: "/api/auth/register/request-otp",
    body: {
      organizationName: "Alpha College",
      name: "Alice Admin",
      email: "alice@alpha.edu",
      password: "Password!123",
      confirmPassword: "Password!123",
    },
  });
  assert.equal(secondOtpRes.status, 200);
  const freshOtp = lastSentOtp;

  // Expired OTP fails
  otpStore[1].expiresAt = new Date(Date.now() - 1000);
  const expiredVerify = await invokeApp({
    method: "POST",
    url: "/api/auth/register/verify-otp",
    body: { email: "alice@alpha.edu", otp: freshOtp },
  });
  assert.equal(expiredVerify.status, 400);

  // Restore valid expiry & complete verification -> creates FREE org & ADMIN user
  otpStore[1].expiresAt = new Date(Date.now() + 600_000);
  stub(t, prisma.user, "update", async (args) => ({ id: args.where.id, ...args.data }));
  const verifyOk = await invokeApp({
    method: "POST",
    url: "/api/auth/register/verify-otp",
    body: { email: "alice@alpha.edu", otp: freshOtp },
  });
  assert.equal(verifyOk.status, 201);
  assert.equal(verifyOk.body.data.organization.plan, Plan.FREE);
  assert.equal(verifyOk.body.data.user.role, Role.ADMIN);
  assert.ok(verifyOk.body.data.accessToken);
  assert.ok(verifyOk.body.data.refreshToken);

  // Single-use consumption prevents OTP replay
  const replay = await invokeApp({
    method: "POST",
    url: "/api/auth/register/verify-otp",
    body: { email: "alice@alpha.edu", otp: freshOtp },
  });
  assert.equal(replay.status, 400);

  // Duplicate email registration rejected
  stub(t, prisma.user, "findUnique", async () => ({ id: "existing-user" }));
  const duplicateReg = await invokeApp({
    method: "POST",
    url: "/api/auth/register/request-otp",
    body: {
      organizationName: "Alpha Two",
      name: "Alice Admin",
      email: "alice@alpha.edu",
      password: "Password!123",
      confirmPassword: "Password!123",
    },
  });
  assert.equal(duplicateReg.status, 400);
});

test("Google OIDC verification, FREE org signup, privileged linking guard, SUPER_ADMIN denial, and legacy login policy", async (t) => {
  setJwtEnv(t);
  clearGoogleJwksCache();
  clearConsumedGoogleJtiCache();
  const bcrypt = require("bcrypt");

  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const publicJwk = {
    ...publicKey.export({ format: "jwk" }),
    kid: "google-key-1",
    alg: "RS256",
    use: "sig",
  };

  process.env.GOOGLE_CLIENT_ID = "nexora-google-client-id.apps.googleusercontent.com";
  const origFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = origFetch;
    clearGoogleJwksCache();
    clearConsumedGoogleJtiCache();
    delete process.env.GOOGLE_CLIENT_ID;
  });

  globalThis.fetch = async (url) => {
    assert.equal(String(url), "https://www.googleapis.com/oauth2/v3/certs");
    return {
      ok: true,
      headers: { get: () => "public, max-age=300" },
      json: async () => ({ keys: [publicJwk] }),
    };
  };

  const now = Math.floor(Date.now() / 1000);
  const baseClaims = {
    iss: "https://accounts.google.com",
    aud: process.env.GOOGLE_CLIENT_ID,
    sub: "google-sub-123",
    email: "founder@newcollege.edu",
    email_verified: true,
    name: "Founder Name",
    iat: now - 10,
    exp: now + 3600,
    jti: "jti-1",
  };

  // 1. Invalid tokens (expired, wrong aud, wrong iss, unverified email) all reject 401
  for (const invalidClaims of [
    { ...baseClaims, exp: now - 60 },
    { ...baseClaims, aud: "wrong-client-id" },
    { ...baseClaims, iss: "https://evil.example.com" },
    { ...baseClaims, email_verified: false },
  ]) {
    const badTok = createSignedGoogleToken(
      privateKey.export({ format: "pem", type: "pkcs8" }),
      invalidClaims,
      "google-key-1"
    );
    const res = await invokeApp({
      method: "POST",
      url: "/api/auth/google",
      body: { idToken: badTok },
    });
    assert.equal(res.status, 401);
  }

  // 2. New Google user creates FREE organization & ADMIN account with nullable password
  let createdGoogleUser = null;
  stub(t, prisma.user, "findUnique", async () => null);
  stub(t, prisma.organization, "findUnique", async () => null);
  stub(t, prisma, "$transaction", async (cb) =>
    cb({
      organization: {
        create: async (args) => ({ id: "org-g1", ...args.data }),
      },
      user: {
        create: async (args) => {
          createdGoogleUser = { id: "user-g1", ...args.data };
          return createdGoogleUser;
        },
      },
    })
  );
  stub(t, prisma.user, "update", async (args) => ({ id: args.where.id, ...args.data }));

  const validToken = createSignedGoogleToken(
    privateKey.export({ format: "pem", type: "pkcs8" }),
    baseClaims,
    "google-key-1"
  );
  const newGoogleRes = await invokeApp({
    method: "POST",
    url: "/api/auth/google",
    body: { idToken: validToken, organizationName: "Google Academy" },
  });
  assert.equal(newGoogleRes.status, 200);
  assert.equal(newGoogleRes.body.data.organization.plan, Plan.FREE);
  assert.equal(newGoogleRes.body.data.user.role, Role.ADMIN);
  assert.equal(newGoogleRes.body.data.isNewOrganization, true);
  assert.equal(createdGoogleUser.password, null);
  assert.equal(createdGoogleUser.googleId, "google-sub-123");

  // 3. SUPER_ADMIN account cannot sign in or link with Google
  stub(t, prisma.user, "findUnique", async (args) => {
    if (args.where.googleId || args.where.email) {
      return {
        id: "super-1",
        name: "Platform Super Admin",
        email: "founder@newcollege.edu",
        role: Role.SUPER_ADMIN,
        organizationId: null,
        organization: null,
        password: await bcrypt.hash("SuperPass!123", 4),
        googleId: null,
        emailVerified: false,
        isActive: true,
      };
    }
    return null;
  });
  const superTokenCheck = createSignedGoogleToken(
    privateKey.export({ format: "pem", type: "pkcs8" }),
    { ...baseClaims, jti: "jti-super-deny" },
    "google-key-1"
  );
  const superDeny = await invokeApp({
    method: "POST",
    url: "/api/auth/google",
    body: { idToken: superTokenCheck },
  });
  assert.equal(superDeny.status, 403);

  // 4. Existing legacy/ADMIN password account requires explicit password link verification (409 -> /google/link)
  const adminPasswordHash = await bcrypt.hash("AdminSecret!1", 4);
  let storedGoogleId = null;
  stub(t, prisma.user, "findUnique", async (args) => {
    if (args.where.googleId) {
      return storedGoogleId
        ? {
            id: "admin-legacy",
            name: "Legacy Admin",
            email: "founder@newcollege.edu",
            role: Role.ADMIN,
            organizationId: "org-legacy",
            organization: {
              id: "org-legacy",
              name: "Legacy Org",
              slug: "legacy-org",
              plan: Plan.PRO,
              isActive: true,
            },
            password: adminPasswordHash,
            googleId: storedGoogleId,
            emailVerified: true,
            requiresEmailVerification: false,
            isActive: true,
          }
        : null;
    }
    if (args.where.email === "founder@newcollege.edu") {
      return {
        id: "admin-legacy",
        name: "Legacy Admin",
        email: "founder@newcollege.edu",
        role: Role.ADMIN,
        organizationId: "org-legacy",
        organization: {
          id: "org-legacy",
          name: "Legacy Org",
          slug: "legacy-org",
          plan: Plan.PRO,
          isActive: true,
        },
        password: adminPasswordHash,
        googleId: storedGoogleId,
        emailVerified: false,
        requiresEmailVerification: false,
        isActive: true,
      };
    }
    return null;
  });

  // Legacy unverified user can still sign in with password cleanly without being locked out
  const legacyLogin = await invokeApp({
    method: "POST",
    url: "/api/auth/login",
    body: { email: "founder@newcollege.edu", password: "AdminSecret!1" },
  });
  assert.equal(legacyLogin.status, 200);

  const needsLinkToken = createSignedGoogleToken(
    privateKey.export({ format: "pem", type: "pkcs8" }),
    { ...baseClaims, jti: "jti-needs-link" },
    "google-key-1"
  );
  // Unlinked Google login on existing ADMIN rejects with 409 GOOGLE_LINK_VERIFICATION_REQUIRED
  const needsLink = await invokeApp({
    method: "POST",
    url: "/api/auth/google",
    body: { idToken: needsLinkToken },
  });
  assert.equal(needsLink.status, 409);
  assert.equal(needsLink.body.code, "GOOGLE_LINK_VERIFICATION_REQUIRED");

  // Linking with wrong password rejects 401
  const wrongLinkPwd = await invokeApp({
    method: "POST",
    url: "/api/auth/google/link",
    body: { idToken: needsLinkToken, password: "WrongPassword!1" },
  });
  assert.equal(wrongLinkPwd.status, 401);

  // Linking with fresh token & valid password preserves org & role
  const linkToken2 = createSignedGoogleToken(
    privateKey.export({ format: "pem", type: "pkcs8" }),
    { ...baseClaims, jti: "jti-2" },
    "google-key-1"
  );
  stub(t, prisma.user, "update", async (args) => {
    if (args.data.googleId) {
      storedGoogleId = args.data.googleId;
    }
    return {
      id: "admin-legacy",
      name: "Legacy Admin",
      email: "founder@newcollege.edu",
      role: Role.ADMIN,
      organizationId: "org-legacy",
      organization: {
        id: "org-legacy",
        name: "Legacy Org",
        slug: "legacy-org",
        plan: Plan.PRO,
        isActive: true,
      },
      googleId: storedGoogleId,
      emailVerified: true,
    };
  });

  const linkOk = await invokeApp({
    method: "POST",
    url: "/api/auth/google/link",
    body: { idToken: linkToken2, password: "AdminSecret!1" },
  });
  assert.equal(linkOk.status, 200);
  assert.equal(linkOk.body.data.user.organizationId, "org-legacy");
  assert.equal(linkOk.body.data.user.role, Role.ADMIN);

  // Replaying same Google jti on /google/link rejects 401
  const linkReplay = await invokeApp({
    method: "POST",
    url: "/api/auth/google/link",
    body: { idToken: linkToken2, password: "AdminSecret!1" },
  });
  assert.equal(linkReplay.status, 401);
});

test("Forgot password OTP, reset password session revocation, and change password (password + Google-only)", async (t) => {
  setJwtEnv(t);
  clearGoogleJwksCache();
  clearConsumedGoogleJtiCache();
  clearEmailDomainCache();
  setEmailDnsResolverForTests({
    resolveMx: async () => [{ exchange: "mx.college.edu", priority: 10 }],
    resolve4: async () => [],
    resolve6: async () => [],
  });
  t.after(() => {
    setEmailDnsResolverForTests(null);
    clearEmailDomainCache();
  });
  const bcrypt = require("bcrypt");

  process.env.BREVO_API_KEY = "brevo-test-key";
  process.env.EMAIL_FROM_ADDRESS = "noreply@nexora.test";
  process.env.GOOGLE_CLIENT_ID = "nexora-google-client-id.apps.googleusercontent.com";

  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const publicJwk = {
    ...publicKey.export({ format: "jwk" }),
    kid: "google-key-2",
    alg: "RS256",
    use: "sig",
  };

  const origFetch = globalThis.fetch;
  let sentEmails = 0;
  let lastOtp = null;
  t.after(() => {
    globalThis.fetch = origFetch;
    clearGoogleJwksCache();
    clearConsumedGoogleJtiCache();
    delete process.env.BREVO_API_KEY;
    delete process.env.EMAIL_FROM_ADDRESS;
    delete process.env.GOOGLE_CLIENT_ID;
  });

  globalThis.fetch = async (url, init) => {
    if (String(url).includes("googleapis.com/oauth2/v3/certs")) {
      return {
        ok: true,
        headers: { get: () => "public, max-age=300" },
        json: async () => ({ keys: [publicJwk] }),
      };
    }
    sentEmails += 1;
    const parsed = JSON.parse(String(init.body));
    const m = /\b(\d{6})\b/.exec(parsed.textContent);
    lastOtp = m ? m[1] : null;
    return { ok: true, status: 201, json: async () => ({ messageId: "m-reset" }) };
  };

  const resetUser = {
    id: "user-reset-1",
    name: "Counselor Reset",
    email: "counselor@college.edu",
    role: Role.COUNSELOR,
    organizationId: "org-1",
    isActive: true,
    emailVerified: true,
    emailVerifiedAt: new Date(),
    password: await bcrypt.hash("OldPassword!1", 4),
    googleId: "google-reset-sub",
    refreshToken: "old-hashed-refresh-token",
    organization: { isActive: true },
  };

  const otps = [];
  const resetSessions = [];

  const legacyUnverifiedUser = {
    id: "user-legacy-unverified",
    name: "Legacy Unverified",
    email: "legacy@nexorauniversity.edu",
    role: Role.ADMIN,
    organizationId: "org-1",
    isActive: true,
    emailVerified: false,
    emailVerifiedAt: null,
    password: "hash",
    organization: { isActive: true },
  };
  const superAdminResetTarget = {
    id: "user-sa-target",
    name: "Super Admin",
    email: "superadmin@nexora.ai",
    role: Role.SUPER_ADMIN,
    organizationId: null,
    isActive: true,
    emailVerified: true,
    emailVerifiedAt: new Date(),
    password: "hash",
    organization: null,
  };

  stub(t, prisma.user, "findUnique", async (args) => {
    if (args.where.email === resetUser.email || args.where.id === resetUser.id) {
      return resetUser;
    }
    if (args.where.email === legacyUnverifiedUser.email) {
      return legacyUnverifiedUser;
    }
    if (args.where.email === superAdminResetTarget.email) {
      return superAdminResetTarget;
    }
    return null;
  });
  stub(t, prisma.emailOtp, "findFirst", async (args) => {
    const list = otps.filter(
      (r) =>
        r.email === args.where.email &&
        r.purpose === args.where.purpose &&
        r.consumedAt === null
    );
    return list[list.length - 1] || null;
  });
  stub(t, prisma.passwordResetSession, "findUnique", async (args) => {
    const found = resetSessions.find((s) => s.tokenHash === args.where.tokenHash);
    return found ? { ...found, user: resetUser } : null;
  });
  stub(t, prisma, "$transaction", async (cb) =>
    cb({
      emailOtp: {
        findFirst: async (args) => {
          const list = otps.filter(
            (r) =>
              r.email === args.where.email &&
              r.purpose === args.where.purpose &&
              r.consumedAt === null
          );
          return list[list.length - 1] || null;
        },
        updateMany: async (args) => {
          let count = 0;
          for (const r of otps) {
            if (
              (!args.where.id || r.id === args.where.id) &&
              (!args.where.email || r.email === args.where.email) &&
              (!args.where.purpose || r.purpose === args.where.purpose) &&
              r.consumedAt === null &&
              (!args.where.expiresAt?.gt || r.expiresAt > args.where.expiresAt.gt) &&
              (args.where.attempts?.lt === undefined || r.attempts < args.where.attempts.lt)
            ) {
              Object.assign(r, args.data);
              count += 1;
            }
          }
          return { count };
        },
        create: async (args) => {
          const row = {
            id: `rotp-${otps.length + 1}`,
            consumedAt: null,
            ...args.data,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          otps.push(row);
          return row;
        },
      },
      passwordResetSession: {
        updateMany: async (args) => {
          let count = 0;
          for (const s of resetSessions) {
            if (
              (!args.where.id || s.id === args.where.id) &&
              (!args.where.userId || s.userId === args.where.userId) &&
              s.consumedAt === null &&
              (!args.where.expiresAt?.gt || s.expiresAt > args.where.expiresAt.gt)
            ) {
              Object.assign(s, args.data);
              count += 1;
            }
          }
          return { count };
        },
        create: async (args) => {
          const row = { id: `rs-${resetSessions.length + 1}`, consumedAt: null, ...args.data };
          resetSessions.push(row);
          return row;
        },
      },
      user: {
        update: async (args) => {
          Object.assign(resetUser, args.data);
          return resetUser;
        },
      },
    })
  );
  stub(t, prisma.user, "update", async (args) => {
    Object.assign(resetUser, args.data);
    return resetUser;
  });

  // 1. Generic response prevents enumeration on unknown, legacy unverified, or SUPER_ADMIN email without sending email
  const unknownRes = await invokeApp({
    method: "POST",
    url: "/api/auth/forgot-password",
    body: { email: "nobody@unknown.edu" },
  });
  assert.equal(unknownRes.status, 200);
  assert.equal(sentEmails, 0);

  const legacyForgot = await invokeApp({
    method: "POST",
    url: "/api/auth/forgot-password",
    body: { email: "legacy@nexorauniversity.edu" },
  });
  assert.equal(legacyForgot.status, 200);
  assert.equal(sentEmails, 0);

  const saForgot = await invokeApp({
    method: "POST",
    url: "/api/auth/forgot-password",
    body: { email: "superadmin@nexora.ai" },
  });
  assert.equal(saForgot.status, 200);
  assert.equal(sentEmails, 0);

  // 2. Valid user receives OTP; second request within 60s silently suppresses duplicate send
  const forgotOk = await invokeApp({
    method: "POST",
    url: "/api/auth/forgot-password",
    body: { email: "counselor@college.edu" },
  });
  assert.equal(forgotOk.status, 200);
  assert.equal(sentEmails, 1);
  assert.ok(/^\d{6}$/.test(lastOtp));

  const forgotWithinCooldown = await invokeApp({
    method: "POST",
    url: "/api/auth/forgot-password",
    body: { email: "counselor@college.edu" },
  });
  assert.equal(forgotWithinCooldown.status, 200);
  assert.equal(sentEmails, 1);

  // 3. Verify OTP issues single-use resetToken; reset password revokes refreshToken
  const verifyResetRes = await invokeApp({
    method: "POST",
    url: "/api/auth/forgot-password/verify-otp",
    body: { email: "counselor@college.edu", otp: lastOtp },
  });
  assert.equal(verifyResetRes.status, 200);
  const resetToken = verifyResetRes.body.data.resetToken;
  assert.ok(resetToken);

  const resetOk = await invokeApp({
    method: "POST",
    url: "/api/auth/reset-password",
    body: {
      resetToken,
      newPassword: "NewPassword!2",
      confirmPassword: "NewPassword!2",
    },
  });
  assert.equal(resetOk.status, 200);
  assert.equal(resetUser.refreshToken, null);
  assert.equal(await bcrypt.compare("NewPassword!2", resetUser.password), true);

  // Replaying consumed resetToken fails
  const resetReplay = await invokeApp({
    method: "POST",
    url: "/api/auth/reset-password",
    body: {
      resetToken,
      newPassword: "AnotherPassword!3",
      confirmPassword: "AnotherPassword!3",
    },
  });
  assert.equal(resetReplay.status, 400);

  // 4. Authenticated Change Password revokes refresh session
  resetUser.refreshToken = "active-refresh-hash";
  const accessToken = generateAccessToken({
    userId: resetUser.id,
    organizationId: resetUser.organizationId,
    role: resetUser.role,
  });

  const wrongCurrent = await invokeApp({
    method: "POST",
    url: "/api/auth/change-password",
    headers: { authorization: `Bearer ${accessToken}` },
    body: {
      currentPassword: "WrongCurrent!9",
      newPassword: "ChangedPassword!4",
      confirmPassword: "ChangedPassword!4",
    },
  });
  assert.equal(wrongCurrent.status, 401);

  const changeOk = await invokeApp({
    method: "POST",
    url: "/api/auth/change-password",
    headers: { authorization: `Bearer ${accessToken}` },
    body: {
      currentPassword: "NewPassword!2",
      newPassword: "ChangedPassword!4",
      confirmPassword: "ChangedPassword!4",
    },
  });
  assert.equal(changeOk.status, 200);
  assert.equal(resetUser.refreshToken, null);
  assert.equal(
    await bcrypt.compare("ChangedPassword!4", resetUser.password),
    true
  );

  // 5. Google-only user (password: null) requires valid Google reauthentication to set password
  resetUser.password = null;
  resetUser.refreshToken = "google-refresh-hash";
  const nowSec = Math.floor(Date.now() / 1000);
  const wrongGoogleTok = createSignedGoogleToken(
    privateKey.export({ format: "pem", type: "pkcs8" }),
    {
      iss: "https://accounts.google.com",
      aud: process.env.GOOGLE_CLIENT_ID,
      sub: "different-google-sub",
      email: resetUser.email,
      email_verified: true,
      exp: nowSec + 3600,
      jti: "reauth-wrong-1",
    },
    "google-key-2"
  );
  const googleReauthMismatch = await invokeApp({
    method: "POST",
    url: "/api/auth/change-password",
    headers: { authorization: `Bearer ${accessToken}` },
    body: {
      googleIdToken: wrongGoogleTok,
      newPassword: "SetFromGoogle!5",
      confirmPassword: "SetFromGoogle!5",
    },
  });
  assert.equal(googleReauthMismatch.status, 401);

  const validGoogleReauthTok = createSignedGoogleToken(
    privateKey.export({ format: "pem", type: "pkcs8" }),
    {
      iss: "https://accounts.google.com",
      aud: process.env.GOOGLE_CLIENT_ID,
      sub: resetUser.googleId,
      email: resetUser.email,
      email_verified: true,
      exp: nowSec + 3600,
      jti: "reauth-ok-1",
    },
    "google-key-2"
  );
  const googleChangeOk = await invokeApp({
    method: "POST",
    url: "/api/auth/change-password",
    headers: { authorization: `Bearer ${accessToken}` },
    body: {
      googleIdToken: validGoogleReauthTok,
      newPassword: "SetFromGoogle!5",
      confirmPassword: "SetFromGoogle!5",
    },
  });
  assert.equal(googleChangeOk.status, 200);
  assert.equal(resetUser.refreshToken, null);
  assert.equal(
    await bcrypt.compare("SetFromGoogle!5", resetUser.password),
    true
  );
});

test("SubscriptionService enforces plan entitlements, concurrency-safe limits, expiry downgrades, and legacy preservation", async (t) => {
  const service = new SubscriptionService();
  const plansPayload = service.getPublicPlans();
  assert.equal(plansPayload.plans.length, 3);
  const byPlan = Object.fromEntries(plansPayload.plans.map((p) => [p.plan, p]));
  assert.equal(byPlan.FREE.monthlyPriceInr, 0);
  assert.equal(byPlan.FREE.maxLeads, 50);
  assert.equal(byPlan.FREE.maxActiveUsers, 2);
  assert.equal(byPlan.PRO.monthlyPriceInr, 1499);
  assert.equal(byPlan.PRO.maxLeads, 2000);
  assert.equal(byPlan.PRO.maxActiveUsers, 10);
  assert.equal(byPlan.ENTERPRISE.monthlyPriceInr, 4999);
  assert.equal(byPlan.ENTERPRISE.maxLeads, null);
  assert.equal(byPlan.ENTERPRISE.maxActiveUsers, null);

  let orgRow = {
    id: "org-sub-1",
    name: "Sunrise Academy",
    isActive: true,
    plan: Plan.FREE,
    creationSource: "SELF_SERVE_OTP",
    subscriptionManagement: "SELF_SERVE",
    subscriptionStatus: SubscriptionStatus.FREE,
    currentPeriodStart: null,
    currentPeriodEnd: null,
    complimentaryExpiresAt: null,
    cancelAtPeriodEnd: false,
    cancelledAt: null,
    customMaxLeads: null,
    customMaxUsers: null,
    customFeatures: null,
  };
  let leadsCount = 50;
  let activeUsersCount = 2;
  const auditLogs = [];

  stub(t, prisma, "$executeRaw", async () => 1);
  stub(t, prisma.organization, "findUnique", async () => orgRow);
  stub(t, prisma.organization, "update", async (args) => {
    orgRow = { ...orgRow, ...args.data };
    return orgRow;
  });
  stub(t, prisma.lead, "count", async () => leadsCount);
  stub(t, prisma.user, "count", async () => activeUsersCount);
  stub(t, prisma.subscriptionAuditLog, "create", async (args) => {
    auditLogs.push(args.data);
    return args.data;
  });

  // 1. FREE blocks premium features with FEATURE_NOT_AVAILABLE
  for (const locked of [
    "ADMISSION_PAYMENTS",
    "DOCUMENTS",
    "CSV_IMPORT_EXPORT",
    "MESSAGE_TEMPLATES",
    "WHATSAPP_INTEGRATION",
    "AI_ADMISSION_CALLING",
    "AUTOMATED_FOLLOWUPS",
    "ADVANCED_ANALYTICS",
  ]) {
    await assert.rejects(
      service.assertFeatureEnabled(orgRow.id, locked),
      (err) => err instanceof AppError && err.statusCode === 403 && err.code === "FEATURE_NOT_AVAILABLE"
    );
  }

  // 2. Lead limit and active user limit return PLAN_LIMIT_REACHED
  await assert.rejects(
    service.assertWithinLeadLimit(prisma, orgRow.id, 1),
    (err) => err instanceof AppError && err.statusCode === 403 && err.code === "PLAN_LIMIT_REACHED"
  );
  await assert.rejects(
    service.assertWithinTeamMemberLimit(prisma, orgRow.id, 1),
    (err) => err instanceof AppError && err.statusCode === 403 && err.code === "PLAN_LIMIT_REACHED"
  );

  // Reactivating inactive user enforces active member quota
  stub(t, prisma, "$transaction", async (cb) => cb(prisma));
  stub(t, prisma.user, "findFirst", async () => ({
    id: "inactive-u",
    organizationId: orgRow.id,
    role: Role.COUNSELOR,
    isActive: false,
  }));
  await assert.rejects(
    new UserService().updateUserStatus("admin-1", Role.ADMIN, "inactive-u", orgRow.id, {
      isActive: true,
    }),
    (err) => err instanceof AppError && err.statusCode === 403 && err.code === "PLAN_LIMIT_REACHED"
  );

  // 3. PENDING_PAYMENT does NOT unlock paid access
  orgRow.plan = Plan.PRO;
  orgRow.subscriptionStatus = SubscriptionStatus.PENDING_PAYMENT;
  const pendingEntitlements = await service.getEffectiveEntitlements(orgRow.id);
  assert.equal(pendingEntitlements.effectivePlan, Plan.FREE);

  // 4. Expired complimentary PRO safely reverts to FREE while preserving over-limit CSV export
  orgRow.plan = Plan.PRO;
  orgRow.subscriptionManagement = "SUPER_ADMIN_MANAGED";
  orgRow.subscriptionStatus = SubscriptionStatus.COMPLIMENTARY;
  orgRow.complimentaryExpiresAt = new Date(Date.now() - 60_000);
  leadsCount = 120; // Over FREE limit of 50 after downgrade

  const downgraded = await service.getOrganizationSubscriptionSummary(orgRow.id);
  assert.equal(downgraded.effectivePlan, Plan.FREE);
  assert.equal(downgraded.subscriptionStatus, SubscriptionStatus.EXPIRED);
  assert.equal(downgraded.overLeadLimit, true);
  assert.ok(auditLogs.some((a) => a.action === "EXPIRED_DOWNGRADE"));
  // Downgraded over-limit org can still export existing data without data loss
  await service.assertCsvExportAllowed(orgRow.id);

  // 5. LEGACY_MANAGED PRO org never auto-downgrades
  orgRow.plan = Plan.PRO;
  orgRow.subscriptionManagement = "LEGACY_MANAGED";
  orgRow.subscriptionStatus = SubscriptionStatus.ACTIVE;
  orgRow.currentPeriodEnd = null;
  orgRow.complimentaryExpiresAt = null;
  const legacyEntitlements = await service.getEffectiveEntitlements(orgRow.id);
  assert.equal(legacyEntitlements.effectivePlan, Plan.PRO);
});

test("Express HTTP subscription routes enforce feature locks, RBAC, Razorpay order/signature/webhook, production test-mode guard, and Super Admin controls", async (t) => {
  const prevKeyId = process.env.RAZORPAY_KEY_ID;
  const prevKeySecret = process.env.RAZORPAY_KEY_SECRET;
  const prevWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const prevNodeEnv = process.env.NODE_ENV;
  const prevAllowTestProd = process.env.RAZORPAY_ALLOW_TEST_SUBSCRIPTION_ACTIVATION;

  process.env.RAZORPAY_KEY_ID = "rzp_test_nexora_unit_key";
  process.env.RAZORPAY_KEY_SECRET = "unit_razorpay_secret_123456";
  process.env.RAZORPAY_WEBHOOK_SECRET = "unit_webhook_secret_654321";
  process.env.NODE_ENV = "test";
  delete process.env.RAZORPAY_ALLOW_TEST_SUBSCRIPTION_ACTIVATION;

  t.after(() => {
    if (prevKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
    else process.env.RAZORPAY_KEY_ID = prevKeyId;
    if (prevKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = prevKeySecret;
    if (prevWebhookSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
    else process.env.RAZORPAY_WEBHOOK_SECRET = prevWebhookSecret;
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevAllowTestProd === undefined) delete process.env.RAZORPAY_ALLOW_TEST_SUBSCRIPTION_ACTIVATION;
    else process.env.RAZORPAY_ALLOW_TEST_SUBSCRIPTION_ACTIVATION = prevAllowTestProd;
  });

  const users = new Map([
    [
      "super-1",
      { id: "super-1", role: Role.SUPER_ADMIN, isActive: true, organizationId: null, organization: null },
    ],
    [
      "admin-a",
      {
        id: "admin-a",
        name: "Admin A",
        email: "admin-a@org.edu",
        role: Role.ADMIN,
        isActive: true,
        organizationId: "org-a",
        organization: { id: "org-a", isActive: true },
      },
    ],
    [
      "counselor-a",
      {
        id: "counselor-a",
        name: "Counselor A",
        email: "counselor-a@org.edu",
        role: Role.COUNSELOR,
        isActive: true,
        organizationId: "org-a",
        organization: { id: "org-a", isActive: true },
      },
    ],
  ]);

  let orgA = {
    id: "org-a",
    name: "Org A",
    slug: "org-a",
    isActive: true,
    plan: Plan.FREE,
    creationSource: "SELF_SERVE_OTP",
    subscriptionManagement: "SELF_SERVE",
    subscriptionStatus: SubscriptionStatus.FREE,
    currentPeriodStart: null,
    currentPeriodEnd: null,
    complimentaryExpiresAt: null,
    cancelAtPeriodEnd: false,
    cancelledAt: null,
    customMaxLeads: null,
    customMaxUsers: null,
    customFeatures: null,
  };

  const payments = [];
  const webhookEvents = new Set();
  const auditLogs = [];

  stub(t, prisma.user, "findUnique", async (args) => {
    if (args.where.id) return users.get(args.where.id) || null;
    return null;
  });
  stub(t, prisma.organization, "findUnique", async (args) =>
    args.where.id === "org-a" ? orgA : null
  );
  stub(t, prisma.organization, "update", async (args) => {
    orgA = { ...orgA, ...args.data };
    return orgA;
  });
  stub(t, prisma.lead, "count", async () => 3);
  stub(t, prisma.user, "count", async () => 1);
  stub(t, prisma, "$transaction", async (cb) => cb(prisma));
  stub(t, prisma.subscriptionPayment, "create", async (args) => {
    const row = { id: `subpay-${payments.length + 1}`, createdAt: new Date(), ...args.data };
    payments.push(row);
    return row;
  });
  stub(t, prisma.subscriptionPayment, "findUnique", async (args) =>
    payments.find((p) => p.gatewayOrderId === args.where.gatewayOrderId) || null
  );
  stub(t, prisma.subscriptionPayment, "update", async (args) => {
    const idx = payments.findIndex((p) => p.id === args.where.id);
    payments[idx] = { ...payments[idx], ...args.data };
    return payments[idx];
  });
  stub(t, prisma.subscriptionPayment, "findMany", async () => payments);
  stub(t, prisma.subscriptionAuditLog, "create", async (args) => {
    const row = { id: `audit-${auditLogs.length + 1}`, createdAt: new Date(), ...args.data };
    auditLogs.push(row);
    return row;
  });
  stub(t, prisma.subscriptionAuditLog, "findMany", async () => auditLogs);
  stub(t, prisma.subscriptionWebhookEvent, "create", async (args) => {
    if (webhookEvents.has(args.data.eventId)) {
      const err = new Error("Duplicate webhook event");
      err.code = "P2002";
      throw err;
    }
    webhookEvents.add(args.data.eventId);
    return args.data;
  });

  const adminToken = generateAccessToken({ userId: "admin-a", organizationId: "org-a", role: Role.ADMIN });
  const counselorToken = generateAccessToken({ userId: "counselor-a", organizationId: "org-a", role: Role.COUNSELOR });
  const superToken = generateAccessToken({ userId: "super-1", organizationId: null, role: Role.SUPER_ADMIN });

  // 1. Public plans catalog
  const plansRes = await invokeApp({ method: "GET", url: "/api/subscriptions/plans" });
  assert.equal(plansRes.status, 200);
  assert.equal(plansRes.body.data.plans.length, 3);

  // 2. Counselor cannot initiate checkout or read billing history
  const counselorCheckout = await invokeApp({
    method: "POST",
    url: "/api/subscriptions/checkout/order",
    headers: { authorization: `Bearer ${counselorToken}` },
    body: { plan: "PRO" },
  });
  assert.equal(counselorCheckout.status, 403);

  const counselorPayments = await invokeApp({
    method: "GET",
    url: "/api/subscriptions/payments",
    headers: { authorization: `Bearer ${counselorToken}` },
  });
  assert.equal(counselorPayments.status, 403);

  // 3. FREE org is blocked from premium CRM endpoints & background automations
  const blockedSources = await invokeApp({
    method: "GET",
    url: "/api/dashboard/sources",
    headers: { authorization: `Bearer ${adminToken}` },
  });
  assert.equal(blockedSources.status, 403);
  assert.equal(blockedSources.body.code, "FEATURE_NOT_AVAILABLE");

  const blockedWhatsapp = await invokeApp({
    method: "POST",
    url: "/api/communications/whatsapp/send",
    headers: { authorization: `Bearer ${adminToken}` },
    body: { leadId: "lead-1", content: "Hello" },
  });
  assert.equal(blockedWhatsapp.status, 403);
  assert.equal(blockedWhatsapp.body.code, "FEATURE_NOT_AVAILABLE");

  const blockedAiCall = await invokeApp({
    method: "POST",
    url: "/api/communications/voice/initiate",
    headers: { authorization: `Bearer ${adminToken}` },
    body: { leadId: "lead-1" },
  });
  assert.equal(blockedAiCall.status, 403);
  assert.equal(blockedAiCall.body.code, "FEATURE_NOT_AVAILABLE");

  const blockedAutoExec = await new AutomationExecutor().execute({
    event: AutomationEvent.LEAD_CREATED,
    organizationId: "org-a",
    leadId: "lead-1",
    triggeredByUserId: "admin-a",
  });
  assert.equal(blockedAutoExec.executed, false);
  assert.match(blockedAutoExec.reason, /Automated Follow-ups/);

  // 4. Test-mode keys blocked in production unless live keys configured
  process.env.NODE_ENV = "production";
  await assert.rejects(
    subscriptionService.createCheckoutOrder("org-a", "admin-a", "PRO", async () => {
      throw new Error("Should not call Razorpay in prod test-mode block");
    }),
    (err) => err instanceof AppError && err.statusCode === 403 && err.code === "TEST_MODE_BLOCKED_IN_PRODUCTION"
  );
  process.env.NODE_ENV = "test";

  // 5. Server-controlled Razorpay order creation & HMAC signature verification
  let createdRazorpayPayload = null;
  const order = await subscriptionService.createCheckoutOrder(
    "org-a",
    "admin-a",
    "PRO",
    async (_url, init) => {
      createdRazorpayPayload = JSON.parse(init.body);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          id: "order_rzp_unit_001",
          amount: createdRazorpayPayload.amount,
          currency: "INR",
        }),
      };
    }
  );
  assert.equal(createdRazorpayPayload.amount, 149900); // ₹1,499 server-controlled
  assert.equal(order.mode, SubscriptionPaymentMode.TEST);

  // Bad signature rejected
  const badVerify = await invokeApp({
    method: "POST",
    url: "/api/subscriptions/checkout/verify",
    headers: { authorization: `Bearer ${adminToken}` },
    body: {
      orderId: "order_rzp_unit_001",
      paymentId: "pay_rzp_unit_001",
      signature: "deadbeef00",
    },
  });
  assert.equal(badVerify.status, 400);
  assert.equal(badVerify.body.code, "INVALID_PAYMENT_SIGNATURE");

  // Valid HMAC signature requires Razorpay payment status=captured, matching order_id, amount, currency
  const validPaySig = createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update("order_rzp_unit_001|pay_rzp_unit_001")
    .digest("hex");

  const origFetchForRzp = globalThis.fetch;
  let gatewayPaymentState = {
    id: "pay_rzp_unit_001",
    order_id: "order_rzp_unit_001",
    status: "authorized",
    amount: 149900,
    currency: "INR",
  };
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("api.razorpay.com/v1/payments/")) {
      return {
        ok: true,
        status: 200,
        json: async () => gatewayPaymentState,
      };
    }
    return origFetchForRzp(url, init);
  };

  try {
    // Authorized (uncaptured) payment must not activate
    const notCapturedRes = await invokeApp({
      method: "POST",
      url: "/api/subscriptions/checkout/verify",
      headers: { authorization: `Bearer ${adminToken}` },
      body: {
        orderId: "order_rzp_unit_001",
        paymentId: "pay_rzp_unit_001",
        signature: validPaySig,
      },
    });
    assert.equal(notCapturedRes.status, 400);
    assert.equal(notCapturedRes.body.code, "PAYMENT_NOT_CAPTURED");
    assert.equal(orgA.plan, Plan.FREE);

    // Wrong amount or currency must not activate
    gatewayPaymentState = {
      id: "pay_rzp_unit_001",
      order_id: "order_rzp_unit_001",
      status: "captured",
      amount: 100,
      currency: "INR",
    };
    const wrongAmtRes = await invokeApp({
      method: "POST",
      url: "/api/subscriptions/checkout/verify",
      headers: { authorization: `Bearer ${adminToken}` },
      body: {
        orderId: "order_rzp_unit_001",
        paymentId: "pay_rzp_unit_001",
        signature: validPaySig,
      },
    });
    assert.equal(wrongAmtRes.status, 400);
    assert.equal(wrongAmtRes.body.code, "PAYMENT_AMOUNT_MISMATCH");

    // Captured payment with matching order, amount, and INR currency activates PRO
    gatewayPaymentState = {
      id: "pay_rzp_unit_001",
      order_id: "order_rzp_unit_001",
      status: "captured",
      amount: 149900,
      currency: "INR",
    };
    const okVerify = await invokeApp({
      method: "POST",
      url: "/api/subscriptions/checkout/verify",
      headers: { authorization: `Bearer ${adminToken}` },
      body: {
        orderId: "order_rzp_unit_001",
        paymentId: "pay_rzp_unit_001",
        signature: validPaySig,
      },
    });
    assert.equal(okVerify.status, 200);
    assert.equal(okVerify.body.data.effectivePlan, Plan.PRO);
    assert.equal(okVerify.body.data.subscriptionStatus, SubscriptionStatus.ACTIVE);
  } finally {
    globalThis.fetch = origFetchForRzp;
  }

  // 6. Webhook validates signature, captured/amount/currency match & enforces idempotency
  const whOrder = await subscriptionService.createCheckoutOrder(
    "org-a",
    "admin-a",
    "ENTERPRISE",
    async (_url, init) => ({
      ok: true,
      status: 200,
      json: async () => ({
        id: "order_rzp_unit_002",
        amount: JSON.parse(init.body).amount,
        currency: "INR",
      }),
    })
  );
  assert.equal(whOrder.amountInPaise, 499900);

  const whPayload = JSON.stringify({
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: "pay_rzp_unit_002",
          order_id: "order_rzp_unit_002",
          status: "captured",
          amount: 499900,
          currency: "INR",
        },
      },
    },
  });
  const whSig = createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
    .update(whPayload)
    .digest("hex");

  const badWhRes = await invokeApp({
    method: "POST",
    url: "/api/subscriptions/webhooks/razorpay",
    headers: { "x-razorpay-signature": "wrong-sig", "x-razorpay-event-id": "evt_1" },
    body: JSON.parse(whPayload),
    rawBody: whPayload,
  });
  assert.equal(badWhRes.status, 401);

  const whRes1 = await invokeApp({
    method: "POST",
    url: "/api/subscriptions/webhooks/razorpay",
    headers: { "x-razorpay-signature": whSig, "x-razorpay-event-id": "evt_1" },
    body: JSON.parse(whPayload),
    rawBody: whPayload,
  });
  assert.equal(whRes1.status, 200);
  assert.equal(whRes1.body.data.processed, true);
  assert.equal(orgA.plan, Plan.ENTERPRISE);

  // Replay with same event ID is safely ignored
  const whRes2 = await invokeApp({
    method: "POST",
    url: "/api/subscriptions/webhooks/razorpay",
    headers: { "x-razorpay-signature": whSig, "x-razorpay-event-id": "evt_1" },
    body: JSON.parse(whPayload),
    rawBody: whPayload,
  });
  assert.equal(whRes2.status, 200);
  assert.equal(whRes2.body.data.duplicate, true);

  // 7. Super Admin can assign complimentary access + custom limits with audit trail
  const saUpdate = await invokeApp({
    method: "PATCH",
    url: "/api/organizations/org-a/subscription",
    headers: { authorization: `Bearer ${superToken}` },
    body: {
      plan: "PRO",
      isComplimentary: true,
      complimentaryExpiresAt: new Date(Date.now() + 86400 * 30 * 1000).toISOString(),
      customMaxLeads: 5000,
      reason: "Partner university grant",
    },
  });
  assert.equal(saUpdate.status, 200);
  assert.equal(saUpdate.body.data.subscriptionStatus, SubscriptionStatus.COMPLIMENTARY);
  assert.equal(saUpdate.body.data.maxLeads, 5000);
  assert.ok(auditLogs.some((a) => a.action === "COMPLIMENTARY_GRANTED"));

  // 8. Admin can immediately downgrade back to FREE preserving existing data
  const cancelRes = await invokeApp({
    method: "POST",
    url: "/api/subscriptions/cancel",
    headers: { authorization: `Bearer ${adminToken}` },
    body: { immediate: true },
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.body.data.effectivePlan, Plan.FREE);
  assert.equal(cancelRes.body.data.subscriptionStatus, SubscriptionStatus.CANCELLED);

  // 9. Missing Razorpay credentials disable online checkout cleanly without crashing startup
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;

  const unconfiguredPlans = await invokeApp({
    method: "GET",
    url: "/api/subscriptions/plans",
  });
  assert.equal(unconfiguredPlans.status, 200);
  assert.equal(unconfiguredPlans.body.data.billingConfigured, false);

  const disabledOrder = await invokeApp({
    method: "POST",
    url: "/api/subscriptions/checkout/order",
    headers: { authorization: `Bearer ${adminToken}` },
    body: { plan: "PRO" },
  });
  assert.equal(disabledOrder.status, 503);
  assert.equal(disabledOrder.body.code, "PAYMENT_GATEWAY_NOT_CONFIGURED");
  assert.match(disabledOrder.body.message, /Online subscription payments are currently unavailable/i);

  // Super Admin manual plan assignment still works with Razorpay unconfigured
  const saManualAssign = await invokeApp({
    method: "PATCH",
    url: "/api/organizations/org-a/subscription",
    headers: { authorization: `Bearer ${superToken}` },
    body: { plan: "PRO", reason: "Offline onboarding" },
  });
  assert.equal(saManualAssign.status, 200);
  assert.equal(saManualAssign.body.data.effectivePlan, Plan.PRO);
});

test("Pre-OTP email syntax, DNS MX/fallback/Null MX, bounded timeout, caching, and Brevo quota protection", async (t) => {
  clearEmailDomainCache();
  setEmailDnsResolverForTests(null);

  const prevBrevoKey = process.env.BREVO_API_KEY;
  const prevFromAddr = process.env.EMAIL_FROM_ADDRESS;
  const origFetch = globalThis.fetch;

  process.env.BREVO_API_KEY = "brevo-test-email-guard";
  process.env.EMAIL_FROM_ADDRESS = "noreply@nexora.test";

  t.after(() => {
    clearEmailDomainCache();
    setEmailDnsResolverForTests(null);
    globalThis.fetch = origFetch;
    if (prevBrevoKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = prevBrevoKey;
    if (prevFromAddr === undefined) delete process.env.EMAIL_FROM_ADDRESS;
    else process.env.EMAIL_FROM_ADDRESS = prevFromAddr;
  });

  // 1. Strict syntax & normalization checks
  const validSyntax = normalizeAndValidateEmailSyntax("  Admission.Team+2026@IIT.Edu  ");
  assert.equal(validSyntax.valid, true);
  assert.equal(validSyntax.normalized, "admission.team+2026@iit.edu");
  assert.equal(validSyntax.asciiDomain, "iit.edu");

  for (const invalidEmail of [
    "",
    "plainaddress",
    "bad user@gmail.com",
    "a..b@gmail.com",
    ".leadingdot@gmail.com",
    "trailingdot.@gmail.com",
    "user@localhost",
    "user@123.456",
    "user@-badhost.com",
    "user@domain..com",
    `${"a".repeat(65)}@gmail.com`,
    `a@${"b".repeat(250)}.com`,
  ]) {
    assert.equal(
      normalizeAndValidateEmailSyntax(invalidEmail).valid,
      false,
      `Expected malformed email to be rejected: ${invalidEmail}`
    );
  }

  // 2. Direct API bypass attempts with invalid formats never invoke DNS or Brevo
  let dnsLookups = 0;
  let brevoCalls = 0;
  let otpDbWrites = 0;

  globalThis.fetch = async () => {
    brevoCalls += 1;
    return { ok: true, status: 201, json: async () => ({ messageId: "should-not-send" }) };
  };

  setEmailDnsResolverForTests({
    resolveMx: async (domain) => {
      dnsLookups += 1;
      if (domain === "gmail.com" || domain === "outlook.com" || domain === "university.edu") {
        return [{ exchange: `mx.${domain}`, priority: 10 }];
      }
      if (domain === "nullmx.example") {
        return [{ exchange: ".", priority: 0 }];
      }
      if (domain === "empty-mx.example") {
        return [{ exchange: "", priority: 0 }];
      }
      if (domain === "fallback-only.example") {
        const err = new Error("No MX");
        err.code = "ENODATA";
        throw err;
      }
      if (domain === "missing-domain.invalid") {
        const err = new Error("NXDOMAIN");
        err.code = "ENOTFOUND";
        throw err;
      }
      if (domain === "temp-timeout.example") {
        const err = new Error("DNS Timeout");
        err.code = "ETIMEOUT";
        throw err;
      }
      const err = new Error("Servfail");
      err.code = "ESERVFAIL";
      throw err;
    },
    resolve4: async (domain) => {
      if (domain === "fallback-only.example") return ["203.0.113.10"];
      const err = new Error("No A");
      err.code = "ENODATA";
      throw err;
    },
    resolve6: async () => {
      const err = new Error("No AAAA");
      err.code = "ENODATA";
      throw err;
    },
  });

  stub(t, prisma.user, "findUnique", async () => null);
  stub(t, prisma.emailOtp, "create", async () => {
    otpDbWrites += 1;
    return { id: "otp-should-not-exist" };
  });
  stub(t, prisma, "$transaction", async (cb) =>
    cb({
      emailOtp: {
        findFirst: async () => null,
        updateMany: async () => ({ count: 0 }),
        create: async () => {
          otpDbWrites += 1;
          return { id: "otp-created" };
        },
      },
    })
  );

  const testIpHeaders = { "x-forwarded-for": "198.51.100.42" };

  for (const endpoint of ["/api/auth/register/request-otp", "/api/auth/register"]) {
    const res = await invokeApp({
      method: "POST",
      url: endpoint,
      headers: testIpHeaders,
      body: {
        organizationName: "Bad Email Institute",
        name: "Tester",
        email: "user@localhost",
        password: "StrongPassword!2026",
        confirmPassword: "StrongPassword!2026",
      },
    });
    assert.equal(res.status, 400);
  }
  const badForgot = await invokeApp({
    method: "POST",
    url: "/api/auth/forgot-password",
    headers: testIpHeaders,
    body: { email: "bad..email@gmail.com" },
  });
  assert.equal(badForgot.status, 400);
  assert.equal(dnsLookups, 0);
  assert.equal(brevoCalls, 0);
  assert.equal(otpDbWrites, 0);

  // 3. Nonexistent domain and Null MX domains reject 400 without OTP write or Brevo call
  for (const badDomainEmail of [
    "user@missing-domain.invalid",
    "user@nullmx.example",
    "user@empty-mx.example",
  ]) {
    const res = await invokeApp({
      method: "POST",
      url: "/api/auth/register/request-otp",
      headers: testIpHeaders,
      body: {
        organizationName: "Valid Institute",
        name: "Tester",
        email: badDomainEmail,
        password: "StrongPassword!2026",
        confirmPassword: "StrongPassword!2026",
      },
    });
    assert.equal(res.status, 400, `Expected 400 for ${badDomainEmail}`);
  }
  assert.equal(otpDbWrites, 0);
  assert.equal(brevoCalls, 0);

  // Domain result is cached on repeated check without firing extra DNS query
  const lookupsBeforeCachedMiss = dnsLookups;
  await assert.rejects(verifyEmailDomainDeliverable("another@missing-domain.invalid"));
  assert.equal(dnsLookups, lookupsBeforeCachedMiss);

  // 4. Valid MX domains + A/AAAA fallback + transient DNS timeouts/slow DNS succeed cleanly
  const validDomain = await verifyEmailDomainDeliverable("  Student@University.EDU  ");
  assert.equal(validDomain, "student@university.edu");
  const lookupsAfterValid = dnsLookups;
  await verifyEmailDomainDeliverable("staff@university.edu");
  assert.equal(dnsLookups, lookupsAfterValid); // Cache hit!

  const fallbackRes = await verifyEmailDomainDeliverable("contact@fallback-only.example");
  assert.equal(fallbackRes, "contact@fallback-only.example");

  const tempFailRes = await verifyEmailDomainDeliverable("admin@temp-timeout.example");
  assert.equal(tempFailRes, "admin@temp-timeout.example");

  // Slow DNS lookup bounded cleanly by timeoutMs without rejecting legitimate user
  clearEmailDomainCache();
  const slowDnsResult = await verifyEmailDomainDeliverable("admin@slow-dns.example", {
    timeoutMs: 25,
    resolver: {
      resolveMx: () => new Promise(() => {}),
      resolve4: async () => [],
      resolve6: async () => [],
    },
  });
  assert.equal(slowDnsResult, "admin@slow-dns.example");

  // 5. Valid registration OTP request reaches Brevo & trims/normalizes email
  const okRegRes = await invokeApp({
    method: "POST",
    url: "/api/auth/register/request-otp",
    headers: { "x-forwarded-for": "198.51.100.43" },
    body: {
      organizationName: "Valid Gmail College",
      name: "Admit Admin",
      email: "  Valid.Admin@Gmail.COM  ",
      password: "StrongPassword!2026",
      confirmPassword: "StrongPassword!2026",
    },
  });
  assert.equal(okRegRes.status, 200);
  assert.equal(okRegRes.body.data.email, "valid.admin@gmail.com");
  assert.equal(otpDbWrites, 1);
  assert.equal(brevoCalls, 1);

  // 6. Rate limiter runs before DNS lookups
  const prevNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "development";
  try {
    clearEmailDomainCache();
    const rateIpHeaders = { "x-forwarded-for": "198.51.100.99" };
    for (let i = 0; i < 12; i += 1) {
      await invokeApp({
        method: "POST",
        url: "/api/auth/register/request-otp",
        headers: rateIpHeaders,
        body: {
          organizationName: "Rate Check College",
          name: "Tester",
          email: `rate-${i}@missing-domain.invalid`,
          password: "StrongPassword!2026",
          confirmPassword: "StrongPassword!2026",
        },
      });
    }
    const lookupsBeforeRateBlock = dnsLookups;
    const rateLimited = await invokeApp({
      method: "POST",
      url: "/api/auth/register/request-otp",
      headers: rateIpHeaders,
      body: {
        organizationName: "Rate Check College",
        name: "Tester",
        email: "uncached-domain-rate@another-missing.invalid",
        password: "StrongPassword!2026",
        confirmPassword: "StrongPassword!2026",
      },
    });
    assert.equal(rateLimited.status, 429);
    assert.equal(dnsLookups, lookupsBeforeRateBlock);
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
  }
});
