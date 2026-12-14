import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import prisma from "../src/config/prismaClient.js";
import { markOverdueTasks } from "../src/cron/taskStatusCron.js";

function assertTestDatabaseUrl() {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error("Refusing to run tests: DATABASE_URL is not set");
  }
  const dbName = new URL(rawUrl).pathname.replace(/^\/+/, "");
  if (!dbName.toLowerCase().includes("test")) {
    throw new Error(
      `Refusing to run tests against non-test database "${dbName}". DATABASE_URL database name must contain "test".`
    );
  }
}

assertTestDatabaseUrl();

let server;
let baseUrl;

async function registerAndLogin({ name, email, password = "Password123!" }) {
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password })
  });
  assert.equal(regRes.status, 201);

  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  assert.equal(loginRes.status, 200);
  const { token } = await loginRes.json();

  const usersRes = await fetch(`${baseUrl}/api/auth/users`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const users = await usersRes.json();
  const user = users.find((u) => u.name === name);

  return { token, user };
}

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

beforeEach(async () => {
  await prisma.task.deleteMany();
  await prisma.user.deleteMany();
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await prisma.$disconnect();
});

describe("Auth, Tasks, and Overdue Cron API", () => {
  it("rejects unauthenticated requests and invalid JSON bodies", async () => {
    const endpoints = [
      ["GET", "/api/auth/users"],
      ["GET", "/api/tasks"],
      ["POST", "/api/tasks"],
      ["PUT", "/api/tasks/1"],
      ["DELETE", "/api/tasks/1"]
    ];

    for (const [method, path] of endpoints) {
      const noAuth = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(noAuth.status, 401, `${method} ${path} should require token`);

      const badFormat = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { Authorization: "Token abc" }
      });
      assert.equal(badFormat.status, 401);

      const badToken = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { Authorization: "Bearer invalid.jwt.token" }
      });
      assert.equal(badToken.status, 401);
    }

    const badJson = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json"
    });
    assert.equal(badJson.status, 400);
    const badJsonBody = await badJson.json();
    assert.ok(badJsonBody.message);
  });

  it("validates registration and returns identical login errors", async () => {
    const badName = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "  ", email: "a@b.com", password: "Password123" })
    });
    assert.equal(badName.status, 400);

    const badEmail = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Alice", email: "not-an-email", password: "Password123" })
    });
    assert.equal(badEmail.status, 400);

    const shortPass = await fetch(`${baseUrl}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Alice", email: "alice@example.com", password: "short" })
    });
    assert.equal(shortPass.status, 400);

    await registerAndLogin({
      name: "Alice",
      email: "alice@example.com",
      password: "Password123"
    });

    const unknownRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "nobody@example.com", password: "Password123" })
    });
    const wrongPassRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "alice@example.com", password: "WrongPassword" })
    });

    assert.equal(unknownRes.status, 401);
    assert.equal(wrongPassRes.status, 401);
    const unknownBody = await unknownRes.json();
    const wrongPassBody = await wrongPassRes.json();
    assert.equal(unknownBody.message, wrongPassBody.message);
  });

  it("never leaks password hashes or emails in task responses or /users", async () => {
    const alice = await registerAndLogin({
      name: "Alice",
      email: "alice@example.com"
    });
    const bob = await registerAndLogin({
      name: "Bob",
      email: "bob@example.com"
    });

    const usersRes = await fetch(`${baseUrl}/api/auth/users`, {
      headers: { Authorization: `Bearer ${alice.token}` }
    });
    assert.equal(usersRes.status, 200);
    const users = await usersRes.json();
    for (const u of users) {
      assert.deepEqual(Object.keys(u).sort(), ["id", "name"]);
    }

    const createRes = await fetch(`${baseUrl}/api/tasks`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${alice.token}`
      },
      body: JSON.stringify({
        title: "Secret check",
        type: "Bug",
        priority: "High",
        assignedToId: bob.user.id
      })
    });
    assert.equal(createRes.status, 201);

    const listRes = await fetch(`${baseUrl}/api/tasks`, {
      headers: { Authorization: `Bearer ${alice.token}` }
    });
    const listText = await listRes.text();
    assert.ok(!listText.includes("alice@example.com"));
    assert.ok(!listText.includes("bob@example.com"));
    assert.ok(!listText.includes("password"));
  });

  it("restricts task visibility, completion, and deletion by ownership/assignment", async () => {
    const alice = await registerAndLogin({ name: "Alice", email: "alice@example.com" });
    const bob = await registerAndLogin({ name: "Bob", email: "bob@example.com" });
    const charlie = await registerAndLogin({ name: "Charlie", email: "charlie@example.com" });

    const createRes = await fetch(`${baseUrl}/api/tasks`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${alice.token}`
      },
      body: JSON.stringify({
        title: "Alice to Bob",
        type: "Feature",
        priority: "Medium",
        assignedToId: bob.user.id
      })
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.isOwner, true);
    assert.equal(created.description, "");

    const charlieList = await fetch(`${baseUrl}/api/tasks`, {
      headers: { Authorization: `Bearer ${charlie.token}` }
    });
    const charlieData = await charlieList.json();
    assert.equal(charlieData.total, 0);

    const bobList = await fetch(`${baseUrl}/api/tasks`, {
      headers: { Authorization: `Bearer ${bob.token}` }
    });
    const bobData = await bobList.json();
    assert.equal(bobData.total, 1);
    assert.equal(bobData.tasks[0].isOwner, false);

    // Unrelated user cannot complete
    const charlieComplete = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${charlie.token}` }
    });
    assert.equal(charlieComplete.status, 403);

    // Assignee completes task
    const bobComplete = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${bob.token}` }
    });
    assert.equal(bobComplete.status, 200);
    const completedFirst = await bobComplete.json();
    assert.equal(completedFirst.status, "Completed");
    assert.equal(completedFirst.completedById, bob.user.id);

    // Completing twice keeps first completedBy
    const aliceComplete = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${alice.token}` }
    });
    assert.equal(aliceComplete.status, 200);
    const completedSecond = await aliceComplete.json();
    assert.equal(completedSecond.completedById, bob.user.id);
    assert.equal(completedSecond.completedAt, completedFirst.completedAt);

    // Only creator can delete
    const bobDelete = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${bob.token}` }
    });
    assert.equal(bobDelete.status, 403);

    const charlieDelete = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${charlie.token}` }
    });
    assert.equal(charlieDelete.status, 403);

    const aliceDelete = await fetch(`${baseUrl}/api/tasks/${created.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${alice.token}` }
    });
    assert.equal(aliceDelete.status, 200);
  });

  it("validates task creation inputs", async () => {
    const alice = await registerAndLogin({ name: "Alice", email: "alice@example.com" });
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${alice.token}`
    };

    const emptyTitle = await fetch(`${baseUrl}/api/tasks`, {
      method: "POST",
      headers,
      body: JSON.stringify({ title: "  ", type: "Bug", priority: "Low" })
    });
    assert.equal(emptyTitle.status, 400);

    const badType = await fetch(`${baseUrl}/api/tasks`, {
      method: "POST",
      headers,
      body: JSON.stringify({ title: "T1", type: "Other", priority: "Low" })
    });
    assert.equal(badType.status, 400);

    const badDates = await fetch(`${baseUrl}/api/tasks`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        title: "T1",
        type: "Bug",
        priority: "Low",
        startDate: "2026-12-10",
        endDate: "2026-12-01"
      })
    });
    assert.equal(badDates.status, 400);

    const missingUser = await fetch(`${baseUrl}/api/tasks`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        title: "T1",
        type: "Bug",
        priority: "Low",
        assignedToId: 999999
      })
    });
    assert.equal(missingUser.status, 400);
  });

  it("supports filtering, search, sorting, and stable pagination with capped limit", async () => {
    const alice = await registerAndLogin({ name: "Alice", email: "alice@example.com" });
    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${alice.token}`
    };

    const payloads = [
      { title: "Alpha Bug", description: "Login issue", type: "Bug", priority: "High", startDate: "2026-12-01" },
      { title: "Beta Feature", description: "Dashboard chart", type: "Feature", priority: "Medium", startDate: "2026-12-02" },
      { title: "Gamma Improvement", description: "Speed up login", type: "Improvement", priority: "Low", startDate: "2026-12-03" },
      { title: "Delta Bug", description: "CSS glitch", type: "Bug", priority: "Low", startDate: "2026-12-04" },
      { title: "Epsilon Feature", description: "Export CSV", type: "Feature", priority: "High", startDate: "2026-12-05" },
      { title: "Zeta Bug", description: "Token refresh", type: "Bug", priority: "Medium", startDate: "2026-12-06" }
    ];

    for (const p of payloads) {
      const res = await fetch(`${baseUrl}/api/tasks`, {
        method: "POST",
        headers,
        body: JSON.stringify(p)
      });
      assert.equal(res.status, 201);
    }

    // Search (case-insensitive) + type filter
    const searchRes = await fetch(`${baseUrl}/api/tasks?search=LOGIN&type=Bug`, {
      headers: { Authorization: `Bearer ${alice.token}` }
    });
    const searchData = await searchRes.json();
    assert.equal(searchData.total, 1);
    assert.equal(searchData.tasks[0].title, "Alpha Bug");

    // Date range filter
    const dateRes = await fetch(
      `${baseUrl}/api/tasks?startDate=2026-12-02&endDate=2026-12-04`,
      { headers: { Authorization: `Bearer ${alice.token}` } }
    );
    const dateData = await dateRes.json();
    assert.equal(dateData.total, 3);

    // Pagination across 3 pages (limit=2) with no duplicates or missing items
    const seenIds = new Set();
    for (let page = 1; page <= 3; page++) {
      const pageRes = await fetch(
        `${baseUrl}/api/tasks?page=${page}&limit=2&sortBy=startDate&order=asc`,
        { headers: { Authorization: `Bearer ${alice.token}` } }
      );
      const pageData = await pageRes.json();
      assert.equal(pageData.page, page);
      assert.equal(pageData.totalPages, 3);
      assert.equal(pageData.tasks.length, 2);
      for (const t of pageData.tasks) {
        seenIds.add(t.id);
      }
    }
    assert.equal(seenIds.size, 6);

    // Limit capped at 50 and invalid numbers fall back to defaults
    const cappedRes = await fetch(`${baseUrl}/api/tasks?page=abc&limit=999`, {
      headers: { Authorization: `Bearer ${alice.token}` }
    });
    const cappedData = await cappedRes.json();
    assert.equal(cappedData.page, 1);
    assert.equal(cappedData.tasks.length, 6);
  });

  it("markOverdueTasks marks only Pending tasks older than 24h", async () => {
    const alice = await registerAndLogin({ name: "Alice", email: "alice@example.com" });
    const now = new Date("2026-12-14T12:00:00.000Z");
    const oldDate = new Date(now.getTime() - 48 * 60 * 60 * 1000);
    const todayDate = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    const futureDate = new Date(now.getTime() + 48 * 60 * 60 * 1000);

    const oldPending = await prisma.task.create({
      data: {
        title: "Old Pending",
        description: "",
        type: "Bug",
        priority: "High",
        status: "Pending",
        endDate: oldDate,
        createdById: alice.user.id
      }
    });

    const dueToday = await prisma.task.create({
      data: {
        title: "Due Today",
        description: "",
        type: "Bug",
        priority: "Medium",
        status: "Pending",
        endDate: todayDate,
        createdById: alice.user.id
      }
    });

    const futureTask = await prisma.task.create({
      data: {
        title: "Future",
        description: "",
        type: "Feature",
        priority: "Low",
        status: "Pending",
        endDate: futureDate,
        createdById: alice.user.id
      }
    });

    const oldCompleted = await prisma.task.create({
      data: {
        title: "Old Completed",
        description: "",
        type: "Improvement",
        priority: "Low",
        status: "Completed",
        endDate: oldDate,
        completedAt: oldDate,
        completedById: alice.user.id,
        createdById: alice.user.id
      }
    });

    const count = await markOverdueTasks(now);
    assert.equal(count, 1);

    const refreshed = await prisma.task.findMany({ orderBy: { id: "asc" } });
    const byId = Object.fromEntries(refreshed.map((t) => [t.id, t.status]));
    assert.equal(byId[oldPending.id], "Overdue");
    assert.equal(byId[dueToday.id], "Pending");
    assert.equal(byId[futureTask.id], "Pending");
    assert.equal(byId[oldCompleted.id], "Completed");
  });
});
