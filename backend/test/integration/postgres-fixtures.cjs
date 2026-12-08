"use strict";

const { randomUUID } = require("node:crypto");

const TRACKED_MODELS = new Set([
  "lead",
  "leadActivity",
  "leadNote",
  "followUp",
  "notification",
]);

const CLEANUP_ORDER = [
  "notification",
  "leadActivity",
  "leadNote",
  "followUp",
  "leadDocument",
  "lead",
  "user",
  "organization",
];

function createPostgresFixture(prisma, testContext) {
  const createdIds = new Map();
  let failureToInject;
  const originalTransaction = prisma.$transaction;

  function track(model, record) {
    if (!record || typeof record.id !== "string") return;
    if (!createdIds.has(model)) createdIds.set(model, new Set());
    createdIds.get(model).add(record.id);
  }

  function wrapTransactionClient(tx) {
    return new Proxy(tx, {
      get(target, property) {
        const delegate = Reflect.get(target, property, target);
        const model = String(property);
        if (!TRACKED_MODELS.has(model) || !delegate) {
          return typeof delegate === "function" ? delegate.bind(target) : delegate;
        }

        return new Proxy(delegate, {
          get(delegateTarget, method) {
            const operation = Reflect.get(delegateTarget, method, delegateTarget);
            if (typeof operation !== "function") return operation;
            if (method !== "create") return operation.bind(delegateTarget);

            return async (...args) => {
              if (
                failureToInject?.model === model &&
                failureToInject.method === method &&
                failureToInject.stage === "before"
              ) {
                failureToInject = undefined;
                throw new Error("Injected PostgreSQL transaction write failure.");
              }
              const record = await operation.apply(delegateTarget, args);
              track(model, record);
              if (failureToInject?.model === model && failureToInject.method === method) {
                failureToInject = undefined;
                throw new Error("Injected PostgreSQL transaction write failure.");
              }
              return record;
            };
          },
        });
      },
    });
  }

  async function cleanup() {
    for (const model of CLEANUP_ORDER) {
      const ids = [...(createdIds.get(model) ?? [])];
      if (ids.length === 0) continue;
      await prisma[model].deleteMany({ where: { id: { in: ids } } });
    }
  }

  const fixture = {
    ids(model) {
      return [...(createdIds.get(model) ?? [])];
    },

    failNextCreate(model, { method = "create", stage = "after" } = {}) {
      failureToInject = { model, method, stage };
    },

    async createOrganization(label = "org") {
      const id = randomUUID();
      const organization = await prisma.organization.create({
        data: {
          id,
          name: `NEXORA PostgreSQL test ${label}`,
          slug: `nexora-it-${randomUUID()}`,
        },
      });
      track("organization", organization);
      return organization;
    },

    async createUser(organizationId, role, label = "user") {
      const id = randomUUID();
      const user = await prisma.user.create({
        data: {
          id,
          organizationId,
          name: `NEXORA PostgreSQL ${label}`,
          email: `nexora-${randomUUID()}@example.invalid`,
          password: "integration-test-only-not-a-real-hash",
          role,
          isActive: true,
        },
      });
      track("user", user);
      return user;
    },

    async createLead(data) {
      const lead = await prisma.lead.create({ data });
      track("lead", lead);
      return lead;
    },

    async count(model, args) {
      return prisma[model].count(args);
    },

    async cleanup() {
      await cleanup();
    },
  };

  // Intercept callback transactions to track only rows created by this test.
  prisma.$transaction = function trackedTransaction(callback, ...options) {
    if (typeof callback !== "function") {
      return Reflect.apply(originalTransaction, this, [callback, ...options]);
    }
    return Reflect.apply(originalTransaction, this, [
      (tx) => callback(wrapTransactionClient(tx)),
      ...options,
    ]);
  };

  testContext.after(async () => {
    prisma.$transaction = originalTransaction;
    await cleanup();
  });

  return fixture;
}

module.exports = { createPostgresFixture };
