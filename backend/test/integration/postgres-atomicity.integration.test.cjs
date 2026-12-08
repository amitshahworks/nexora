"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  assertIntegrationTestInvocation,
} = require("./postgres-runner.cjs");

test("NEXORA PostgreSQL transaction and tenant integration checks", async (t) => {
  // Verify the runner's private in-process authorization before importing Prisma or application services.
  const runnerConfiguration = await assertIntegrationTestInvocation(process.env);
  process.env.DATABASE_URL = runnerConfiguration.testDatabaseUrl;

  const { ActivityType, LeadStage, LeadStatus, Role } = require("@prisma/client");
  const { prisma } = require("../../dist/src/config/prisma.js");
  const { AppError } = require("../../dist/src/utils/app-error.js");
  const { authorize } = require("../../dist/src/middlewares/authorize.middleware.js");
  const { LeadService } = require("../../dist/src/modules/lead/lead.service.js");
  const { buildLeadAccessWhere } = require("../../dist/src/modules/lead/lead.helper.js");
  const { FollowUpService } = require("../../dist/src/modules/followup/followup.service.js");
  const { createPostgresFixture } = require("./postgres-fixtures.cjs");

  async function createWorkflowLead(testContext, { assigned = false } = {}) {
    const fixture = createPostgresFixture(prisma, testContext);
    const organization = await fixture.createOrganization("workflow");
    const admin = await fixture.createUser(organization.id, Role.ADMIN, "workflow-admin");
    const counselor = await fixture.createUser(organization.id, Role.COUNSELOR, "workflow-counselor");
    const lead = await fixture.createLead({
      organizationId: organization.id,
      ...(assigned ? { assignedToId: counselor.id } : {}),
      name: "Integration CRM workflow lead",
      phone: "+15550000007",
    });
    return { fixture, organization, admin, counselor, lead };
  }

  t.after(async () => {
    await prisma.$disconnect();
  });

  await t.test("lead creation commits the lead, activity, and assignment notification", async (t) => {
    const fixture = createPostgresFixture(prisma, t);
    const organization = await fixture.createOrganization();
    const admin = await fixture.createUser(organization.id, Role.ADMIN, "admin");
    const counselor = await fixture.createUser(organization.id, Role.COUNSELOR, "counselor");
    const service = new LeadService();
    service.automationExecutor.execute = async () => ({ executed: false });

    const lead = await service.createLead(organization.id, admin.id, Role.ADMIN, {
      name: "Integration lead success",
      phone: "+15550000001",
      email: `lead-${organization.id}@example.invalid`,
      assignedToId: counselor.id,
    });

    assert.equal(await prisma.lead.count({ where: { id: lead.id, organizationId: organization.id } }), 1);
    assert.equal(await prisma.leadActivity.count({
      where: { organizationId: organization.id, leadId: lead.id, type: ActivityType.CREATED },
    }), 1);
    assert.equal(await prisma.notification.count({
      where: { organizationId: organization.id, userId: counselor.id, entityId: lead.id },
    }), 1);
  });

  await t.test("lead creation rolls back when activity creation fails", async (t) => {
    const fixture = createPostgresFixture(prisma, t);
    const organization = await fixture.createOrganization();
    const admin = await fixture.createUser(organization.id, Role.ADMIN, "admin");
    const service = new LeadService();
    service.automationExecutor.execute = async () => ({ executed: false });
    fixture.failNextCreate("leadActivity", { stage: "after" });

    await assert.rejects(
      service.createLead(organization.id, admin.id, Role.ADMIN, {
        name: "Integration lead activity rollback",
        phone: "+15550000002",
        email: `activity-rollback-${organization.id}@example.invalid`,
      }),
      /Injected PostgreSQL transaction write failure/
    );

    const [leadId] = fixture.ids("lead");
    assert.ok(leadId);
    assert.equal(await prisma.lead.count({ where: { id: leadId } }), 0);
    assert.equal(await prisma.leadActivity.count({ where: { leadId } }), 0);
  });

  await t.test("lead creation rolls back when its notification write fails", async (t) => {
    const fixture = createPostgresFixture(prisma, t);
    const organization = await fixture.createOrganization();
    const admin = await fixture.createUser(organization.id, Role.ADMIN, "admin");
    const counselor = await fixture.createUser(organization.id, Role.COUNSELOR, "counselor");
    const service = new LeadService();
    service.automationExecutor.execute = async () => ({ executed: false });
    fixture.failNextCreate("notification", { stage: "before" });

    await assert.rejects(
      service.createLead(organization.id, admin.id, Role.ADMIN, {
        name: "Integration lead notification rollback",
        phone: "+15550000003",
        email: `notification-rollback-${organization.id}@example.invalid`,
        assignedToId: counselor.id,
      }),
      /Injected PostgreSQL transaction write failure/
    );

    const [leadId] = fixture.ids("lead");
    assert.ok(leadId);
    assert.equal(await prisma.lead.count({ where: { id: leadId } }), 0);
    assert.equal(await prisma.leadActivity.count({ where: { leadId } }), 0);
    assert.equal(await prisma.notification.count({ where: { entityId: leadId } }), 0);
  });

  await t.test("follow-up creation commits the follow-up and notification once", async (t) => {
    const fixture = createPostgresFixture(prisma, t);
    const organization = await fixture.createOrganization();
    const admin = await fixture.createUser(organization.id, Role.ADMIN, "admin");
    const lead = await fixture.createLead({
      organizationId: organization.id,
      name: "Integration follow-up lead",
      phone: "+15550000004",
    });

    const followUp = await new FollowUpService().createFollowUp(
      { organizationId: organization.id, userId: admin.id, role: Role.ADMIN },
      lead.id,
      { title: "Integration follow-up", dueDate: "2030-01-02T10:00:00.000Z" }
    );

    assert.equal(await prisma.followUp.count({ where: { id: followUp.id, organizationId: organization.id } }), 1);
    assert.equal(await prisma.notification.count({
      where: { organizationId: organization.id, userId: admin.id, type: "FOLLOWUP_DUE" },
    }), 1);
  });

  await t.test("follow-up and notification roll back when notification persistence fails", async (t) => {
    const fixture = createPostgresFixture(prisma, t);
    const organization = await fixture.createOrganization();
    const admin = await fixture.createUser(organization.id, Role.ADMIN, "admin");
    const lead = await fixture.createLead({
      organizationId: organization.id,
      name: "Integration follow-up rollback lead",
      phone: "+15550000005",
    });
    fixture.failNextCreate("notification", { stage: "after" });

    await assert.rejects(
      new FollowUpService().createFollowUp(
        { organizationId: organization.id, userId: admin.id, role: Role.ADMIN },
        lead.id,
        { title: "Integration follow-up rollback", dueDate: "2030-01-03T10:00:00.000Z" }
      ),
      /Injected PostgreSQL transaction write failure/
    );

    const [followUpId] = fixture.ids("followUp");
    const [notificationId] = fixture.ids("notification");
    assert.ok(followUpId);
    assert.ok(notificationId);
    assert.equal(await prisma.followUp.count({ where: { id: followUpId } }), 0);
    assert.equal(await prisma.notification.count({ where: { id: notificationId } }), 0);
  });

  await t.test("provider automation failure occurs after lead commit", async (t) => {
    const fixture = createPostgresFixture(prisma, t);
    const organization = await fixture.createOrganization();
    const admin = await fixture.createUser(organization.id, Role.ADMIN, "admin");
    const service = new LeadService();
    let sawCommittedLead = false;
    service.automationExecutor.execute = async ({ leadId }) => {
      sawCommittedLead = Boolean(await prisma.lead.findUnique({ where: { id: leadId } }));
      throw new Error("Synthetic provider failure.");
    };
    const originalConsoleError = console.error;
    console.error = () => {};
    t.after(() => { console.error = originalConsoleError; });

    const lead = await service.createLead(organization.id, admin.id, Role.ADMIN, {
      name: "Integration provider failure lead",
      phone: "+15550000006",
      email: `provider-failure-${organization.id}@example.invalid`,
    });

    assert.equal(sawCommittedLead, true);
    assert.equal(await prisma.lead.count({ where: { id: lead.id } }), 1);
    assert.equal(await prisma.leadActivity.count({ where: { leadId: lead.id } }), 1);
  });

  await t.test("lead profile update commits with one activity", async (t) => {
    const { organization, admin, lead } = await createWorkflowLead(t);
    const service = new LeadService();
    await service.updateLead(organization.id, admin.id, Role.ADMIN, lead.id, { name: "Updated integration lead" });
    assert.equal(await prisma.lead.count({ where: { id: lead.id, name: "Updated integration lead" } }), 1);
    assert.equal(await prisma.leadActivity.count({ where: { organizationId: organization.id, leadId: lead.id } }), 1);
  });

  await t.test("assignment commits with one activity and one notification", async (t) => {
    const { organization, admin, counselor, lead } = await createWorkflowLead(t);
    const service = new LeadService();
    await service.assignLead(organization.id, admin.id, lead.id, { assignedToId: counselor.id });
    assert.equal(await prisma.lead.count({ where: { id: lead.id, assignedToId: counselor.id } }), 1);
    assert.equal(await prisma.leadActivity.count({ where: { organizationId: organization.id, leadId: lead.id } }), 1);
    assert.equal(await prisma.notification.count({ where: { organizationId: organization.id, userId: counselor.id, entityId: lead.id } }), 1);
  });

  await t.test("status change commits with an activity and assigned-user notification", async (t) => {
    const { organization, admin, lead } = await createWorkflowLead(t, { assigned: true });
    await new LeadService().updateLeadStatus(organization.id, admin.id, Role.ADMIN, lead.id, { status: LeadStatus.CONTACTED });
    assert.equal(await prisma.lead.count({ where: { id: lead.id, status: LeadStatus.CONTACTED } }), 1);
    assert.equal(await prisma.leadActivity.count({ where: { organizationId: organization.id, leadId: lead.id } }), 1);
    assert.equal(await prisma.notification.count({ where: { organizationId: organization.id, entityId: lead.id } }), 1);
  });

  await t.test("stage change commits with one activity", async (t) => {
    const { organization, admin, lead } = await createWorkflowLead(t);
    await new LeadService().updateLeadStage(organization.id, admin.id, Role.ADMIN, lead.id, { stage: LeadStage.COUNSELLING });
    assert.equal(await prisma.lead.count({ where: { id: lead.id, stage: LeadStage.COUNSELLING } }), 1);
    assert.equal(await prisma.leadActivity.count({ where: { organizationId: organization.id, leadId: lead.id } }), 1);
  });

  await t.test("note creation commits with one note and one activity", async (t) => {
    const { organization, admin, lead } = await createWorkflowLead(t);
    await new LeadService().createLeadNote(organization.id, admin.id, Role.ADMIN, lead.id, "Integration note");
    assert.equal(await prisma.leadNote.count({ where: { organizationId: organization.id, leadId: lead.id, note: "Integration note" } }), 1);
    assert.equal(await prisma.leadActivity.count({ where: { organizationId: organization.id, leadId: lead.id } }), 1);
  });

  await t.test("tenant boundaries and counselor ownership remain enforced", async (t) => {
    const fixture = createPostgresFixture(prisma, t);
    const organizationA = await fixture.createOrganization("A");
    const organizationB = await fixture.createOrganization("B");
    const adminA = await fixture.createUser(organizationA.id, Role.ADMIN, "admin-a");
    const viewerA = await fixture.createUser(organizationA.id, Role.VIEWER, "viewer-a");
    const counselorA = await fixture.createUser(organizationA.id, Role.COUNSELOR, "counselor-a");
    const counselorB = await fixture.createUser(organizationA.id, Role.COUNSELOR, "counselor-b");
    const adminB = await fixture.createUser(organizationB.id, Role.ADMIN, "admin-b");
    const leadAssignedA = await fixture.createLead({
      organizationId: organizationA.id,
      assignedToId: counselorA.id,
      name: "Assigned to counselor A",
      phone: "+15550000008",
    });
    const leadAssignedB = await fixture.createLead({
      organizationId: organizationA.id,
      assignedToId: counselorB.id,
      name: "Assigned to counselor B",
      phone: "+15550000009",
    });
    const leadOtherTenant = await fixture.createLead({
      organizationId: organizationB.id,
      assignedToId: adminB.id,
      name: "Organization B lead",
      phone: "+15550000010",
    });
    const leadService = new LeadService();

    assert.equal((await leadService.getLeadById(organizationA.id, adminA.id, Role.ADMIN, leadAssignedB.id)).id, leadAssignedB.id);
    assert.equal((await leadService.getLeadById(organizationA.id, viewerA.id, Role.VIEWER, leadAssignedA.id)).id, leadAssignedA.id);
    await assert.rejects(
      leadService.getLeadById(organizationA.id, adminA.id, Role.ADMIN, leadOtherTenant.id),
      (error) => error instanceof AppError && error.statusCode === 404
    );
    await assert.rejects(
      leadService.getLeadById(organizationA.id, counselorA.id, Role.COUNSELOR, leadAssignedB.id),
      (error) => error instanceof AppError && error.statusCode === 404
    );
    await assert.rejects(
      leadService.updateLead(organizationA.id, counselorA.id, Role.COUNSELOR, leadAssignedB.id, { name: "Unauthorized update" }),
      (error) => error instanceof AppError && error.statusCode === 404
    );
    await assert.rejects(
      leadService.deleteLead(organizationA.id, counselorA.id, Role.COUNSELOR, leadAssignedB.id),
      (error) => error instanceof AppError && error.statusCode === 403
    );
    await assert.rejects(
      leadService.getLeadById(organizationA.id, counselorA.id, Role.COUNSELOR, leadOtherTenant.id),
      (error) => error instanceof AppError && error.statusCode === 404
    );

    const visibleToCounselor = await leadService.getLeads(organizationA.id, counselorA.id, Role.COUNSELOR, {});
    assert.deepEqual(visibleToCounselor.leads.map((item) => item.id), [leadAssignedA.id]);

    const followUpService = new FollowUpService();
    const ownedFollowUp = await followUpService.createFollowUp(
      { organizationId: organizationA.id, userId: counselorA.id, role: Role.COUNSELOR },
      leadAssignedA.id,
      { title: "Counselor-owned follow-up", dueDate: "2030-01-04T09:00:00.000Z" }
    );
    await followUpService.createFollowUp(
      { organizationId: organizationA.id, userId: adminA.id, role: Role.ADMIN },
      leadAssignedB.id,
      { title: "Other counselor follow-up", dueDate: "2030-01-04T09:30:00.000Z" }
    );
    const counselorFollowUps = await followUpService.getLeadFollowUps(
      { organizationId: organizationA.id, userId: counselorA.id, role: Role.COUNSELOR },
      leadAssignedA.id
    );
    assert.deepEqual(counselorFollowUps.map((item) => item.id), [ownedFollowUp.id]);
    await assert.rejects(
      followUpService.getLeadFollowUps(
        { organizationId: organizationA.id, userId: counselorA.id, role: Role.COUNSELOR },
        leadAssignedB.id
      ),
      (error) => error instanceof AppError && error.statusCode === 404
    );

    const followUpB = await new FollowUpService().createFollowUp(
      { organizationId: organizationB.id, userId: adminB.id, role: Role.ADMIN },
      leadOtherTenant.id,
      { title: "Organization B follow-up", dueDate: "2030-01-04T10:00:00.000Z" }
    );
    await assert.rejects(
      new FollowUpService().getLeadFollowUps(
        { organizationId: organizationA.id, userId: adminA.id, role: Role.ADMIN },
        leadOtherTenant.id
      ),
      (error) => error instanceof AppError && error.statusCode === 404
    );
    assert.ok(followUpB.id);

    assert.throws(() => buildLeadAccessWhere({
      organizationId: organizationA.id,
      userId: adminA.id,
      role: Role.SUPER_ADMIN,
    }), (error) => error instanceof AppError && error.statusCode === 403);

    let statusCode;
    const response = {
      status(code) { statusCode = code; return this; },
      json() { return this; },
    };
    let nextCalled = false;
    authorize(Role.ADMIN, Role.COUNSELOR)(
      { user: { id: viewerA.id, role: Role.VIEWER } },
      response,
      () => { nextCalled = true; }
    );
    assert.equal(statusCode, 403);
    assert.equal(nextCalled, false);

    const adminLeads = await leadService.getLeads(organizationA.id, adminA.id, Role.ADMIN, {});
    assert.deepEqual(new Set(adminLeads.leads.map((item) => item.id)), new Set([leadAssignedA.id, leadAssignedB.id]));
    assert.equal(adminLeads.leads.some((item) => item.id === leadOtherTenant.id), false);
  });
});
