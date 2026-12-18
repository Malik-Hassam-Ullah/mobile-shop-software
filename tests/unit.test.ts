import { credentials } from "../packages/contracts";
test("login normalization leaves password unchanged and rejects client privilege flags", () => {
  const fields = {
    branch: "*",
    role: "Owner",
    login: " Owner ",
    password: " a ",
  };
  expect(credentials.parse(fields)).toEqual({
    branch: "*",
    role: "Owner",
    login: "owner",
    password: " a ",
  });
  expect(credentials.safeParse({ ...fields, admin: true }).success).toBe(false);
});
