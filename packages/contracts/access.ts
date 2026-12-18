import { z } from "zod";
const name = z.string().trim().min(1).max(120);
const password = z.string().min(12).max(128);
export const changePassword = z.strictObject({
  current: z.string().min(1).max(256),
  password,
});
export const accessAction = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("BRANCH"),
    name,
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z][A-Z0-9]{1,9}$/),
    address: z.string().trim().min(1).max(200),
  }),
  z.strictObject({
    kind: z.literal("MANAGER"),
    login: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9._-]{3,64}$/),
    email: z.email().toLowerCase().optional(),
    password,
    branchId: z.uuid(),
  }),
  z.strictObject({
    kind: z.literal("ACCESS"),
    id: z.uuid(),
    active: z.boolean(),
  }),
  z.strictObject({ kind: z.literal("REVOKE"), id: z.uuid() }),
]);
export type AccountData = {
  users: {
    id: string;
    login: string;
    role: string;
    branches: string;
    active: boolean;
  }[];
  events: { created: string; action: string; login: string }[];
  sessions: {
    id: string;
    login: string;
    until: string;
    branch: string;
    current: boolean;
  }[];
  admin: boolean;
};
