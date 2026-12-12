import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { loadEnv } from "../src/config/env.js";

describe("loadEnv", () => {
  it("throws when required variables are missing", () => {
    assert.throws(() => loadEnv({}), /Missing required environment variable/);
    assert.throws(
      () => loadEnv({ DATABASE_URL: "postgresql://localhost/db" }),
      /JWT_SECRET/
    );
  });

  it("throws when PORT is invalid", () => {
    assert.throws(
      () =>
        loadEnv({
          DATABASE_URL: "postgresql://localhost/db",
          JWT_SECRET: "secret",
          PORT: "abc"
        }),
      /Invalid PORT/
    );
  });

  it("returns normalized defaults when valid", () => {
    const config = loadEnv({
      DATABASE_URL: "postgresql://localhost/db",
      JWT_SECRET: "secret"
    });
    assert.equal(config.port, 5000);
    assert.equal(config.jwtExpiresIn, "1d");
    assert.equal(config.corsOrigin, "*");
    assert.equal(config.enableOverdueCron, true);
  });
});
