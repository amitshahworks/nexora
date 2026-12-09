const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { Readable } = require("node:stream");
const { test } = require("node:test");
const jwt = require("jsonwebtoken");

const { FollowUpStatus, NotificationEntity, Role } = require("@prisma/client");
const { prisma } = require("../dist/src/config/prisma.js");
const { AppError } = require("../dist/src/utils/app-error.js");
const { authMiddleware } = require("../dist/src/middlewares/auth.middleware.js");
const {
  generateAccessToken,
  generateRefreshToken,
  validateJwtConfiguration,
  verifyAccessToken,
  verifyRefreshToken,
} = require("../dist/src/utils/jwt.js");
const { LeadService } = require("../dist/src/modules/lead/lead.service.js");
const { AuthService } = require("../dist/src/modules/auth/auth.service.js");
const { FollowUpService } = require("../dist/src/modules/followup/followup.service.js");
const { DocumentService } = require("../dist/src/modules/document/document.service.js");
const { CommunicationService } = require("../dist/src/modules/communication/communication.service.js");
const { DashboardService } = require("../dist/src/modules/dashboard/dashboard.service.js");
const {
  csvUpload,
  validateCsvUploadContent,
  MAX_CSV_UPLOAD_BYTES,
} = require("../dist/src/middlewares/csv-upload.middleware.js");
const { parseLeadCsv } = require("../dist/src/modules/lead/lead.controller.js");
const {
  buildLeadAccessWhere,
  buildFollowUpAccessWhere,
  findLeadOrThrow,
  notifyLeadAssigned,
  notifyLeadStatusChanged,
} = require("../dist/src/modules/lead/lead.helper.js");
const {
  createDocumentDownloadToken,
  verifyDocumentDownloadToken,
} = require("../dist/src/modules/document/document-download-token.js");
const leadRoutes = require("../dist/src/modules/lead/lead.routes.js").default;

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

function stub(t, model, method, implementation) {
  const delegate = prisma[model];
  const original = delegate[method];
  delegate[method] = implementation;
  t.after(() => {
    delegate[method] = original;
  });
}

function captureNotificationCreates() {
  const calls = [];
  return {
    calls,
    client: {
      notification: {
        create: async (args) => {
          calls.push(args);
          return args;
        },
      },
    },
  };
}

function stubTransaction(t, { failOn } = {}) {
  const original = prisma.$transaction;
  const state = {
    attempts: 0,
    rollbacks: 0,
    committed: [],
  };

  prisma.$transaction = async (callback) => {
    state.attempts += 1;
    const staged = [];
    const write = (operation, result) => {
      staged.push(operation);
      if (operation === failOn) {
        throw new Error(`Injected ${operation} failure`);
      }
      return result;
    };

    const tx = {
      organization: {
        findUnique: async () => ({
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
        }),
      },
      lead: {
        count: async () => 0,
        create: async (args) => write(
          "lead.create",
          sampleLead({ ...args.data, id: `lead-${state.attempts}` })
        ),
        update: async (args) => write(
          "lead.update",
          sampleLead({ ...args.data, id: args.where.id })
        ),
      },
      leadActivity: {
        create: async () => write("leadActivity.create", {}),
      },
      leadNote: {
        create: async (args) => write("leadNote.create", {
          id: `note-${state.attempts}`,
          ...args.data,
        }),
      },
      followUp: {
        create: async (args) => write("followUp.create", {
          id: `followup-${state.attempts}`,
          ...args.data,
        }),
      },
      notification: {
        create: async () => write("notification.create", {}),
      },
    };

    try {
      const result = await callback(tx);
      state.committed.push(...staged);
      return result;
    } catch (error) {
      state.rollbacks += 1;
      throw error;
    }
  };

  t.after(() => {
    prisma.$transaction = original;
  });

  return state;
}

function sampleLead(overrides = {}) {
  return {
    id: "lead-a",
    organizationId: "org-a",
    assignedToId: "counselor-a",
    name: "Test Lead",
    phone: "+10000000000",
    email: null,
    source: "Website",
    notes: null,
    status: "NEW",
    stage: "NEW",
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    assignedTo: null,
    LeadNotes: [],
    followUps: [],
    activities: [],
    documents: [],
    ...overrides,
  };
}

function assertNotFound(error) {
  return error instanceof AppError && error.statusCode === 404;
}

function assertForbidden(error) {
  return error instanceof AppError && error.statusCode === 403;
}

function runMiddleware(middleware, req) {
  return new Promise((resolve, reject) => {
    middleware(req, {}, (error) => error ? reject(error) : resolve());
  });
}

function createMultipartRequest({ filename, content, mimeType = "text/csv" } = {}) {
  const boundary = "----NexoraCsvUploadTestBoundary";
  const parts = [];
  if (filename !== undefined) {
    parts.push(Buffer.from(
      `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="file"; filename="${filename}"\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n`
    ));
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

function assertBadRequest(error) {
  return error instanceof AppError && error.statusCode === 400;
}

function assertUnauthorized(error) {
  return error instanceof AppError && error.statusCode === 401;
}

function setTestJwtSecrets(t) {
  const previousAccessSecret = process.env.JWT_SECRET;
  const previousRefreshSecret = process.env.JWT_REFRESH_SECRET;
  const secrets = {
    access: randomBytes(32).toString("hex"),
    refresh: randomBytes(32).toString("hex"),
  };
  process.env.JWT_SECRET = secrets.access;
  process.env.JWT_REFRESH_SECRET = secrets.refresh;

  t.after(() => {
    if (previousAccessSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousAccessSecret;
    if (previousRefreshSecret === undefined) delete process.env.JWT_REFRESH_SECRET;
    else process.env.JWT_REFRESH_SECRET = previousRefreshSecret;
  });

  return secrets;
}

async function authenticateToken(token) {
  const req = { headers: { authorization: `Bearer ${token}` } };
  const result = {
    req,
    statusCode: undefined,
    body: undefined,
    nextCalled: false,
    nextError: undefined,
  };
  const res = {
    status(code) {
      result.statusCode = code;
      return this;
    },
    json(body) {
      result.body = body;
      return this;
    },
  };

  await authMiddleware(req, res, (error) => {
    if (error) result.nextError = error;
    else result.nextCalled = true;
  });

  return result;
}

test("lead-assignment notifications pass Prisma's entityType field", async () => {
  const capture = captureNotificationCreates();

  await notifyLeadAssigned({
    organizationId: "org-a",
    userId: "counselor-a",
    leadId: "lead-a",
    leadName: "Test Lead",
  }, capture.client);

  assert.equal(capture.calls.length, 1);
  assert.equal(capture.calls[0].data.entityType, NotificationEntity.LEAD);
  assert.equal(Object.hasOwn(capture.calls[0].data, "entity"), false);
});

test("lead-status notifications pass Prisma's entityType field", async () => {
  const capture = captureNotificationCreates();

  await notifyLeadStatusChanged({
    organizationId: "org-a",
    userId: "counselor-a",
    leadId: "lead-a",
    leadName: "Test Lead",
    status: "CONTACTED",
  }, capture.client);

  assert.equal(capture.calls.length, 1);
  assert.equal(capture.calls[0].data.entityType, NotificationEntity.LEAD);
  assert.equal(Object.hasOwn(capture.calls[0].data, "entity"), false);
});

test("JWT configuration requires both strong secrets without exposing them", (t) => {
  const previousAccessSecret = process.env.JWT_SECRET;
  const previousRefreshSecret = process.env.JWT_REFRESH_SECRET;
  t.after(() => {
    if (previousAccessSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousAccessSecret;
    if (previousRefreshSecret === undefined) delete process.env.JWT_REFRESH_SECRET;
    else process.env.JWT_REFRESH_SECRET = previousRefreshSecret;
  });

  process.env.JWT_REFRESH_SECRET = randomBytes(32).toString("hex");
  delete process.env.JWT_SECRET;
  assert.throws(validateJwtConfiguration, /JWT_SECRET.*32 bytes/);

  process.env.JWT_SECRET = "short";
  assert.throws(validateJwtConfiguration, /JWT_SECRET.*32 bytes/);

  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  delete process.env.JWT_REFRESH_SECRET;
  assert.throws(validateJwtConfiguration, /JWT_REFRESH_SECRET.*32 bytes/);

  process.env.JWT_REFRESH_SECRET = " ";
  assert.throws(validateJwtConfiguration, /JWT_REFRESH_SECRET.*32 bytes/);

  process.env.JWT_REFRESH_SECRET = randomBytes(32).toString("hex");
  assert.doesNotThrow(validateJwtConfiguration);
});

test("access and refresh JWTs validate required claims and reject malformed tokens", (t) => {
  const secrets = setTestJwtSecrets(t);
  const accessToken = generateAccessToken({
    userId: "user-a",
    organizationId: "org-a",
    role: Role.ADMIN,
  });
  const refreshToken = generateRefreshToken({ userId: "user-a" });

  assert.equal(verifyAccessToken(accessToken).userId, "user-a");
  assert.equal(verifyAccessToken(accessToken).organizationId, "org-a");
  assert.equal(verifyAccessToken(accessToken).role, Role.ADMIN);
  assert.equal(verifyRefreshToken(refreshToken).userId, "user-a");

  const badAccessTokens = [
    jwt.sign({ organizationId: "org-a", role: Role.ADMIN }, secrets.access, { expiresIn: "1h" }),
    jwt.sign({ userId: " ", organizationId: "org-a", role: Role.ADMIN }, secrets.access, { expiresIn: "1h" }),
    jwt.sign({ userId: "user-a", role: Role.ADMIN }, secrets.access, { expiresIn: "1h" }),
    jwt.sign({ userId: "user-a", organizationId: 42, role: Role.ADMIN }, secrets.access, { expiresIn: "1h" }),
    jwt.sign({ userId: "user-a", organizationId: "org-a", role: "NOT_A_ROLE" }, secrets.access, { expiresIn: "1h" }),
    jwt.sign({ userId: "user-a", organizationId: "org-a", role: Role.ADMIN }, secrets.access),
    jwt.sign({ userId: "user-a", organizationId: "org-a", role: Role.ADMIN }, secrets.access, { expiresIn: -1 }),
    jwt.sign({ userId: "user-a", organizationId: "org-a", role: Role.ADMIN }, randomBytes(32).toString("hex"), { expiresIn: "1h" }),
  ];
  for (const token of badAccessTokens) {
    assert.throws(() => verifyAccessToken(token), assertUnauthorized);
  }

  const badRefreshTokens = [
    jwt.sign({}, secrets.refresh, { expiresIn: "1h" }),
    jwt.sign({ userId: " " }, secrets.refresh, { expiresIn: "1h" }),
    jwt.sign({ userId: "user-a" }, secrets.refresh),
    jwt.sign({ userId: "user-a" }, randomBytes(32).toString("hex"), { expiresIn: "1h" }),
  ];
  for (const token of badRefreshTokens) {
    assert.throws(() => verifyRefreshToken(token), assertUnauthorized);
  }
});

test("invalid refresh tokens surface as controlled 401 errors", async (t) => {
  setTestJwtSecrets(t);
  await assert.rejects(
    new AuthService().refreshToken("invalid-token"),
    assertUnauthorized
  );
});

test("auth middleware rejects malformed claims before querying the database", async (t) => {
  const secrets = setTestJwtSecrets(t);
  let queryCount = 0;
  stub(t, "user", "findUnique", async () => {
    queryCount += 1;
    return null;
  });
  const token = jwt.sign({ userId: "admin-a", organizationId: "org-a" }, secrets.access, {
    expiresIn: "1h",
  });

  const result = await authenticateToken(token);
  assert.equal(result.statusCode, 401);
  assert.equal(result.nextCalled, false);
  assert.equal(queryCount, 0);
});

test("auth middleware accepts an active current user with one tenant lookup", async (t) => {
  setTestJwtSecrets(t);
  const token = generateAccessToken({
    userId: "admin-a",
    organizationId: "org-a",
    role: Role.ADMIN,
  });
  let queryCount = 0;
  let query;
  stub(t, "user", "findUnique", async (args) => {
    queryCount += 1;
    query = args;
    return {
      id: "admin-a",
      role: Role.ADMIN,
      organizationId: "org-a",
      isActive: true,
      organization: { isActive: true },
    };
  });

  const result = await authenticateToken(token);
  assert.equal(result.nextCalled, true);
  assert.equal(result.req.user.userId, "admin-a");
  assert.equal(result.req.user.organizationId, "org-a");
  assert.equal(result.req.user.role, Role.ADMIN);
  assert.equal(queryCount, 1);
  assert.deepEqual(query.where, { id: "admin-a" });
  assert.equal(query.select.organization.select.isActive, true);
});

test("auth middleware preserves Super Admin access with a nullable organization", async (t) => {
  setTestJwtSecrets(t);
  const token = generateAccessToken({
    userId: "platform-admin",
    organizationId: null,
    role: Role.SUPER_ADMIN,
  });
  stub(t, "user", "findUnique", async () => ({
    id: "platform-admin",
    role: Role.SUPER_ADMIN,
    organizationId: null,
    isActive: true,
    organization: null,
  }));

  const result = await authenticateToken(token);
  assert.equal(result.nextCalled, true);
  assert.equal(result.req.user.organizationId, null);
  assert.equal(result.req.user.role, Role.SUPER_ADMIN);
});

test("auth middleware rejects disabled users and suspended tenant organizations", async (t) => {
  setTestJwtSecrets(t);
  const token = generateAccessToken({
    userId: "admin-a",
    organizationId: "org-a",
    role: Role.ADMIN,
  });
  let currentUser = {
    id: "admin-a",
    role: Role.ADMIN,
    organizationId: "org-a",
    isActive: false,
    organization: { isActive: true },
  };
  stub(t, "user", "findUnique", async () => currentUser);

  let result = await authenticateToken(token);
  assert.equal(result.statusCode, 401);
  assert.equal(result.nextCalled, false);

  currentUser = {
    ...currentUser,
    isActive: true,
    organization: { isActive: false },
  };
  result = await authenticateToken(token);
  assert.equal(result.statusCode, 401);
  assert.equal(result.nextCalled, false);
});

test("auth middleware rejects stale role and organization claims", async (t) => {
  setTestJwtSecrets(t);
  const token = generateAccessToken({
    userId: "counselor-a",
    organizationId: "org-a",
    role: Role.COUNSELOR,
  });
  let currentUser = {
    id: "counselor-a",
    role: Role.VIEWER,
    organizationId: "org-a",
    isActive: true,
    organization: { isActive: true },
  };
  stub(t, "user", "findUnique", async () => currentUser);

  let result = await authenticateToken(token);
  assert.equal(result.statusCode, 401);

  currentUser = {
    ...currentUser,
    role: Role.COUNSELOR,
    organizationId: "org-b",
  };
  result = await authenticateToken(token);
  assert.equal(result.statusCode, 401);
});

test("auth middleware fails closed without exposing database errors", async (t) => {
  setTestJwtSecrets(t);
  const token = generateAccessToken({
    userId: "admin-a",
    organizationId: "org-a",
    role: Role.ADMIN,
  });
  stub(t, "user", "findUnique", async () => {
    throw new Error("private database failure detail");
  });

  const result = await authenticateToken(token);
  assert.equal(result.nextCalled, false);
  assert.equal(result.nextError.statusCode, 503);
  assert.equal(result.nextError.message, "Authentication service unavailable");
});

test("CSV import accepts a valid CSV buffer and does not rely on MIME type", async () => {
  const req = createMultipartRequest({
    filename: "leads.csv",
    mimeType: "application/octet-stream",
    content: "name,phone\nAsha,9876543210\n",
  });

  await runMiddleware(csvUpload, req);
  await runMiddleware(validateCsvUploadContent, req);
  assert.ok(Buffer.isBuffer(req.file.buffer));
  assert.deepEqual(await parseLeadCsv(req.file.buffer), [
    { name: "Asha", phone: "9876543210" },
  ]);
});

test("memory-backed CSV middleware is attached only to the lead import route", () => {
  const imports = leadRoutes.stack.filter(
    (layer) => layer.route?.path === "/import" && layer.route.methods.post
  );
  assert.equal(imports.length, 1);

  const handlers = imports[0].route.stack.map((layer) => layer.handle);
  assert.ok(handlers.includes(csvUpload));
  assert.ok(handlers.includes(validateCsvUploadContent));

  const csvMiddlewareRoutes = leadRoutes.stack.filter((layer) =>
    layer.route?.stack.some((handler) => handler.handle === csvUpload)
  );
  assert.equal(csvMiddlewareRoutes.length, 1);
  assert.equal(csvMiddlewareRoutes[0].route.path, "/import");
});

test("CSV import returns 400 when the file is missing", async () => {
  const req = createMultipartRequest({});
  await runMiddleware(csvUpload, req);
  await assert.rejects(
    runMiddleware(validateCsvUploadContent, req),
    assertBadRequest
  );
});

test("CSV import returns 400 when the file exceeds its memory limit", async () => {
  const req = createMultipartRequest({
    filename: "large.csv",
    content: Buffer.alloc(MAX_CSV_UPLOAD_BYTES + 1, 0x61),
  });
  await assert.rejects(runMiddleware(csvUpload, req), assertBadRequest);
});

test("CSV import rejects a non-CSV extension even when MIME says CSV", async () => {
  const req = createMultipartRequest({
    filename: "leads.txt",
    mimeType: "text/csv",
    content: "name,phone\nAsha,9876543210\n",
  });
  await assert.rejects(runMiddleware(csvUpload, req), assertBadRequest);
});

test("CSV import rejects binary content disguised as a CSV", async () => {
  const req = createMultipartRequest({
    filename: "leads.csv",
    mimeType: "text/csv",
    content: Buffer.from([0xff, 0xfe, 0x00, 0x01]),
  });
  await runMiddleware(csvUpload, req);
  await assert.rejects(
    runMiddleware(validateCsvUploadContent, req),
    assertBadRequest
  );
});

test("malformed CSV rows return a controlled 400", async () => {
  await assert.rejects(
    parseLeadCsv(Buffer.from("name,phone\nAsha,9876543210,extra\n")),
    assertBadRequest
  );
});

test("tenant lead and follow-up predicates deny Super Admin and unsupported roles", () => {
  const superAdminContext = {
    organizationId: "org-a",
    userId: "super-admin",
    role: Role.SUPER_ADMIN,
  };
  assert.throws(
    () => buildLeadAccessWhere(superAdminContext, "lead-a"),
    assertForbidden
  );
  assert.throws(
    () => buildFollowUpAccessWhere(superAdminContext),
    assertForbidden
  );

  const unsupportedContext = {
    organizationId: "org-a",
    userId: "unsupported-user",
    role: "UNSUPPORTED_ROLE",
  };
  assert.throws(
    () => buildLeadAccessWhere(unsupportedContext),
    assertForbidden
  );
  assert.throws(
    () => buildFollowUpAccessWhere(unsupportedContext),
    assertForbidden
  );
});

test("Admin, Viewer, and Counselor retain their explicit tenant predicate behavior", () => {
  const adminWhere = buildLeadAccessWhere({ ...adminA, userId: "admin-a" }, "lead-a");
  const viewerWhere = buildLeadAccessWhere({
    organizationId: "org-a",
    userId: "viewer-a",
    role: Role.VIEWER,
  }, "lead-a");
  const counselorWhere = buildLeadAccessWhere(counselorA, "lead-a");

  assert.deepEqual(adminWhere, { organizationId: "org-a", id: "lead-a" });
  assert.deepEqual(viewerWhere, { organizationId: "org-a", id: "lead-a" });
  assert.deepEqual(counselorWhere, {
    organizationId: "org-a",
    id: "lead-a",
    assignedToId: "counselor-a",
  });

  assert.deepEqual(buildFollowUpAccessWhere(adminA, { status: "PENDING" }), {
    status: "PENDING",
    organizationId: "org-a",
    lead: { is: { organizationId: "org-a" } },
  });
  assert.deepEqual(buildFollowUpAccessWhere({
    organizationId: "org-a",
    userId: "viewer-a",
    role: Role.VIEWER,
  }), {
    organizationId: "org-a",
    lead: { is: { organizationId: "org-a" } },
  });
  assert.deepEqual(buildFollowUpAccessWhere(counselorA), {
    organizationId: "org-a",
    lead: {
      is: {
        organizationId: "org-a",
        assignedToId: "counselor-a",
      },
    },
  });
});

test("findLeadOrThrow performs an explicit organization-scoped lookup", async (t) => {
  let query;
  stub(t, "lead", "findFirst", async (args) => {
    query = args.where;
    return sampleLead({ id: "lead-a" });
  });

  const lead = await findLeadOrThrow("org-a", "lead-a");
  assert.equal(lead.id, "lead-a");
  assert.deepEqual(query, { organizationId: "org-a", id: "lead-a" });
});

test("Organization A cannot read Organization B's lead", async (t) => {
  let query;
  stub(t, "lead", "findFirst", async (args) => {
    query = args.where;
    return null;
  });

  await assert.rejects(
    new LeadService().getLeadById("org-a", "admin-a", Role.ADMIN, "lead-b"),
    assertNotFound
  );
  assert.equal(query.organizationId, "org-a");
  assert.equal(query.id, "lead-b");
});

test("Organization A cannot read or mutate Organization B's follow-up", async (t) => {
  let query;
  let updates = 0;
  stub(t, "followUp", "findFirst", async (args) => {
    query = args.where;
    return null;
  });
  stub(t, "followUp", "update", async () => {
    updates += 1;
  });

  await assert.rejects(
    new FollowUpService().updateFollowUpStatus(
      adminA,
      "follow-up-b",
      FollowUpStatus.COMPLETED
    ),
    assertNotFound
  );
  assert.equal(query.organizationId, "org-a");
  assert.equal(query.id, "follow-up-b");
  assert.equal(query.lead.is.organizationId, "org-a");
  assert.equal(updates, 0);
});

test("Organization A cannot read or delete Organization B's documents", async (t) => {
  let deleteQuery;
  let deletes = 0;
  stub(t, "lead", "findFirst", async () => null);
  stub(t, "leadDocument", "findFirst", async (args) => {
    deleteQuery = args.where;
    return null;
  });
  stub(t, "leadDocument", "delete", async () => {
    deletes += 1;
  });

  const service = new DocumentService();
  await assert.rejects(
    service.getLeadDocuments(adminA, "lead-b"),
    assertNotFound
  );
  await assert.rejects(
    service.deleteDocument(adminA, "document-b"),
    assertNotFound
  );
  assert.equal(deleteQuery.organizationId, "org-a");
  assert.equal(deleteQuery.lead.is.organizationId, "org-a");
  assert.equal(deletes, 0);
});

test("Organization A cannot read or send against Organization B's communications", async (t) => {
  let leadQuery;
  let logReads = 0;
  let providerReads = 0;
  stub(t, "lead", "findFirst", async (args) => {
    leadQuery = args.where;
    return null;
  });
  stub(t, "communicationLog", "findMany", async () => {
    logReads += 1;
    return [];
  });
  stub(t, "organization", "findFirst", async () => ({ id: "org-a" }));
  stub(t, "user", "findFirst", async () => ({
    id: "admin-a",
    name: "Admin A",
    role: Role.ADMIN,
  }));
  stub(t, "communicationProvider", "findFirst", async () => {
    providerReads += 1;
    return null;
  });

  const service = new CommunicationService();
  await assert.rejects(
    service.getLeadCommunicationLogs(adminA, "lead-b"),
    assertNotFound
  );
  await assert.rejects(
    service.sendWhatsAppMessage({
      organizationId: "org-a",
      userId: "admin-a",
      leadId: "lead-b",
      content: "Hello",
    }),
    assertNotFound
  );
  assert.equal(leadQuery.organizationId, "org-a");
  assert.equal(leadQuery.id, "lead-b");
  assert.equal(logReads, 0);
  assert.equal(providerReads, 0);
});

test("a counselor cannot read or update a lead assigned to another counselor", async (t) => {
  let query;
  let updates = 0;
  stub(t, "lead", "findFirst", async (args) => {
    query = args.where;
    return null;
  });
  stub(t, "lead", "update", async () => {
    updates += 1;
  });

  const service = new LeadService();
  await assert.rejects(
    service.getLeadById("org-a", "counselor-a", Role.COUNSELOR, "lead-other"),
    assertNotFound
  );
  await assert.rejects(
    service.updateLead("org-a", "counselor-a", Role.COUNSELOR, "lead-other", {
      name: "Changed",
    }),
    assertNotFound
  );
  assert.equal(query.organizationId, "org-a");
  assert.equal(query.assignedToId, "counselor-a");
  assert.equal(updates, 0);
});

test("a counselor-created lead is assigned to the creator and cannot target another counselor", async (t) => {
  const transaction = stubTransaction(t);
  stub(t, "user", "findFirst", async () => ({
    id: "counselor-a",
    name: "Counselor A",
    email: "counselor-a@example.invalid",
  }));

  const service = new LeadService();
  service.automationExecutor.execute = async () => ({ executed: false });
  const createdLead = await service.createLead("org-a", "counselor-a", Role.COUNSELOR, {
    name: "New Lead",
    phone: "+10000000000",
  });
  assert.equal(createdLead.organizationId, "org-a");
  assert.equal(createdLead.assignedToId, "counselor-a");
  assert.deepEqual(transaction.committed, [
    "lead.create",
    "leadActivity.create",
    "notification.create",
  ]);

  await assert.rejects(
    service.createLead("org-a", "counselor-a", Role.COUNSELOR, {
      name: "Other Lead",
      phone: "+10000000000",
      assignedToId: "counselor-b",
    }),
    (error) => error instanceof AppError && error.statusCode === 403
  );
});

test("lead creation commits its activity and notification in one transaction", async (t) => {
  const transaction = stubTransaction(t);
  stub(t, "user", "findFirst", async () => ({
    id: "counselor-a",
    name: "Counselor A",
    email: "counselor-a@example.invalid",
  }));

  const service = new LeadService();
  let automationSawCommittedLead = false;
  service.automationExecutor.execute = async () => {
    automationSawCommittedLead = transaction.committed.includes("lead.create");
    return { executed: false };
  };

  const createdLead = await service.createLead(
    "org-a",
    "counselor-a",
    Role.COUNSELOR,
    { name: "New Lead", phone: "+10000000000" }
  );

  assert.equal(createdLead.id, "lead-1");
  assert.equal(transaction.attempts, 1);
  assert.deepEqual(transaction.committed, [
    "lead.create",
    "leadActivity.create",
    "notification.create",
  ]);
  assert.equal(automationSawCommittedLead, true);
});

test("lead creation rolls back when its activity write fails", async (t) => {
  const transaction = stubTransaction(t, { failOn: "leadActivity.create" });
  stub(t, "user", "findFirst", async () => ({
    id: "counselor-a",
    name: "Counselor A",
    email: "counselor-a@example.invalid",
  }));

  const service = new LeadService();
  let automationCalls = 0;
  service.automationExecutor.execute = async () => {
    automationCalls += 1;
    return { executed: false };
  };

  await assert.rejects(
    service.createLead("org-a", "counselor-a", Role.COUNSELOR, {
      name: "New Lead",
      phone: "+10000000000",
    }),
    /Injected leadActivity\.create failure/
  );
  assert.equal(transaction.rollbacks, 1);
  assert.deepEqual(transaction.committed, []);
  assert.equal(automationCalls, 0);
});

test("lead creation rolls back when its notification write fails", async (t) => {
  const transaction = stubTransaction(t, { failOn: "notification.create" });
  stub(t, "user", "findFirst", async () => ({
    id: "counselor-a",
    name: "Counselor A",
    email: "counselor-a@example.invalid",
  }));

  const service = new LeadService();
  service.automationExecutor.execute = async () => ({ executed: false });

  await assert.rejects(
    service.createLead("org-a", "counselor-a", Role.COUNSELOR, {
      name: "New Lead",
      phone: "+10000000000",
    }),
    /Injected notification\.create failure/
  );
  assert.equal(transaction.rollbacks, 1);
  assert.deepEqual(transaction.committed, []);
});

test("lead updates, assignment, status, stage, and notes commit their related writes", async (t) => {
  const transaction = stubTransaction(t);
  stub(t, "lead", "findFirst", async () => sampleLead({ status: "NEW", stage: "NEW" }));
  stub(t, "user", "findFirst", async () => ({
    id: "counselor-b",
    name: "Counselor B",
    email: "counselor-b@example.invalid",
  }));

  const service = new LeadService();
  service.automationExecutor.execute = async () => ({ executed: false });
  await service.updateLead("org-a", "admin-a", Role.ADMIN, "lead-a", {
    name: "Updated Lead",
  });
  await service.assignLead("org-a", "admin-a", "lead-a", {
    assignedToId: "counselor-b",
  });
  await service.updateLeadStatus("org-a", "admin-a", Role.ADMIN, "lead-a", {
    status: "CONTACTED",
  });
  await service.updateLeadStage("org-a", "admin-a", Role.ADMIN, "lead-a", {
    stage: "CONTACTED",
  });
  await service.createLeadNote("org-a", "admin-a", Role.ADMIN, "lead-a", "Call notes");

  assert.equal(transaction.attempts, 5);
  assert.equal(transaction.rollbacks, 0);
  assert.equal(transaction.committed.filter((write) => write === "lead.update").length, 4);
  assert.equal(transaction.committed.filter((write) => write === "leadActivity.create").length, 5);
  assert.equal(transaction.committed.filter((write) => write === "notification.create").length, 2);
  assert.equal(transaction.committed.filter((write) => write === "leadNote.create").length, 1);
});

test("lead status update rolls back when its activity write fails", async (t) => {
  const transaction = stubTransaction(t, { failOn: "leadActivity.create" });
  stub(t, "lead", "findFirst", async () => sampleLead({ status: "NEW" }));

  await assert.rejects(
    new LeadService().updateLeadStatus("org-a", "admin-a", Role.ADMIN, "lead-a", {
      status: "CONTACTED",
    }),
    /Injected leadActivity\.create failure/
  );
  assert.equal(transaction.rollbacks, 1);
  assert.deepEqual(transaction.committed, []);
});

test("follow-up creation commits with its notification", async (t) => {
  const transaction = stubTransaction(t);
  stub(t, "lead", "findFirst", async () => sampleLead());

  const followUpService = new FollowUpService();
  followUpService.automationExecutor.execute = async () => ({ executed: false });
  const followUp = await followUpService.createFollowUp(
    counselorA,
    "lead-a",
    { title: "Call applicant", notes: "Discuss program", dueDate: "2030-01-01T12:00:00.000Z" }
  );

  assert.equal(followUp.id, "followup-1");
  assert.deepEqual(transaction.committed, ["followUp.create", "notification.create"]);
});

test("follow-up creation rolls back when its notification write fails", async (t) => {
  const transaction = stubTransaction(t, { failOn: "notification.create" });
  stub(t, "lead", "findFirst", async () => sampleLead());

  const followUpService = new FollowUpService();
  followUpService.automationExecutor.execute = async () => ({ executed: false });
  await assert.rejects(
    followUpService.createFollowUp(counselorA, "lead-a", {
      title: "Call applicant",
      notes: "Discuss program",
      dueDate: "2030-01-01T12:00:00.000Z",
    }),
    /Injected notification\.create failure/
  );
  assert.equal(transaction.rollbacks, 1);
  assert.deepEqual(transaction.committed, []);
});

test("provider automation failure after commit does not roll back lead creation", async (t) => {
  const transaction = stubTransaction(t);
  stub(t, "user", "findFirst", async () => ({
    id: "counselor-a",
    name: "Counselor A",
    email: "counselor-a@example.invalid",
  }));
  const originalConsoleError = console.error;
  console.error = () => {};
  t.after(() => {
    console.error = originalConsoleError;
  });

  const service = new LeadService();
  service.automationExecutor.execute = async () => {
    throw new Error("Injected provider failure");
  };

  const lead = await service.createLead("org-a", "counselor-a", Role.COUNSELOR, {
    name: "New Lead",
    phone: "+10000000000",
  });

  assert.equal(lead.id, "lead-1");
  assert.equal(transaction.rollbacks, 0);
  assert.deepEqual(transaction.committed, [
    "lead.create",
    "leadActivity.create",
    "notification.create",
  ]);
});

test("the existing lead delete route rejects counselor requests before service access", () => {
  const deleteRoute = leadRoutes.stack.find(
    (layer) => layer.route?.path === "/:id" && layer.route.methods.delete
  );
  assert.ok(deleteRoute, "expected the existing DELETE /:id route");

  const roleGuard = deleteRoute.route.stack[1].handle;
  let statusCode;
  let responseBody;
  let nextCalled = false;
  const response = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    },
  };

  roleGuard(
    { user: counselorA },
    response,
    () => {
      nextCalled = true;
    }
  );

  assert.equal(statusCode, 403);
  assert.deepEqual(responseBody, { success: false, message: "Forbidden" });
  assert.equal(nextCalled, false);
});

test("an assigned counselor can read the lead and its related records", async (t) => {
  const lead = sampleLead();
  const observed = {};
  stub(t, "lead", "findFirst", async (args) => {
    observed.lead = args.where;
    return lead;
  });
  stub(t, "followUp", "findMany", async (args) => {
    observed.followUp = args.where;
    return [];
  });
  stub(t, "leadDocument", "findMany", async (args) => {
    observed.document = args.where;
    return [];
  });
  stub(t, "communicationLog", "findMany", async (args) => {
    observed.communication = args.where;
    return [];
  });

  const result = await new LeadService().getLeadById(
    "org-a", "counselor-a", Role.COUNSELOR, "lead-a"
  );
  assert.equal(result.id, "lead-a");
  await new FollowUpService().getLeadFollowUps(counselorA, "lead-a");
  await new DocumentService().getLeadDocuments(counselorA, "lead-a");
  await new CommunicationService().getLeadCommunicationLogs(counselorA, "lead-a");

  assert.equal(observed.lead.organizationId, "org-a");
  assert.equal(observed.lead.assignedToId, "counselor-a");
  assert.equal(observed.followUp.organizationId, "org-a");
  assert.equal(observed.followUp.lead.is.assignedToId, "counselor-a");
  assert.equal(observed.document.lead.is.assignedToId, "counselor-a");
  assert.equal(observed.communication.organizationId, "org-a");
});

test("an organization administrator retains organization-wide access", async (t) => {
  let leadQuery;
  let followUpQuery;
  let documentQuery;
  let communicationQuery;
  stub(t, "lead", "findFirst", async (args) => {
    leadQuery = args.where;
    return sampleLead({ assignedToId: "counselor-b" });
  });
  stub(t, "followUp", "findMany", async (args) => {
    followUpQuery = args.where;
    return [];
  });
  stub(t, "leadDocument", "findMany", async (args) => {
    documentQuery = args.where;
    return [];
  });
  stub(t, "communicationLog", "findMany", async (args) => {
    communicationQuery = args.where;
    return [];
  });

  await new LeadService().getLeadById("org-a", "admin-a", Role.ADMIN, "lead-a");
  await new FollowUpService().getAllFollowUps(adminA);
  await new DocumentService().getLeadDocuments(adminA, "lead-a");
  await new CommunicationService().getLeadCommunicationLogs(adminA, "lead-a");

  assert.equal(leadQuery.organizationId, "org-a");
  assert.equal(Object.hasOwn(leadQuery, "assignedToId"), false);
  assert.equal(followUpQuery.organizationId, "org-a");
  assert.equal(Object.hasOwn(followUpQuery.lead.is, "assignedToId"), false);
  assert.equal(documentQuery.organizationId, "org-a");
  assert.equal(communicationQuery.organizationId, "org-a");
});

test("counselor dashboard aggregates use assigned leads and follow-ups only", async (t) => {
  const leadFilters = [];
  let followUpFilter;
  let counselorFilter;
  stub(t, "lead", "count", async (args) => {
    leadFilters.push(args.where);
    return 0;
  });
  stub(t, "lead", "groupBy", async (args) => {
    leadFilters.push(args.where);
    return [];
  });
  stub(t, "lead", "findMany", async (args) => {
    leadFilters.push(args.where);
    return [];
  });
  stub(t, "followUp", "count", async (args) => {
    followUpFilter = args.where;
    return 0;
  });
  stub(t, "user", "findMany", async (args) => {
    counselorFilter = args.where;
    return [{ id: "counselor-a", name: "Counselor A", role: Role.COUNSELOR }];
  });

  const dashboard = new DashboardService();
  await dashboard.getStats(counselorA);
  await dashboard.getSources(counselorA);
  await dashboard.getPipeline(counselorA);
  await dashboard.getCounselorStats(counselorA);
  await dashboard.getMonthlyTrends(counselorA);

  assert.ok(leadFilters.length > 0);
  for (const where of leadFilters) {
    assert.equal(where.organizationId, "org-a");
    assert.equal(where.assignedToId, "counselor-a");
  }
  assert.equal(followUpFilter.organizationId, "org-a");
  assert.equal(followUpFilter.lead.is.assignedToId, "counselor-a");
  assert.equal(counselorFilter.id, "counselor-a");
});

test("protected document download tokens bind the document and expire", async (t) => {
  const oldSecret = process.env.JWT_SECRET;
  const runtimeSecret = randomBytes(32).toString("hex");
  process.env.JWT_SECRET = runtimeSecret;
  t.after(() => {
    if (oldSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = oldSecret;
  });

  const now = Date.now();
  const token = createDocumentDownloadToken(counselorA, "document-a", now);
  const claims = verifyDocumentDownloadToken(token, "document-a", now);
  assert.equal(claims.organizationId, "org-a");
  assert.equal(claims.userId, "counselor-a");
  assert.throws(
    () => verifyDocumentDownloadToken(token, "document-b", now),
    assertNotFound
  );
  assert.throws(
    () => verifyDocumentDownloadToken(token, "document-a", now + 6 * 60 * 1000),
    assertNotFound
  );
});

test("document download rechecks active tenant user and counselor ownership", async (t) => {
  let documentQuery;
  stub(t, "organization", "findFirst", async (args) => {
    assert.equal(args.where.id, "org-a");
    assert.equal(args.where.isActive, true);
    return { id: "org-a" };
  });
  stub(t, "user", "findFirst", async (args) => {
    assert.equal(args.where.organizationId, "org-a");
    assert.equal(args.where.isActive, true);
    assert.equal(args.where.role, Role.COUNSELOR);
    return ["counselor-a", "counselor-b"].includes(args.where.id)
      ? { id: args.where.id }
      : null;
  });
  stub(t, "leadDocument", "findFirst", async (args) => {
    documentQuery = args.where;
    if (args.where.lead.is.assignedToId !== "counselor-a") return null;
    return {
      fileName: "application.pdf",
      fileUrl: "/uploads/documents/1780000000-123456789.pdf",
    };
  });

  const document = await new DocumentService().getDocumentFileForDownload(
    counselorA,
    "document-a"
  );
  assert.equal(document.fileName, "application.pdf");
  assert.equal(documentQuery.organizationId, "org-a");
  assert.equal(documentQuery.lead.is.assignedToId, "counselor-a");
  assert.equal(document.filePath.endsWith("1780000000-123456789.pdf"), true);

  await assert.rejects(
    new DocumentService().getDocumentFileForDownload(
      { ...counselorA, userId: "counselor-b" },
      "document-a"
    ),
    assertNotFound
  );
  assert.equal(documentQuery.lead.is.assignedToId, "counselor-b");
});
