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

test("posted receipts, checkout races, balances, returns, transfers and cash close", async () => {
  const owner = client(),
    manager = client();
  await owner
    .post(base + "/auth/login")
    .send({ login: "owner", password, role: "Owner", branch: "*" })
    .expect(201);
  await manager
    .post(base + "/auth/login")
    .send({ login: "b01", password, role: "Manager", branch: "B01" })
    .expect(201);
  const [one, two] = await db.branch.findMany({ orderBy: { code: "asc" } });
  const branchId = one.id,
    unique = randomBytes(6).toString("hex");
  const url = base + "/retail";
  const send = (data: object, key = crypto.randomUUID(), agent = owner) =>
    agent
      .post(url)
      .set("Idempotency-Key", key)
      .send({ branchId, ...data });
  const ok = async (data: object) => {
    const r = await send(data);
    if (r.status !== 201) throw Error(JSON.stringify(r.body));
    return r.body.id as string;
  };
  const create = {
    kind: "PRODUCT",
    sku: unique,
    name: "Fixture",
    brand: "Test",
    category: "Mobile",
    price: "150.00",
    serial: true,
    reorder: 1,
  };
  await send(create, crypto.randomUUID(), manager).expect(403);
  await send(
    { kind: "OPEN", amount: "0", branchId: two.id },
    crypto.randomUUID(),
    manager,
  ).expect(403);
  const phone = await ok(create);
  await send(create).expect(409);
  const accessory = await ok({
    ...create,
    serial: false,
    sku: unique + "A",
    price: "15",
  });
  const imei = "00" + Date.now();
  const buy = {
    kind: "PURCHASE",
    productId: phone,
    qty: 1,
    cost: "100",
    party: "Fixture",
    reference: unique,
    cash: "0",
    imeis: [imei, "01" + imei.slice(2)],
  };
  const bill = await ok(buy);
  await send({
    ...buy,
    reference: unique + "A",
    imeis: ["02" + imei.slice(2), imei],
  }).expect(409);
  await ok({
    ...buy,
    productId: accessory,
    qty: 5,
    cost: "10.01",
    reference: unique + "B",
    imeis: [],
  });
  const device = await db.device.findFirstOrThrow({
    where: { productId: phone },
  });
  const shiftId =
    (await db.shift.findFirst({ where: { branchId, closed: null } }))?.id ??
    (await ok({ kind: "OPEN", amount: "500" }));
  const cart = {
    kind: "SALE",
    shiftId,
    party: "Fixture customer",
    cash: "150",
    items: [
      { productId: accessory, qty: 2, price: "15" },
      { productId: phone, deviceId: device.id, qty: 1, price: "150" },
    ],
  };
  const k1 = crypto.randomUUID(),
    k2 = crypto.randomUUID();
  const attempts = await Promise.all([send(cart, k1), send(cart, k2)]);
  expect(attempts.map((a) => a.status).sort()).toEqual([201, 409]);
  const winner = attempts.findIndex((a) => a.status === 201);
  const original = attempts[winner].body.id;
  const key = winner === 0 ? k1 : k2;
  expect((await send(cart, key).expect(201)).body.id).toBe(original);
  await send({ ...cart, cash: "120" }, key).expect(409);
  expect(
    (await db.stock.findFirstOrThrow({ where: { productId: accessory } })).qty,
  ).toBe(3);
  await ok({ kind: "COLLECT", amount: "30", original });
  await send({ kind: "COLLECT", amount: "1", original }).expect(409);
  await ok({ kind: "PAY", amount: "50", original: bill });
  await ok({ kind: "EXPENSE", amount: "5", note: "Delivery" });
  await ok({ kind: "RETURN", note: "Inspected", inspected: true, original });
  await send({
    kind: "RETURN",
    note: "Duplicate",
    inspected: true,
    original,
  }).expect(409);
  const transfer = await ok({
    kind: "DISPATCH",
    destination: two.id,
    item: { productId: phone, qty: 1, deviceId: device.id },
  });
  const receive = {
    kind: "RECEIVE",
    original: transfer,
    branchId: two.id,
    imei,
  };
  await send({ ...receive, imei: "000000000000000" }).expect(409);
  await ok(receive);
  await send(receive).expect(409);
  const own = (await manager.get(url).expect(200)).body;
  expect(own.ledger).toHaveLength(0);
  expect(own.docs.some((d: { kind: string }) => d.kind === "PURCHASE")).toBe(
    false,
  );
  expect(own.devices.some((d: { id: string }) => d.id === device.id)).toBe(
    false,
  );
  const snapshot = (await owner.get(url).expect(200)).body;
  expect(
    snapshot.docs.find((d: { id: string }) => d.id === original).total,
  ).toBe("180");
  const shift = await db.shift.findUniqueOrThrow({ where: { id: shiftId } });
  expect(shift.expected.toFixed(2)).toBe("445.00");
  await send({ kind: "CLOSE", amount: "0", shiftId }).expect(409);
  await ok({ kind: "CLOSE", amount: "445", shiftId });
  const sums = await db.journalLine.aggregate({
    _sum: { credit: true, debit: true },
  });
  expect(sums._sum.credit?.equals(sums._sum.debit!)).toBe(true);
}, 45000);

test("provisioned manager must rotate password, cannot administer users, and loses access on revocation", async () => {
  const service = await createApp(db);
  await service.init();
  const actor = () =>
    request
      .agent(service.getHttpServer())
      .set("Origin", origin)
      .set("X-ERP", "1");
  try {
    const admin = actor(),
      staff = actor();
    const login = "staff" + randomBytes(7).toString("hex");
    const temporary = randomBytes(18).toString("hex");
    const branch = await db.branch.findFirstOrThrow({ where: { code: "B02" } });
    await admin
      .post(base + "/auth/login")
      .send({ login: "owner", password, role: "Owner", branch: "*" })
      .expect(201);
    const account = await admin
      .post(base + "/access")
      .send({
        kind: "MANAGER",
        branchId: branch.id,
        login,
        password: temporary,
      })
      .expect(201);
    const credentials = {
      login,
      password: temporary,
      branch: "B02",
      role: "Manager",
    };
    await staff
      .post(base + "/auth/login")
      .send(credentials)
      .expect(201);
    expect((await staff.get(base + "/auth/me")).body.forceChange).toBe(true);
    await staff.get(base + "/retail").expect(403);
    await staff
      .post(base + "/auth/password")
      .send({ current: temporary, password })
      .expect(201);
    await staff.get(base + "/auth/me").expect(401);
    await staff
      .post(base + "/auth/login")
      .send(credentials)
      .expect(401);
    await staff
      .post(base + "/auth/login")
      .send({ ...credentials, password })
      .expect(201);
    await staff
      .post(base + "/access")
      .send({ kind: "BRANCH", name: "X", address: "Street", code: "X1" })
      .expect(403);
    const profile = (await staff.get(base + "/access").expect(200)).body;
    expect(profile.users).toEqual([]);
    expect(profile.events).toEqual([]);
    await admin
      .post(base + "/access")
      .send({ kind: "REVOKE", id: profile.sessions[0].id })
      .expect(201);
    await staff.get(base + "/retail").expect(401);
    await admin
      .post(base + "/access")
      .send({ kind: "ACCESS", id: account.body.id, active: false })
      .expect(201);
    await staff
      .post(base + "/auth/login")
      .send({ ...credentials, password })
      .expect(401);
  } finally {
    await service.close();
  }
}, 30000);
