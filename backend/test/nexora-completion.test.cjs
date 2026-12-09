"use strict";

const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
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
  FollowUpStatus,
  LeadStage,
  LeadStatus,
  PaymentMethod,
  Role,
} = require("@prisma/client");
const { createHmac } = require("node:crypto");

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
  stub(t, prisma.user, "findFirst", async () => ({
    id: "tenant-user",
    organizationId: "org-a",
    role: Role.COUNSELOR,
  }));
  stub(t, prisma.user, "update", async (args) => {
    updatedData = args.data;
    return { id: "tenant-user", ...args.data };
  });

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
