const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("login token is sent when creating a loan", async () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "services", "gateway", "public", "index.html"), "utf8");
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const elements = {
    email: { value: "ana@example.com" },
    password: { value: "password" },
    token: { value: "" },
    identity: {},
    userId: { value: "1" },
    bookId: { value: "2" },
    loan: {}
  };
  const requests = [];
  const context = vm.createContext({
    document: { getElementById: (id) => elements[id] },
    fetch: async (url, options) => {
      requests.push({ url, options });
      return {
        ok: true,
        json: async () => url.endsWith("/login") ? { token: "login-token" } : { id: 1 }
      };
    }
  });
  vm.runInContext(script, context);

  await context.login();
  await context.createLoan();

  assert.equal(requests[1].url, "/api/lending/loans");
  assert.equal(requests[1].options.headers.Authorization, "Bearer login-token");
  assert.deepEqual(JSON.parse(requests[1].options.body), { user_id: 1, book_id: 2 });
});
