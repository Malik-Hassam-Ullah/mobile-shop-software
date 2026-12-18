import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { Prisma, PrismaClient } from "@prisma/client";
import { randomUUID, createHash } from "node:crypto";
import type { Action } from "../../../packages/contracts/retail";
type User = {
  id: string;
  orgId: string;
  role: { grants: string[] };
  branch: { id: string } | null;
};
type Tx = Prisma.TransactionClient;
const D = Prisma.Decimal;
type Money = Prisma.Decimal;
const zero = new D(0);
function requireThat(test: unknown, reason: string): asserts test {
  if (!test) throw new ConflictException(reason);
}
function permission(user: User, key: string) {
  if (!user.role.grants.includes(key)) throw new ForbiddenException();
}
export async function snapshot(db: PrismaClient, u: User) {
  permission(u, "retail.read");
  const orgId = u.orgId,
    branchId = u.branch?.id,
    grants = u.role.grants;
  const costs = grants.includes("cost.read"),
    finance = grants.includes("finance.read");
  return db.$transaction(
    async (tx) => {
      const products = await tx.product.findMany({
        where: { orgId },
        orderBy: { name: "asc" },
      });
      const stocks = await tx.stock.findMany({
        where: { orgId, branchId },
        select: { productId: true, branchId: true, qty: true, value: costs },
      });
      const targets = await tx.branch.findMany({
        where: { orgId, active: true },
        select: { id: true, name: true, code: true },
        orderBy: { code: "asc" },
      });
      const devices = await tx.device.findMany({
        where: { orgId, branchId },
        select: {
          id: true,
          productId: true,
          branchId: true,
          state: true,
          identifiers: { orderBy: { slot: "asc" }, select: { imei: true } },
        },
      });
      const shifts = await tx.shift.findMany({
        where: { orgId, branchId, ...(!finance ? { actor: u.id } : {}) },
        orderBy: { opened: "desc" },
      });
      const raw = await tx.trade.findMany({
        where: {
          orgId,
          ...(branchId
            ? { OR: [{ branchId }, { destination: branchId }] }
            : {}),
          ...(!costs
            ? { kind: { notIn: ["PURCHASE", "PAY", "EXPENSE"] } }
            : {}),
        },
        include: { lines: true },
        orderBy: { created: "desc" },
      });
      const users = await tx.user.findMany({
        where: { orgId, id: { in: [...new Set(raw.map((t) => t.actor))] } },
        select: { id: true, login: true },
      });
      const docs = raw.map((t) => {
        const hidden = !costs && ["DISPATCH", "RECEIVE"].includes(t.kind);
        return {
          ...t,
          total: hidden ? zero : t.total,
          actorName: users.find((a) => a.id === t.actor)?.login ?? "",
          lines: t.lines.map((l) => ({
            ...l,
            price: hidden ? zero : l.price,
            cost: costs ? l.cost : undefined,
          })),
        };
      });
      const lines = finance
        ? await tx.journalLine.findMany({
            where: { orgId, branchId },
            include: {
              accounts: true,
              journal: { select: { docNo: true, businessDate: true } },
            },
            orderBy: { journal: { postedAt: "desc" } },
          })
        : [];
      return {
        products,
        targets,
        grants,
        stocks,
        devices,
        docs,
        shifts: shifts.map((s) => ({ ...s, mine: s.actor === u.id })),
        ledger: lines.map((l) => ({
          branchId: l.branchId,
          number: l.journal.docNo,
          account: l.accounts.name,
          day: l.journal.businessDate,
          debit: l.debit,
          credit: l.credit,
        })),
      };
    },
    { isolationLevel: "RepeatableRead", timeout: 15000 },
  );
}
type Line = {
  productId: string;
  qty: number;
  deviceId?: string | null;
  price: Money;
  cost: Money;
};
async function move(
  tx: Tx,
  orgId: string,
  branchId: string,
  line: Line,
  inbound: boolean,
) {
  const { productId, qty, cost } = line;
  const where = { branchId_productId: { branchId, productId } };
  if (inbound)
    await tx.stock.upsert({
      where,
      create: { orgId, branchId, productId, qty, value: cost },
      update: { qty: { increment: qty }, value: { increment: cost } },
    });
  else {
    const result = await tx.stock.updateMany({
      where: {
        orgId,
        branchId,
        productId,
        qty: { gte: qty },
        value: { gte: cost },
      },
      data: { qty: { decrement: qty }, value: { decrement: cost } },
    });
    requireThat(result.count === 1, "Not enough stock.");
  }
}
export async function post(
  db: PrismaClient,
  u: User,
  a: Action,
  id: string,
  requestId: string,
) {
  const { orgId, id: actor } = u,
    { branchId, kind } = a;
  permission(u, "post." + kind);
  if (u.branch && u.branch.id !== branchId) throw new ForbiddenException();
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(a))
    .digest("hex");
  try {
    return await db.$transaction(
      async (tx) => {
        // Retail writers take the same organization row before reading stock or outstanding balances.
        await tx.$queryRaw`SELECT id FROM organizations WHERE id=${orgId}::uuid FOR UPDATE`;
        const branch = await tx.branch.findFirst({
          where: { orgId, id: branchId, active: true },
        });
        if (!branch) throw new NotFoundException();
        const previous = await tx.command.findUnique({ where: { id } });
        if (previous) {
          requireThat(
            previous.orgId === orgId &&
              previous.actor === actor &&
              previous.fingerprint === fingerprint,
            "This retry key belongs to a different request.",
          );
          return { id: previous.result };
        }
        const done = async (result: string) => {
          await tx.command.create({
            data: { id, orgId, branchId, actor, kind, fingerprint, result },
          });
          await tx.audit.create({
            data: {
              orgId,
              actor,
              requestId,
              action: [kind, branch.code, result].join(":"),
            },
          });
          return { id: result };
        };
        if (a.kind === "PRODUCT") {
          const {
            name,
            sku,
            brand,
            category,
            price,
            barcode,
            serial,
            reorder,
          } = a;
          const codes = [sku, ...(barcode ? [barcode] : [])];
          requireThat(
            !(await tx.product.findFirst({
              where: {
                orgId,
                OR: [{ sku: { in: codes } }, { barcode: { in: codes } }],
              },
            })),
            "SKU or barcode already exists.",
          );
          const product = await tx.product.create({
            data: {
              orgId,
              name,
              sku,
              brand,
              category,
              price,
              barcode,
              serial,
              reorder,
            },
          });
          return done(product.id);
        }
        const shift = await tx.shift.findFirst({
          where: { orgId, branchId, closed: null },
        });
        if (a.kind === "OPEN") {
          requireThat(!shift, "This register already has an open shift.");
          const created = await tx.shift.create({
            data: {
              orgId,
              branchId,
              actor,
              opening: a.amount,
              expected: a.amount,
            },
          });
          return done(created.id);
        }
        if (a.kind === "CLOSE") {
          requireThat(
            shift && shift.id === a.shiftId && shift.actor === actor,
            "Open your own shift first.",
          );
          requireThat(
            shift.expected.equals(a.amount),
            "Cash variance needs review. Shift remains open.",
          );
          await tx.shift.update({
            where: { id: shift.id },
            data: { actual: a.amount, closed: new Date() },
          });
          return done(shift.id);
        }
        const businessDate = new Date(
          new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Karachi" }).format(
            new Date(),
          ),
        );
        const periods = await tx.financialPeriod.findMany({
          where: {
            orgId,
            firstDay: { lte: businessDate },
            lastDay: { gte: businessDate },
          },
        });
        requireThat(
          periods.length === 1 && !periods[0].locked,
          "No unique open accounting period.",
        );
        const lines: Line[] = [];
        let total = zero,
          cash = zero,
          party: string | undefined,
          note: string | undefined,
          reference: string | undefined,
          destination: string | undefined;
        const entries: { code: string; amount: Money; branchId: string }[] = [];
        function entry(code: string, amount: Money, location = branchId) {
          if (!amount.isZero())
            entries.push({ code, amount, branchId: location });
        }
        if (a.kind === "PURCHASE") {
          const product = await tx.product.findFirst({
            where: { orgId, id: a.productId },
          });
          requireThat(product, "Unknown product.");
          requireThat(
            product.serial
              ? a.qty === 1 && a.imeis.length > 0
              : a.imeis.length === 0,
            "Enter one phone per receipt with its IMEI, or accessories without IMEIs.",
          );
          const unit = new D(a.cost);
          total = unit.mul(a.qty);
          party = a.party;
          reference = a.reference;
          cash = new D(a.cash).neg();
          requireThat(cash.abs().lte(total), "Payment exceeds bill.");
          const deviceId = product.serial
            ? (
                await tx.device.create({
                  data: {
                    orgId,
                    branchId,
                    productId: a.productId,
                    state: "AVAILABLE",
                    cost: unit,
                    identifiers: {
                      create: a.imeis.map((imei, i) => ({ imei, slot: i + 1 })),
                    },
                  },
                })
              ).id
            : undefined;
          const line = {
            productId: a.productId,
            deviceId,
            qty: a.qty,
            price: unit,
            cost: total,
          };
          await move(tx, orgId, branchId, line, true);
          lines.push(line);
          entry("110", total);
          entry("200", total.add(cash).neg());
        } else if (a.kind === "SALE" || a.kind === "DISPATCH") {
          const sale = a.kind === "SALE";
          if (a.kind === "DISPATCH") {
            requireThat(
              a.destination !== branchId &&
                (await tx.branch.findFirst({
                  where: { orgId, id: a.destination, active: true },
                })),
              "Choose another active destination.",
            );
            destination = a.destination;
          } else {
            requireThat(
              shift && shift.actor === actor && shift.id === a.shiftId,
              "Open your register before checkout.",
            );
            cash = new D(a.cash);
            party = a.party;
          }
          for (const item of a.kind === "SALE" ? a.items : [a.item]) {
            const { qty, productId, deviceId } = item;
            const p = await tx.product.findFirst({
              where: { orgId, id: productId },
            });
            const stock = await tx.stock.findFirst({
              where: { orgId, branchId, productId },
            });
            requireThat(
              p && stock && stock.qty >= qty,
              "Not enough stock at this branch.",
            );
            requireThat(
              p.serial ? !!deviceId && qty === 1 : !deviceId,
              "Select the correct phone or quantity.",
            );
            if ("price" in item)
              requireThat(
                p.price.eq(String(item.price)),
                "Price changed. Review the cart.",
              );
            let cost = stock.value.mul(qty).div(stock.qty).toDecimalPlaces(2);
            if (deviceId) {
              const where = {
                id: deviceId,
                orgId,
                productId,
                branchId,
                state: "AVAILABLE",
              };
              const device = await tx.device.findFirst({ where });
              requireThat(device, "This phone is unavailable.");
              cost = device.cost;
              await tx.device.update({
                where: { id: deviceId },
                data: { state: sale ? "SOLD" : "TRANSIT" },
              });
            }
            const subtotal = p.price.mul(qty);
            if (sale)
              requireThat(subtotal.gte(cost), "Sale requires price approval.");
            const line = { qty, productId, deviceId, price: p.price, cost };
            await move(tx, orgId, branchId, line, false);
            lines.push(line);
            total = total.add(sale ? subtotal : cost);
            entry("110", cost.neg());
            entry(sale ? "500" : "115", cost);
          }
          if (sale) {
            requireThat(
              cash.lte(total),
              "Apply only the invoice total. Return any change.",
            );
            requireThat(
              cash.eq(total) ||
                (party && u.role.grants.includes("finance.read")),
              "Credit requires a named customer and finance access.",
            );
            entry("120", total.sub(cash));
            entry("400", total.neg());
          }
        } else if (a.kind === "EXPENSE") {
          total = new D(a.amount);
          cash = total.neg();
          note = a.note;
          entry("600", total);
        } else {
          const source = await tx.trade.findFirst({
            where: {
              id: a.original,
              orgId,
              ...(a.kind === "RECEIVE"
                ? { destination: branchId }
                : { branchId }),
            },
            include: { lines: true },
          });
          requireThat(source, "Original document unavailable.");
          const related = await tx.trade.findMany({
            where: { orgId, original: source.id },
          });
          party = source.party ?? undefined;
          if (a.kind === "RECEIVE") {
            requireThat(
              source.kind === "DISPATCH" && !related.length,
              "Shipment already received or invalid.",
            );
            total = source.total;
            for (const row of source.lines) {
              const { qty, productId, deviceId, price, cost } = row;
              if (deviceId) {
                requireThat(a.imei, "Scan the incoming IMEI.");
                const d = await tx.device.findFirst({
                  where: {
                    orgId,
                    branchId: source.branchId,
                    id: deviceId,
                    state: "TRANSIT",
                    identifiers: { some: { imei: a.imei } },
                  },
                });
                requireThat(d, "IMEI does not match this shipment.");
                await tx.device.update({
                  where: { id: deviceId },
                  data: { state: "AVAILABLE", branchId },
                });
              }
              const line = { qty, productId, deviceId, price, cost };
              await move(tx, orgId, branchId, line, true);
              lines.push(line);
            }
            entry("115", total.neg(), source.branchId);
            entry("110", total);
          } else {
            requireThat(
              !related.some((r) => r.kind === "RETURN"),
              "Invoice already returned.",
            );
            const settled = related.reduce(
              (n, r) => n.plus(r.total),
              source.cash.abs(),
            );
            const outstanding = source.total.minus(settled);
            if (a.kind === "RETURN") {
              requireThat(
                source.kind === "SALE",
                "Only posted sales can be returned.",
              );
              total = source.total;
              cash = settled.neg();
              note = a.note;
              entry("410", total);
              entry("120", outstanding.neg());
              for (const row of source.lines) {
                const { qty, productId, deviceId, price, cost } = row;
                if (deviceId) {
                  const changed = await tx.device.updateMany({
                    where: { id: deviceId, branchId, orgId, state: "SOLD" },
                    data: { state: "AVAILABLE" },
                  });
                  requireThat(
                    changed.count === 1,
                    "Device is not eligible for return.",
                  );
                }
                const line = { qty, productId, deviceId, price, cost };
                await move(tx, orgId, branchId, line, true);
                lines.push(line);
                entry("110", cost);
                entry("500", cost.neg());
              }
            } else {
              const collect = a.kind === "COLLECT";
              total = new D(a.amount);
              requireThat(
                source.kind === (collect ? "SALE" : "PURCHASE") &&
                  outstanding.gte(total),
                "Payment exceeds outstanding or wrong invoice.",
              );
              cash = collect ? total : total.neg();
              entry(collect ? "120" : "200", cash.neg());
            }
          }
        }
        requireThat(total.gt(0), "Invalid total.");
        entry("100", cash);
        if (!cash.isZero()) {
          requireThat(
            shift && shift.actor === actor,
            "Open your own register first.",
          );
          requireThat(
            shift.expected.plus(cash).gte(0),
            "Not enough cash in the drawer.",
          );
          await tx.shift.update({
            where: { id: shift.id },
            data: { expected: { increment: cash } },
          });
        }
        const series = kind + "-" + businessDate.getUTCFullYear();
        const counter = await tx.counter.upsert({
          where: { branchId_series: { branchId, series } },
          create: { branchId, series, value: 1 },
          update: { value: { increment: 1 } },
        });
        const number = [
          branch.code,
          series,
          String(counter.value).padStart(5, "0"),
        ].join("-");
        const result = randomUUID();
        await tx.trade.create({
          data: {
            id: result,
            orgId,
            branchId,
            actor,
            number,
            kind,
            day: businessDate,
            party,
            note,
            reference,
            destination,
            original: "original" in a ? a.original : null,
            shiftId: !cash.isZero() || kind === "SALE" ? shift?.id : null,
            total,
            cash,
            lines: { create: lines },
          },
        });
        const accounts = await tx.ledgerAccount.findMany({
          where: { orgId, postable: true },
        });
        const journal = randomUUID();
        await tx.journalEntry.create({
          data: {
            id: journal,
            orgId,
            actor,
            periodId: periods[0].id,
            docNo: number,
            sourceId: result,
            event: kind,
            businessDate,
          },
        });
        await tx.journalLine.createMany({
          data: entries.map((e) => {
            const account = accounts.find((ac) => ac.code === e.code);
            requireThat(account, "Missing posting account.");
            return {
              orgId,
              id: randomUUID(),
              branchId: e.branchId,
              accountId: account.id,
              entryId: journal,
              debit: e.amount.gt(0) ? e.amount : zero,
              credit: e.amount.lt(0) ? e.amount.neg() : zero,
            };
          }),
        });
        return done(result);
      },
      { timeout: 15000, maxWait: 10000 },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      throw new ConflictException(
        "Duplicate SKU, IMEI, document or supplier invoice.",
      );
    throw error;
  }
}
