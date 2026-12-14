const test = require("node:test");
const assert = require("node:assert");

const { requireAdmin } = require("../middleware");

function fakeResponse() {
  return {
    statusCode: undefined,

    status: function (code) {
      this.statusCode = code;
      return this;
    },

    json: function () {
      return this;
    },
  };
}

test("a customer gets 403 error and cannot continue", () => {
  // step 1:arrange mock data
  const mockReq = { user: { role: "customer" } };
  const mockRes = fakeResponse();
  let nextcalls = 0;

  // step 2: act by calling what we want to test
  requireAdmin(mockReq, mockRes, () => {
    nextcalls++;
  });

  // step 3: assery (compare) expected vs actual
  assert.equal(mockRes.statusCode, 403);
  assert.equal(nextcalls, 0);
});

test("an admin can continue", () => {
  const mockReq = { user: { role: "admin" } };
  const mockRes = fakeResponse();

  let nextcalls = 0;

  requireAdmin(mockReq, mockRes, () => {
    nextcalls++;
  });

  assert.equal(nextcalls, 1);
  assert.equal(mockRes.statusCode, undefined);
});
