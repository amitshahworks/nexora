"use strict";

const path = require("node:path");
const fs = require("node:fs");
const { spawn } = require("node:child_process");
const dotenv = require("dotenv");

const CONFIRMATION_VARIABLE = "NEXORA_TEST_DATABASE_CONFIRMATION";
const REQUIRED_CONFIRMATION = "I_CONFIRM_DISPOSABLE_POSTGRES";
const APPROVED_NEON_TEST_HOST = "ep-floral-moon-az4sl71q.c-3.ap-southeast-1.aws.neon.tech";
const SCHEMA_PATH = path.join("prisma", "schema.prisma");
const FORBIDDEN_TARGET_PARAMETERS = new Set([
  "host",
  "port",
  "dbname",
  "hostaddr",
  "service",
  "servicefile",
  "options",
  "search_path",
  "target_session_attrs",
  "load_balance_hosts",
]);
const CHILD_DATABASE_OVERRIDE_VARIABLES = Object.freeze([
  "PGHOST",
  "PGHOSTADDR",
  "PGPORT",
  "PGDATABASE",
  "PGSERVICE",
  "PGSERVICEFILE",
  "PGOPTIONS",
  "PGUSER",
  "PGPASSWORD",
  "PGSSLMODE",
  "PGCHANNELBINDING",
]);
const CATALOG_COUNT_FIELDS = Object.freeze([
  "relationCount",
  "typeCount",
  "standaloneCompositeTypeCount",
  "routineCount",
  "operatorCount",
  "operatorClassCount",
  "operatorFamilyCount",
  "collationCount",
  "conversionCount",
  "textSearchConfigurationCount",
  "textSearchDictionaryCount",
  "textSearchParserCount",
  "textSearchTemplateCount",
  "extensionCount",
  "statisticsCount",
  "foreignDataWrapperCount",
  "foreignServerCount",
  "publicationCount",
  "eventTriggerCount",
  "otherSchemaCount",
]);

// Authorization is held only in this module instance. The integration test is
// loaded into the same process after migrate status succeeds; no environment
// marker, caller-provided token, file, or child-process message can grant it.
let authorizedRunnerProcessId = null;

function parseUrl(value, variableName) {
  if (typeof value !== "string" || value.length === 0 || /[\\\s\u0000-\u001f\u007f]/.test(value) || /%(?![0-9a-fA-F]{2})/.test(value)) {
    throw new Error(`${variableName} is not a valid PostgreSQL URL.`);
  }

  const rawParts = /^(postgres(?:ql)?:\/\/)([^/?#]+)(\/[^?#]*)(?:\?([^#]*))?(#.*)?$/i.exec(value);
  if (!rawParts || rawParts[5] !== undefined || value.includes("#")) {
    throw new Error(`${variableName} contains unexpected URL components.`);
  }

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${variableName} is not a valid PostgreSQL URL.`);
  }
  if (parsed.protocol !== "postgres:" && parsed.protocol !== "postgresql:") {
    throw new Error(`${variableName} must use PostgreSQL.`);
  }

  return { parsed, authority: rawParts[2], rawPath: rawParts[3], rawQuery: rawParts[4] };
}

function rejectTargetOverrides(parsed, variableName) {
  const seen = new Set();
  for (const key of parsed.searchParams.keys()) {
    const normalizedKey = key.toLowerCase();
    if (seen.has(normalizedKey)) {
      throw new Error(`${variableName} contains duplicate PostgreSQL URL parameters.`);
    }
    seen.add(normalizedKey);
    if (FORBIDDEN_TARGET_PARAMETERS.has(normalizedKey)) {
      throw new Error(`${variableName} contains a PostgreSQL target-overriding parameter.`);
    }
  }
}

function rejectMultiHostAuthority(authority, variableName) {
  const hostPort = authority.slice(authority.lastIndexOf("@") + 1);
  if (hostPort.includes(",")) {
    throw new Error(`${variableName} contains a multi-host PostgreSQL authority.`);
  }
}

function validateTestUrlComponents(parts, variableName) {
  const { parsed, authority, rawPath, rawQuery } = parts;
  const delimiterCount = (authority.match(/@/g) || []).length;
  const atIndex = authority.lastIndexOf("@");
  const userInfo = atIndex >= 0 ? authority.slice(0, atIndex) : "";
  const rawHostPort = atIndex >= 0 ? authority.slice(atIndex + 1) : authority;

  if (delimiterCount !== 1 || !/^[^:@/?#]+:[^@/?#]+$/.test(userInfo) ||
      !parsed.username || !parsed.password ||
      rawHostPort !== `${APPROVED_NEON_TEST_HOST}:5432` ||
      parsed.hostname !== APPROVED_NEON_TEST_HOST || parsed.port !== "5432" ||
      rawPath !== "/neondb" || parsed.pathname !== "/neondb") {
    throw new Error(`${variableName} must target the approved direct Neon endpoint, port 5432, database neondb, and public schema.`);
  }

  // Credentials may encode reserved characters, but malformed percent escapes
  // are rejected by parseUrl. Query parameters are deliberately stricter: no
  // percent encoding, plus signs, duplicate keys, or alternate spellings.
  try {
    decodeURIComponent(parsed.username);
    decodeURIComponent(parsed.password);
  } catch {
    throw new Error(`${variableName} contains ambiguous URL encoding.`);
  }

  const expected = new Map([
    ["schema", "public"],
    ["sslmode", "require"],
    ["channel_binding", "require"],
  ]);
  if (typeof rawQuery !== "string" || rawQuery.length === 0 || rawQuery.includes("+") || rawQuery.includes("%")) {
    throw new Error(`${variableName} must use only the approved public-schema and TLS parameters.`);
  }

  const entries = rawQuery.split("&");
  if (entries.length !== expected.size) {
    throw new Error(`${variableName} must use only the approved public-schema and TLS parameters.`);
  }
  const seen = new Set();
  for (const entry of entries) {
    const equalsIndex = entry.indexOf("=");
    if (equalsIndex <= 0 || entry.indexOf("=", equalsIndex + 1) !== -1) {
      throw new Error(`${variableName} contains ambiguous query parameters.`);
    }
    const key = entry.slice(0, equalsIndex);
    const value = entry.slice(equalsIndex + 1);
    if (!expected.has(key) || seen.has(key) || expected.get(key) !== value) {
      throw new Error(`${variableName} must use only the approved public-schema and TLS parameters.`);
    }
    seen.add(key);
  }
}

function targetIdentity(value, variableName) {
  const parts = parseUrl(value, variableName);
  const { parsed, rawPath } = parts;
  const isTestDatabase = variableName === "TEST_DATABASE_URL";

  let databaseName;
  try {
    databaseName = decodeURIComponent(parsed.pathname.slice(1));
  } catch {
    throw new Error(`${variableName} contains an invalid database name.`);
  }
  if (!databaseName || databaseName.includes("/") || parsed.pathname === "/" || !rawPath.startsWith("/")) {
    throw new Error(`${variableName} must identify exactly one PostgreSQL database.`);
  }

  if (isTestDatabase) {
    validateTestUrlComponents(parts, variableName);
  } else {
    rejectMultiHostAuthority(parts.authority, variableName);
    rejectTargetOverrides(parsed, variableName);
  }

  const schemaValues = parsed.searchParams.getAll("schema");
  const schema = schemaValues.length ? schemaValues[0] : "public";
  if (schemaValues.length > 1 || (isTestDatabase && schema !== "public")) {
    throw new Error(`${variableName} must use only the public schema.`);
  }

  const hostname = parsed.hostname.toLowerCase();
  const port = parsed.port || "5432";
  if (isTestDatabase &&
      (databaseName !== "neondb" || hostname !== APPROVED_NEON_TEST_HOST || port !== "5432")) {
    throw new Error(`${variableName} must target the approved direct Neon endpoint, port 5432, database neondb, and public schema.`);
  }

  return { hostname, port, databaseName, schema };
}

function sameDatabaseTarget(left, right) {
  return left.hostname === right.hostname &&
    left.port === right.port &&
    left.databaseName === right.databaseName;
}

function applicationDatabaseUrls(env, backendRoot = path.resolve(__dirname, "../..")) {
  const urls = new Set();
  if (typeof env.DATABASE_URL === "string" && env.DATABASE_URL.length > 0) {
    urls.add(env.DATABASE_URL);
  }

  for (const envPath of [path.join(backendRoot, ".env"), path.join(backendRoot, "prisma", ".env")]) {
    let contents;
    try {
      contents = fs.readFileSync(envPath, "utf8");
    } catch (error) {
      if (error && error.code === "ENOENT") continue;
      throw new Error("Could not safely inspect existing application database configuration.");
    }
    const parsed = dotenv.parse(contents);
    if (typeof parsed.DATABASE_URL === "string" && parsed.DATABASE_URL.length > 0) {
      urls.add(parsed.DATABASE_URL);
    }
  }

  return [...urls];
}

function validateEnvironment(env) {
  if (env.NODE_ENV !== "test") {
    throw new Error("PostgreSQL integration commands require NODE_ENV=test.");
  }
  if (env[CONFIRMATION_VARIABLE] !== REQUIRED_CONFIRMATION) {
    throw new Error(`PostgreSQL integration commands require ${CONFIRMATION_VARIABLE}=${REQUIRED_CONFIRMATION}.`);
  }
  if (typeof env.TEST_DATABASE_URL !== "string" || env.TEST_DATABASE_URL.length === 0) {
    throw new Error("TEST_DATABASE_URL is required; DATABASE_URL is never used as a fallback.");
  }

  const testTarget = targetIdentity(env.TEST_DATABASE_URL, "TEST_DATABASE_URL");
  for (const applicationUrl of applicationDatabaseUrls(env)) {
    const applicationTarget = targetIdentity(applicationUrl, "DATABASE_URL");
    if (sameDatabaseTarget(testTarget, applicationTarget)) {
      throw new Error("TEST_DATABASE_URL must identify a different PostgreSQL database from DATABASE_URL.");
    }
  }

  return { testDatabaseUrl: env.TEST_DATABASE_URL, target: testTarget };
}

function cleanChildDatabaseEnvironment(env, testDatabaseUrl) {
  const childEnv = {
    ...env,
    NODE_ENV: "test",
    DATABASE_URL: testDatabaseUrl,
    TEST_DATABASE_URL: testDatabaseUrl,
  };
  // Node startup preloads and libpq environment overrides must not receive or
  // redirect a child process away from the validated test URL.
  delete childEnv.NODE_OPTIONS;
  for (const variable of CHILD_DATABASE_OVERRIDE_VARIABLES) delete childEnv[variable];
  return childEnv;
}

function childProcessEnvironment(env, config) {
  return cleanChildDatabaseEnvironment(env, config.testDatabaseUrl);
}

function integrationTestEnvironment(env, config) {
  return cleanChildDatabaseEnvironment(env, config.testDatabaseUrl);
}

function validateAuthorizedIntegrationEnvironment(env) {
  if (authorizedRunnerProcessId !== process.pid) {
    throw new Error("PostgreSQL integration tests must be loaded by the guarded runner after migrate status succeeds.");
  }
  if (env.NODE_ENV !== "test" || env[CONFIRMATION_VARIABLE] !== REQUIRED_CONFIRMATION ||
      typeof env.TEST_DATABASE_URL !== "string" || env.TEST_DATABASE_URL.length === 0 ||
      env.DATABASE_URL !== env.TEST_DATABASE_URL || env.NODE_OPTIONS !== undefined ||
      CHILD_DATABASE_OVERRIDE_VARIABLES.some((variable) => env[variable] !== undefined)) {
    throw new Error("PostgreSQL integration execution environment is not authorized.");
  }

  const target = targetIdentity(env.TEST_DATABASE_URL, "TEST_DATABASE_URL");
  authorizedRunnerProcessId = null;
  return { testDatabaseUrl: env.TEST_DATABASE_URL, target };
}

async function assertIntegrationTestInvocation(env) {
  return validateAuthorizedIntegrationEnvironment(env);
}

function assertEmptyCatalogState(state, expectedDatabaseName) {
  if (!state || state.databaseName !== expectedDatabaseName) {
    throw new Error("Catalog verification did not match the confirmed test database.");
  }
  for (const field of CATALOG_COUNT_FIELDS) {
    if (!Number.isSafeInteger(state[field]) || state[field] < 0) {
      throw new Error("Catalog verification was incomplete; the database cannot be treated as empty.");
    }
    if (state[field] !== 0) {
      throw new Error("The confirmed test database is not empty.");
    }
  }
}

function runChild(command, args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: options.cwd,
      env: options.env,
      stdio: "ignore",
    });
    child.once("error", () => reject(new Error("A guarded PostgreSQL test command could not be started.")));
    child.once("close", (code) => resolve({ code: code ?? 1 }));
  });
}

async function runPrisma(args, env, cwd) {
  const prismaCli = require.resolve("prisma");
  const result = await runChild(process.execPath, [prismaCli, ...args], { cwd, env });
  if (result.code !== 0) {
    throw new Error(`Guarded Prisma command failed with exit code ${result.code}; command output was suppressed to protect database configuration.`);
  }
}

function loadIntegrationTests(env, config) {
  const integrationEnv = integrationTestEnvironment(env, config);
  for (const key of Object.keys(process.env)) {
    if (key === "NODE_OPTIONS" || CHILD_DATABASE_OVERRIDE_VARIABLES.includes(key)) delete process.env[key];
  }
  process.env.NODE_ENV = integrationEnv.NODE_ENV;
  process.env[CONFIRMATION_VARIABLE] = integrationEnv[CONFIRMATION_VARIABLE];
  process.env.DATABASE_URL = integrationEnv.DATABASE_URL;
  process.env.TEST_DATABASE_URL = integrationEnv.TEST_DATABASE_URL;

  // The state is private to this module instance and is granted only after the
  // successful readiness command. Requiring the test file keeps it in-process.
  authorizedRunnerProcessId = process.pid;
  require("./postgres-atomicity.integration.test.cjs");
}

async function main(argv = process.argv.slice(2), env = process.env) {
  const mode = argv[0];
  if (mode !== "prepare" && mode !== "test") {
    throw new Error("Choose the guarded runner mode: prepare or test.");
  }

  const config = validateEnvironment(env);
  const backendRoot = path.resolve(__dirname, "../..");
  const childEnv = childProcessEnvironment(env, config);

  if (mode === "prepare") {
    throw new Error(
      "Automatic PostgreSQL preparation is disabled. Prisma Migrate uses a separate connection, so this runner cannot guarantee exclusive access from an empty-state check through migration. Use an externally isolated disposable PostgreSQL instance and an approved exclusive preparation procedure; no connection or migration was attempted."
    );
  }

  await runPrisma(["migrate", "status", "--schema", SCHEMA_PATH], childEnv, backendRoot);
  loadIntegrationTests(env, config);
}

if (require.main === module) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : "Guarded PostgreSQL test command failed."}\n`);
    process.exitCode = 1;
  });
}

module.exports = {
  CONFIRMATION_VARIABLE,
  REQUIRED_CONFIRMATION,
  APPROVED_NEON_TEST_HOST,
  CATALOG_COUNT_FIELDS,
  applicationDatabaseUrls,
  assertEmptyCatalogState,
  assertIntegrationTestInvocation,
  childProcessEnvironment,
  integrationTestEnvironment,
  sameDatabaseTarget,
  targetIdentity,
  validateEnvironment,
  main,
};
