import "dotenv/config";
import { readFileSync } from "node:fs";
import { hash } from "argon2";
import { connect } from "../packages/database/db";
import { seed, addDemoEmails } from "../packages/database/demo";
async function prepare() {
  const url = new URL(process.env.TEST_DATABASE_URL!);
  if (
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.pathname !== "/erp_test" ||
    url.search
  )
    throw Error("Expected isolated local erp_test");
  const password = readFileSync(".local/demo.txt", "utf8").split(
    "Password ",
  )[1];
  const db = connect(url.href);
  try {
    if (!(await db.organization.count())) await seed(db, password);
    if (
      (await db.organization.findMany()).map((x) => x.name).join() !==
      "Demo Mobile Retail"
    )
      throw Error("Unexpected test tenant");
    await addDemoEmails(db);
    await db.user.updateMany({
      where: { login: { in: ["owner", "b01"] } },
      data: { passwordHash: await hash(password) },
    });
  } finally {
    await db.$disconnect();
  }
}
void prepare();
