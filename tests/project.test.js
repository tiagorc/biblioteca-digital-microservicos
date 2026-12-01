const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

test("compose file defines core services", () => {
  const compose = fs.readFileSync(path.join(root, "compose.yaml"), "utf8");
  for (const service of ["gateway", "identity", "catalog", "lending", "engagement", "recommendation", "notification", "reporting", "rabbitmq", "redis", "minio"]) {
    assert.match(compose, new RegExp(`^  ${service}:`, "m"));
  }
});

test("database-per-service scripts exist", () => {
  for (const database of ["identity", "catalog", "lending", "engagement", "reporting"]) {
    assert.ok(fs.existsSync(path.join(root, "databases", `${database}.sql`)));
  }
});

test("locked packages are downloaded from the public npm registry", () => {
  const lock = JSON.parse(fs.readFileSync(path.join(root, "package-lock.json"), "utf8"));
  for (const [name, pkg] of Object.entries(lock.packages)) {
    if (pkg.resolved && !pkg.link) {
      assert.equal(new URL(pkg.resolved).origin, "https://registry.npmjs.org", name);
    }
  }
});

test("README and architecture documents exist", () => {
  assert.ok(fs.existsSync(path.join(root, "README.md")));
  assert.ok(fs.existsSync(path.join(root, "docs", "architecture.md")));
  assert.ok(fs.existsSync(path.join(root, "docs", "adr")));
});

test("all service entrypoints have valid JavaScript syntax", () => {
  const cp = require("node:child_process");
  for (const entrypoint of fs.globSync(path.join(root, "services", "**", "src", "index.js"))) {
    cp.execFileSync(process.execPath, ["--check", entrypoint], { stdio: "pipe" });
  }
});
