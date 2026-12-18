import { z } from "zod";
const amount = z.string().regex(/^(0|[1-9]\d{0,10})(\.\d{1,2})?$/);
const positive = amount.refine((v) => /[1-9]/.test(v));
const text = z.string().trim().min(1).max(100);
const qty = z.number().int().positive().max(9999);
const productId = z.uuid();
const branchId = z.uuid();
const original = z.uuid();
const imei = z.string().regex(/^\d{15}$/);
const pick = z.strictObject({ productId, qty, deviceId: z.uuid().optional() });
export const command = z.discriminatedUnion("kind", [
  z.strictObject({
    branchId,
    kind: z.literal("PRODUCT"),
    sku: text.toUpperCase(),
    name: text,
    category: text,
    brand: text,
    serial: z.boolean(),
    barcode: text.toUpperCase().optional(),
    price: positive,
    reorder: z.number().int().min(0).max(99999),
  }),
  z.strictObject({ branchId, kind: z.literal("OPEN"), amount }),
  z.strictObject({
    branchId,
    kind: z.literal("CLOSE"),
    amount,
    shiftId: z.uuid(),
  }),
  z.strictObject({
    branchId,
    kind: z.literal("PURCHASE"),
    productId,
    qty,
    cost: positive,
    party: text,
    reference: text,
    imeis: z.array(imei).max(2),
    cash: amount,
  }),
  z.strictObject({
    branchId,
    kind: z.literal("SALE"),
    items: z
      .array(pick.extend({ price: positive }))
      .min(1)
      .max(100),
    cash: amount,
    party: text.optional(),
    shiftId: z.uuid(),
  }),
  z.strictObject({
    branchId,
    kind: z.literal("RETURN"),
    original,
    note: text,
    inspected: z.literal(true),
  }),
  z.strictObject({
    branchId,
    kind: z.literal("COLLECT"),
    original,
    amount: positive,
  }),
  z.strictObject({
    branchId,
    kind: z.literal("PAY"),
    original,
    amount: positive,
  }),
  z.strictObject({
    branchId,
    kind: z.literal("EXPENSE"),
    note: text,
    amount: positive,
  }),
  z.strictObject({
    branchId,
    kind: z.literal("DISPATCH"),
    destination: z.uuid(),
    item: pick,
  }),
  z.strictObject({
    branchId,
    kind: z.literal("RECEIVE"),
    original,
    imei: imei.optional(),
  }),
]);
export type Action = z.infer<typeof command>;
export type Product = {
  id: string;
  sku: string;
  name: string;
  category: string;
  brand: string;
  price: string;
  barcode: string | null;
  serial: boolean;
  reorder: number;
};
export type Item = {
  productId: string;
  deviceId: string | null;
  qty: number;
  price: string;
  cost?: string;
};
export type Doc = {
  id: string;
  branchId: string;
  number: string;
  kind: string;
  created: string;
  party: string | null;
  note: string | null;
  reference: string | null;
  original: string | null;
  destination: string | null;
  total: string;
  cash: string;
  lines: Item[];
  actorName: string;
};
export type Snapshot = {
  grants: string[];
  products: Product[];
  stocks: {
    branchId: string;
    productId: string;
    qty: number;
    value?: string;
  }[];
  devices: {
    id: string;
    productId: string;
    branchId: string;
    state: string;
    identifiers: { imei: string }[];
  }[];
  docs: Doc[];
  targets: { id: string; code: string; name: string }[];
  shifts: {
    id: string;
    branchId: string;
    opened: string;
    closed: string | null;
    opening: string;
    expected: string;
    actual: string | null;
    mine: boolean;
  }[];
  ledger: {
    branchId: string;
    number: string;
    account: string;
    debit: string;
    credit: string;
    day: string;
  }[];
};
