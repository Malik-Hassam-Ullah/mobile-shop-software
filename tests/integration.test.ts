import "dotenv/config";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import request from "supertest";
import { createApp } from "../apps/api/src/app";
import { connect } from "../packages/database/db";
import { seed, addDemoEmails } from "../packages/database/demo";
import type { INestApplication } from "@nestjs/common";
import { hash } from "argon2";
const url = new URL(process.env.TEST_DATABASE_URL!);
if (
  url.pathname !== "/erp_test" ||
  !["localhost", "127.0.0.1"].includes(url.hostname) ||
  url.search ||
  process.env.NODE_ENV !== "test"
)
  throw Error("Requires isolated erp_test");
const db = connect(url.href);
let app: INestApplication;
const password = randomBytes(24).toString("hex");
const origin = "http://127.0.0.1:5173";
beforeAll(async () => {
  process.env.APP_ORIGIN = origin;
  execFileSync(
    process.execPath,
    [require.resolve("prisma/build/index.js"), "migrate", "deploy"],
    { env: { ...process.env, DATABASE_URL: url.href } },
  );
  if (!(await db.organization.count())) await seed(db, password);
  else {
    if (
      (await db.organization.findMany()).map((x) => x.name).join() !==
      "Demo Mobile Retail"
    )
      throw Error("Unexpected test tenant");
    await db.user.updateMany({
      where: { login: { in: ["owner", "b01", "b02"] } },
      data: { passwordHash: await hash(password), active: true },
    });
  }
  await addDemoEmails(db);
  app = await createApp(db);
  await app.init();
}, 90000);
afterAll(async () => {
  await app?.close();
  await db.$disconnect();
});
const client = () =>
  request.agent(app.getHttpServer()).set("Origin", origin).set("X-ERP", "1");
const base = "/api/v1";
test("health and request protection", async () => {
  await client()
    .get(base + "/health/ready")
    .expect(200);
  await request(app.getHttpServer())
    .post(base + "/auth/login")
    .send({})
    .expect(403);
  await client()
    .post(base + "/auth/login")
    .send({ branch: "*", role: "Owner", login: "owner", password: "incorrect" })
    .expect(401);
  await client()
    .get(base + "/branches")
    .expect(401);
});
test("owner sees ten, managers only assigned rows, no cross-branch ID or filter access", async () => {
  const owner = client();
  await owner
    .post(base + "/auth/login")
    .send({ branch: "*", role: "Owner", login: "owner", password })
    .expect(201);
  const {
    body: { data },
  } = await owner.get(base + "/branches").expect(200);
  expect(data).toHaveLength(10);
  for (const i of [0, 1]) {
    const user = client(),
      login = data[i].code.toLowerCase();
    await user
      .post(base + "/auth/login")
      .send({ branch: data[i].code, role: "Manager", login, password })
      .expect(201);
    expect((await user.get(base + "/branches").expect(200)).body.data).toEqual([
      data[i],
    ]);
    await user.get(base + "/branches/" + data[i].id).expect(200);
    await user.get(base + "/branches/" + data[1 - i].id).expect(404);
    expect(
      (await user.get(base + "/branches?branchId=" + data[1 - i].id)).body.data,
    ).toEqual([]);
    await user
      .post(base + "/auth/refresh")
      .send({})
      .expect(201);
    await db.user.update({ where: { login }, data: { active: false } });
    try {
      await user.get(base + "/auth/me").expect(401);
    } finally {
      await db.user.update({ where: { login }, data: { active: true } });
    }
    await user
      .post(base + "/auth/logout")
      .send({})
      .expect(201);
    await user.get(base + "/auth/me").expect(401);
  }
}, 20000);

test("replayed refresh token fails and live role changes apply to the current session", async () => {
  const agent = client();
  const login = await agent
    .post(base + "/auth/login")
    .send({ branch: "B01", role: "Manager", login: "b01", password })
    .expect(201);
  const previous = (login.headers["set-cookie"] as unknown as string[])
    .map((value) => value.split(";")[0])
    .join("; ");
  await agent
    .post(base + "/auth/refresh")
    .send({})
    .expect(201);
  await client()
    .set("Cookie", previous)
    .post(base + "/auth/refresh")
    .send({})
    .expect(401);
  await client()
    .set("Cookie", previous)
    .get(base + "/auth/me")
    .expect(401);
  const { role } = await db.user.findUniqueOrThrow({
    where: { login: "b01" },
    include: { role: true },
  });
  await db.role.update({ where: { id: role.id }, data: { grants: [] } });
  try {
    await agent.get(base + "/branches").expect(403);
  } finally {
    await db.role.update({
      where: { id: role.id },
      data: { grants: role.grants },
    });
  }
  await agent.get(base + "/branches").expect(200);
  await agent
    .post(base + "/auth/logout")
    .send({})
    .expect(201);
}, 15000);

test("login options reveal only names and codes, wrong context is rejected", async () => {
  const { body } = await client()
    .get(base + "/auth/options")
    .expect(200);
  expect(body.branches[0]).toEqual({ code: "B01", name: "Demo Shop 1" });
  expect(body.roles).toEqual(["Manager", "Owner"]);
  for (const [branch, role] of [
    ["B02", "Manager"],
    ["*", "Manager"],
    ["B01", "Owner"],
  ]) {
    await client()
      .post(base + "/auth/login")
      .send({ branch, role, login: "b01", password })
      .expect(401);
  }
  await client()
    .post(base + "/auth/login")
    .send({ login: "owner", password })
    .expect(422);
});
test("selected branch restricts even owner after refresh and filter changes", async () => {
  const owner = client();
  await owner
    .post(base + "/auth/login")
    .send({
      branch: "B02",
      role: "Owner",
      login: "OWNER@demo.example",
      password,
    })
    .expect(201);
  await owner
    .post(base + "/auth/refresh")
    .send({})
    .expect(201);
  expect((await owner.get(base + "/auth/me")).body.branch).toBe("B02");
  const listed = (await owner.get(base + "/branches").expect(200)).body.data;
  expect(listed.map((b: { code: string }) => b.code)).toEqual(["B02"]);
  const other = await db.branch.findFirstOrThrow({ where: { code: "B01" } });
  await owner.get(base + "/branches/" + other.id).expect(404);
  expect(
    (await owner.get(base + "/branches?branchId=" + other.id)).body.data,
  ).toEqual([]);
});
