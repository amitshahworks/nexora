"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const {
  CONFIRMATION_VARIABLE,
  REQUIRED_CONFIRMATION,
  CATALOG_COUNT_FIELDS,
  APPROVED_NEON_TEST_HOST,
  assertEmptyCatalogState,
  assertIntegrationTestInvocation,
  childProcessEnvironment,
  integrationTestEnvironment,
  main,
  sameDatabaseTarget,
  targetIdentity,
  validateEnvironment,
} = require("./postgres-runner.cjs");

function testDatabaseUrl(hostname, databaseName, {
  port = "5432",
  username = "fixture-user",
  password = "fixture-password",
  query = "schema=public&sslmode=require&channel_binding=require",
} = {}) {
  return `postgresql://${encodeURIComponent(username)}:${encodeURIComponent(password)}@${hostname}:${port}/${databaseName}?${query}`;
}

const testUrl = testDatabaseUrl(APPROVED_NEON_TEST_HOST, "neondb");
const differentApplicationUrl = testDatabaseUrl("127.0.0.1", "nexora_app");

function validEnvironment(overrides = {}) {
  return {
    NODE_ENV: "test",
    [CONFIRMATION_VARIABLE]: REQUIRED_CONFIRMATION,
    TEST_DATABASE_URL: testUrl,
    DATABASE_URL: differentApplicationUrl,
    ...overrides,
  };
}

test("PostgreSQL runner environment checks fail closed", async (t) => {
  await t.test("requires exact test environment and explicit confirmation", () => {
    assert.throws(() => validateEnvironment(validEnvironment({ NODE_ENV: "development" })), /NODE_ENV=test/);
    assert.throws(() => validateEnvironment(validEnvironment({ [CONFIRMATION_VARIABLE]: "yes" })), /CONFIRMATION/);
  });

  await t.test("never falls back to DATABASE_URL", () => {
    assert.throws(
      () => validateEnvironment(validEnvironment({ TEST_DATABASE_URL: undefined })),
      /TEST_DATABASE_URL is required/
    );
  });

  await t.test("enforces the exact host, explicit port, database, and public schema", () => {
    assert.equal(targetIdentity(testUrl, "TEST_DATABASE_URL").hostname, APPROVED_NEON_TEST_HOST);
    for (const invalid of [
      testDatabaseUrl("ep-other.c-3.ap-southeast-1.aws.neon.tech", "neondb"),
      testDatabaseUrl("ep-floral-moon-az4sl71q-pooler.c-3.ap-southeast-1.aws.neon.tech", "neondb"),
      testDatabaseUrl("ep-floral-moon-az4sl71q.c-4.ap-southeast-1.aws.neon.tech", "neondb"),
      testDatabaseUrl(APPROVED_NEON_TEST_HOST, "nexora_test"),
      testDatabaseUrl(APPROVED_NEON_TEST_HOST, "neondb", { port: "6432" }),
      testDatabaseUrl(APPROVED_NEON_TEST_HOST, "neondb", { port: "" }),
    ]) {
      assert.throws(() => targetIdentity(invalid, "TEST_DATABASE_URL"), /approved direct Neon endpoint/);
    }
    assert.throws(
      () => targetIdentity(testDatabaseUrl(APPROVED_NEON_TEST_HOST, "neondb", { query: "schema=private&sslmode=require&channel_binding=require" }), "TEST_DATABASE_URL"),
      /approved public-schema and TLS parameters/
    );
  });

  await t.test("allows only the required schema and TLS query parameters", () => {
    const allowedOrder = testDatabaseUrl(APPROVED_NEON_TEST_HOST, "neondb", {
      query: "channel_binding=require&schema=public&sslmode=require",
    });
    assert.equal(targetIdentity(allowedOrder, "TEST_DATABASE_URL").schema, "public");

    const invalidQueries = [
      "schema=public&sslmode=require&channel_binding=require&host=other.example",
      "schema=public&sslmode=require&channel_binding=require&port=6432",
      "schema=public&sslmode=require&channel_binding=require&dbname=other",
      "schema=public&sslmode=require&channel_binding=require&hostaddr=127.0.0.1",
      "schema=public&sslmode=require&channel_binding=require&service=other",
      "schema=public&sslmode=require&channel_binding=require&servicefile=%2Ftmp%2Fpg_service.conf",
      "schema=public&sslmode=require&channel_binding=require&options=-csearch_path%3Dprivate",
      "schema=public&sslmode=require&channel_binding=require&search_path=private",
      "schema=public&schema=public&sslmode=require&channel_binding=require",
      "schema=public&sslmode=require&sslmode=require&channel_binding=require",
      "schema=public&sslmode=require&channel_binding=require&unknown=value",
      "%73chema=public&sslmode=require&channel_binding=require",
      "schema=public&sslmode=%72equire&channel_binding=require",
      "schema=public+&sslmode=require&channel_binding=require",
      "schema=public&&sslmode=require&channel_binding=require",
      "schema=public&sslmode=require&channel_binding=require&",
      "schema=public&sslmode=prefer&channel_binding=require",
      "schema=public&sslmode=require",
    ];
    for (const query of invalidQueries) {
      assert.throws(
        () => targetIdentity(testDatabaseUrl(APPROVED_NEON_TEST_HOST, "neondb", { query }), "TEST_DATABASE_URL"),
        /approved public-schema and TLS parameters|ambiguous query parameters/
      );
    }
  });

  await t.test("rejects unexpected components and ambiguous URL encodings", () => {
    for (const invalid of [
      `${testUrl}#fragment`,
      testUrl.replace("/neondb?", "/neondb/extra?"),
      testUrl.replace("/neondb?", "/%6Eeondb?"),
      testUrl.replace("fixture-password", "bad%2"),
      testUrl.replace("?schema", "?schema=public&schema"),
    ]) {
      assert.throws(() => targetIdentity(invalid, "TEST_DATABASE_URL"), /unexpected URL components|ambiguous|approved|valid PostgreSQL|exactly one PostgreSQL database/);
    }
  });

  await t.test("normal application URL target overrides are rejected before identity comparison", () => {
    for (const parameter of ["host", "port", "dbname", "hostaddr", "service", "servicefile", "options", "search_path", "target_session_attrs", "load_balance_hosts", "%68ost"]) {
      const appUrl = testDatabaseUrl("127.0.0.1", "nexora_app", {
        query: `schema=public&${parameter}=other&sslmode=require`,
      });
      assert.throws(
        () => validateEnvironment(validEnvironment({ DATABASE_URL: appUrl })),
        /target-overriding parameter/
      );
    }
    assert.throws(
      () => validateEnvironment(validEnvironment({
        DATABASE_URL: "postgresql://fixture-user:fixture-password@127.0.0.1,ep-floral-moon-az4sl71q.c-3.ap-southeast-1.aws.neon.tech:5432/nexora_app",
      })),
      /multi-host PostgreSQL authority/
    );
  });

  await t.test("rejects the same database despite different credentials or schemas", () => {
    const sameDatabase = testDatabaseUrl(APPROVED_NEON_TEST_HOST, "neondb", {
      username: "different-user",
      password: "different-password",
      query: "schema=private&sslmode=require&channel_binding=require",
    });
    assert.throws(
      () => validateEnvironment(validEnvironment({ DATABASE_URL: sameDatabase })),
      /different PostgreSQL database/
    );
  });

  await t.test("direct integration-test invocation cannot mint runner authorization", async () => {
    const directEnvironment = validEnvironment({
      NEXORA_POSTGRES_TEST_RUNNER: "nexora-postgres-integration-runner-v1",
      NEXORA_POSTGRES_RUNNER_PROOF: "/tmp/caller-created-proof",
      NEXORA_POSTGRES_RUNNER_TOKEN: "a".repeat(64),
      DATABASE_URL: testUrl,
    });
    await assert.rejects(
      assertIntegrationTestInvocation(directEnvironment),
      /loaded by the guarded runner after migrate status succeeds/
    );

    const directRun = spawnSync(
      process.execPath,
      ["--test", path.join(__dirname, "postgres-atomicity.integration.test.cjs")],
      {
        cwd: path.resolve(__dirname, "../.."),
        env: directEnvironment,
        encoding: "utf8",
      }
    );
    assert.notEqual(directRun.status, 0);
    assert.match(directRun.stderr + directRun.stdout, /loaded by the guarded runner after migrate status succeeds/);
    assert.doesNotMatch(directRun.stderr + directRun.stdout, /Cannot find module ['"](?:@prisma\/client|\.\.\/\.\.\/dist)/);
  });

  await t.test("child environments replace app DATABASE_URL and remove startup and libpq overrides", () => {
    const config = validateEnvironment(validEnvironment());
    const source = validEnvironment({
      NODE_OPTIONS: "--require=application-preload.js",
      PGHOST: "application-db.internal",
      PGHOSTADDR: "192.0.2.1",
      PGPORT: "6543",
      PGDATABASE: "application",
      PGSERVICE: "application-service",
      PGSERVICEFILE: "/tmp/application-service.conf",
      PGOPTIONS: "-csearch_path=private",
      PGUSER: "application-user",
      PGPASSWORD: "application-password",
      PGSSLMODE: "disable",
      PGCHANNELBINDING: "disable",
    });
    const child = childProcessEnvironment(source, config);
    const integration = integrationTestEnvironment(source, config);
    for (const childEnv of [child, integration]) {
      assert.equal(childEnv.DATABASE_URL, testUrl);
      assert.equal(childEnv.TEST_DATABASE_URL, testUrl);
      assert.equal(childEnv.NODE_ENV, "test");
      assert.equal(childEnv.NODE_OPTIONS, undefined);
      for (const variable of ["PGHOST", "PGHOSTADDR", "PGPORT", "PGDATABASE", "PGSERVICE", "PGSERVICEFILE", "PGOPTIONS", "PGUSER", "PGPASSWORD", "PGSSLMODE", "PGCHANNELBINDING"]) {
        assert.equal(childEnv[variable], undefined);
      }
      assert.equal(JSON.stringify(childEnv).includes("application-password"), false);
      assert.equal(JSON.stringify(childEnv).includes("application-preload.js"), false);
    }
    assert.equal(child.DATABASE_URL, child.TEST_DATABASE_URL);
  });

  await t.test("compares database identity independent of credentials and schema", () => {
    const left = targetIdentity(testUrl, "TEST_DATABASE_URL");
    const right = targetIdentity(testDatabaseUrl(APPROVED_NEON_TEST_HOST, "neondb", {
      username: "another-user",
      password: "another-password",
      query: "schema=private&sslmode=require&channel_binding=require",
    }), "DATABASE_URL");
    assert.equal(sameDatabaseTarget(left, right), true);
    assert.equal(sameDatabaseTarget(left, { ...right, databaseName: "nexora_test_other" }), false);
  });

  await t.test("catalog verification rejects every nonempty category, including standalone composite types", () => {
    const emptyState = {
      databaseName: "neondb",
      ...Object.fromEntries(CATALOG_COUNT_FIELDS.map((field) => [field, 0])),
    };
    assert.doesNotThrow(() => assertEmptyCatalogState(emptyState, "neondb"));

    for (const field of CATALOG_COUNT_FIELDS) {
      assert.throws(
        () => assertEmptyCatalogState({ ...emptyState, [field]: 1 }, "neondb"),
        /not empty/
      );
    }
    assert.throws(
      () => assertEmptyCatalogState({ ...emptyState, standaloneCompositeTypeCount: 1 }, "neondb"),
      /not empty/
    );
    assert.throws(
      () => assertEmptyCatalogState({ databaseName: "neondb" }, "neondb"),
      /incomplete/
    );
  });

  await t.test("automatic prepare fails closed without connecting or migrating", async () => {
    await assert.rejects(
      main(["prepare"], validEnvironment()),
      /Automatic PostgreSQL preparation is disabled.*no connection or migration was attempted/
    );
  });
});
