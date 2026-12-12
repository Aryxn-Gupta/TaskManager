import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import jwt from "jsonwebtoken";
import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";

let server;
let baseUrl;
let validToken;

before(async () => {
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
  validToken = jwt.sign({ id: 1 }, env.jwtSecret, { expiresIn: "1h" });
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe("API endpoints", () => {
  it("GET /api/health returns ok", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, "ok");
  });

  it("GET / serves frontend index.html", async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Task Manager/);
  });

  it("GET /api/unknown returns 404", async () => {
    const res = await fetch(`${baseUrl}/api/unknown`);
    assert.equal(res.status, 404);
  });

  it("GET /api/auth/users rejects unauthenticated requests", async () => {
    const res = await fetch(`${baseUrl}/api/auth/users`);
    assert.equal(res.status, 401);
  });

  it("GET /api/tasks rejects missing or invalid tokens", async () => {
    const noAuth = await fetch(`${baseUrl}/api/tasks`);
    assert.equal(noAuth.status, 401);

    const badAuth = await fetch(`${baseUrl}/api/tasks`, {
      headers: { Authorization: "Bearer invalid.token.value" }
    });
    assert.equal(badAuth.status, 401);
  });

  it("POST /api/auth/register validates input", async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "", email: "bad", password: "12" })
    });
    assert.equal(res.status, 400);
  });

  it("POST /api/auth/login validates input", async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "" })
    });
    assert.equal(res.status, 400);
  });

  it("POST /api/tasks validates task payload", async () => {
    const res = await fetch(`${baseUrl}/api/tasks`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${validToken}`
      },
      body: JSON.stringify({
        title: "Test",
        description: "Desc",
        type: "InvalidType",
        priority: "High"
      })
    });
    assert.equal(res.status, 400);
  });

  it("PUT & DELETE /api/tasks/:id reject invalid IDs", async () => {
    const putRes = await fetch(`${baseUrl}/api/tasks/abc`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${validToken}` }
    });
    assert.equal(putRes.status, 400);

    const delRes = await fetch(`${baseUrl}/api/tasks/0`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${validToken}` }
    });
    assert.equal(delRes.status, 400);
  });
});
