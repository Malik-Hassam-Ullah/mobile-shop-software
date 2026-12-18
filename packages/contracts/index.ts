import { z } from "zod";
export const credentials = z.strictObject({
  login: z.string().trim().min(1).max(128).toLowerCase(),
  password: z.string().min(1).max(256),
  branch: z.string().trim().min(1).max(64),
  role: z.string().trim().min(1).max(128),
});
export type LoginOptions = {
  branches: { code: string; name: string }[];
  roles: string[];
};
export type Identity = {
  forceChange: boolean;
  login: string;
  role: string;
  admin: boolean;
  branch: string | null;
};
export type BranchInfo = {
  id: string;
  code: string;
  name: string;
  address: string;
  active: boolean;
  locations: { code: string }[];
};
