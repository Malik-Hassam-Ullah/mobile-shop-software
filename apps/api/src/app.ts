import "reflect-metadata";
import { post, snapshot } from "./retail";
import { command } from "../../../packages/contracts/retail";
import {
  Module,
  Controller,
  Get,
  Post,
  Body,
  Inject,
  Req,
  Res,
  Param,
  UnauthorizedException,
  NotFoundException,
  ForbiddenException,
  HttpException,
  Query,
  ServiceUnavailableException,
} from "@nestjs/common";
import { NestFactory, APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule, Throttle } from "@nestjs/throttler";
import { SwaggerModule, DocumentBuilder, ApiBody } from "@nestjs/swagger";
import type { Request, Response, NextFunction } from "express";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { z, ZodError } from "zod";
import { verify, hash } from "argon2";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { connect } from "../../../packages/database/db";
import {
  credentials,
  Identity,
  LoginOptions,
} from "../../../packages/contracts";
import {
  accessAction,
  changePassword,
  AccountData,
} from "../../../packages/contracts/access";
import { ConflictException } from "@nestjs/common";
import { Prisma } from "@prisma/client";

const digest = (key: string) => createHash("sha256").update(key).digest("hex");
const throttle = { default: { limit: 12, ttl: 60000 } };
const token = () => randomBytes(32).toString("hex");
const dummy = hash(token());
const accessMs = 900000;
const refreshMs = 8 * 3600000;
const cookie = { sameSite: "strict" as const, httpOnly: true, path: "/api/v1" };
function issue() {
  const access = token(),
    refresh = token();
  return {
    data: {
      access: digest(access),
      refresh: digest(refresh),
      expires: new Date(Date.now() + accessMs),
    },
    send(res: Response) {
      res.cookie("sid", access, { ...cookie, maxAge: accessMs });
      res.cookie("rid", refresh, {
        ...cookie,
        path: "/api/v1/auth",
        maxAge: refreshMs,
      });
    },
  };
}
function audit(
  req: Request,
  action: string,
  user?: { id: string; orgId: string },
) {
  return {
    requestId: req.res!.locals.id as string,
    action,
    orgId: user?.orgId,
    actor: user?.id,
  };
}
@Controller()
class Portal {
  constructor(@Inject("DB") private db: ReturnType<typeof connect>) {}
  @Get("health/live") live() {
    return { ok: true };
  }
  @Get("health/ready") async ready() {
    try {
      await this.db.organization.findFirst({ select: { id: true } });
      return { ok: true };
    } catch {
      throw new ServiceUnavailableException();
    }
  }
  @Get("auth/options")
  async options(): Promise<LoginOptions> {
    const [branches, roles] = await this.db.$transaction([
      this.db.branch.findMany({
        where: { active: true },
        select: { code: true, name: true },
        orderBy: { code: "asc" },
      }),
      this.db.role.findMany({
        select: { name: true },
        orderBy: { name: "asc" },
      }),
    ]);
    return { branches, roles: roles.map((r) => r.name) };
  }
  @Throttle(throttle)
  @Post("auth/login")
  @ApiBody({
    schema: {
      type: "object",
      required: ["branch", "role", "login", "password"],
      properties: {
        branch: {
          type: "string",
          description: "Branch code or * for company access",
        },
        role: { type: "string" },
        login: { type: "string" },
        password: { type: "string", format: "password" },
      },
    },
  })
  async login(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Body() body: unknown,
  ) {
    const { login, password, branch, role } = credentials.parse(body);
    const user = await this.db.user.findUnique({
      where: login.includes("@") ? { email: login } : { login },
      include: { role: true },
    });
    const valid = await verify(user?.passwordHash ?? (await dummy), password);
    const all = user?.role.grants.includes("branches.all");
    const selected =
      user && branch !== "*"
        ? await this.db.branch.findFirst({
            where: {
              orgId: user.orgId,
              code: branch,
              active: true,
              ...(all ? {} : { members: { some: { userId: user.id } } }),
            },
            select: { id: true },
          })
        : null;
    if (
      !valid ||
      !user?.active ||
      user.role.name !== role ||
      !(branch === "*" ? all : selected)
    ) {
      await this.db.audit.create({
        data: audit(req, "login.failed", user ?? undefined),
      });
      throw new UnauthorizedException();
    }
    const pair = issue();
    await this.db.$transaction([
      this.db.session.create({
        data: {
          userId: user.id,
          roleId: user.roleId,
          branchId: selected?.id,
          ...pair.data,
          until: new Date(Date.now() + refreshMs),
        },
      }),
      this.db.audit.create({ data: audit(req, "login", user) }),
    ]);
    pair.send(res);
    return { ok: true };
  }
  @Throttle(throttle)
  @Post("auth/refresh")
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const pair = issue();
    const refresh = digest(req.cookies.rid || "");
    await this.checkContext({ refresh });
    const result = await this.db.session.updateMany({
      where: {
        refresh,
        revoked: false,
        user: { active: true },
        until: { gt: new Date() },
      },
      data: pair.data,
    });
    if (!result.count) throw new UnauthorizedException();
    pair.send(res);
    return { ok: true };
  }
  @Post("auth/logout") async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.db.session.updateMany({
      where: {
        OR: [
          { refresh: digest(req.cookies.rid || "") },
          { access: digest(req.cookies.sid || "") },
        ],
      },
      data: { revoked: true },
    });
    res.clearCookie("sid", cookie);
    res.clearCookie("rid", { ...cookie, path: "/api/v1/auth" });
    return { ok: true };
  }
  private async checkContext(filter: Prisma.SessionWhereInput) {
    const session = await this.db.session.findFirst({
      where: {
        ...filter,
        revoked: false,
        until: { gt: new Date() },
        user: { active: true },
      },
      select: {
        roleId: true,
        branch: { select: { id: true, code: true, active: true, orgId: true } },
        user: {
          select: {
            id: true,
            login: true,
            orgId: true,
            role: true,
            forceChange: true,
            assignments: { select: { branchId: true } },
          },
        },
      },
    });
    if (!session || session.roleId !== session.user.role.id)
      throw new UnauthorizedException();
    const { user, branch } = session;
    const all = user.role.grants.includes("branches.all");
    if (
      branch
        ? !branch.active ||
          branch.orgId !== user.orgId ||
          (!all && !user.assignments.some((a) => a.branchId === branch.id))
        : !all
    )
      throw new UnauthorizedException();
    return { ...user, branch };
  }
  private async current(req: Request, allowChange = false) {
    try {
      const current = await this.checkContext({
        access: digest(req.cookies.sid || ""),
        expires: { gt: new Date() },
      });
      if (current.forceChange && !allowChange) throw new ForbiddenException();
      return current;
    } catch (error) {
      if (req.cookies.rid) req.res!.setHeader("X-Session-Refresh", "1");
      throw error;
    }
  }
  @Get("retail")
  async retail(@Req() req: Request) {
    return snapshot(this.db, await this.current(req));
  }
  @Post("retail")
  async submit(@Req() req: Request, @Body() body: unknown) {
    const user = await this.current(req);
    return post(
      this.db,
      user,
      command.parse(body),
      z.uuid().parse(req.headers["idempotency-key"]),
      req.res!.locals.id,
    );
  }
  @Get("access") async access(@Req() req: Request): Promise<AccountData> {
    const user = await this.current(req);
    const { orgId } = user;
    const admin =
      !user.branch &&
      user.role.grants.includes("admin") &&
      user.role.grants.includes("branches.all");
    const sessions = await this.db.session.findMany({
      where: {
        user: { orgId },
        userId: admin ? undefined : user.id,
        revoked: false,
        until: { gt: new Date() },
        roleId: { not: null },
      },
      include: {
        user: { select: { login: true } },
        branch: { select: { code: true } },
      },
      orderBy: { until: "desc" },
    });
    const users = admin
      ? await this.db.user.findMany({
          where: { orgId },
          select: {
            id: true,
            active: true,
            login: true,
            role: { select: { name: true } },
            assignments: { select: { branch: { select: { code: true } } } },
          },
          orderBy: { login: "asc" },
        })
      : [];
    const events = admin
      ? await this.db.audit.findMany({
          where: { orgId },
          take: 100,
          orderBy: { created: "desc" },
          include: { users: { select: { login: true } } },
        })
      : [];
    return {
      admin,
      users: users.map((x) => ({
        id: x.id,
        login: x.login,
        active: x.active,
        role: x.role.name,
        branches: x.assignments.map((a) => a.branch.code).join(", "),
      })),
      events: events.map((e) => ({
        login: e.users?.login || "System",
        created: e.created.toISOString(),
        action: e.action,
      })),
      sessions: sessions.map((x) => ({
        id: x.id,
        login: x.user.login,
        branch: x.branch?.code || "All",
        until: x.until.toISOString(),
        current: x.access === digest(req.cookies.sid),
      })),
    };
  }
  @Post("access") async manage(@Req() req: Request, @Body() body: unknown) {
    const user = await this.current(req);
    const { orgId } = user;
    const admin =
      !user.branch &&
      user.role.grants.includes("admin") &&
      user.role.grants.includes("branches.all");
    const a = accessAction.parse(body);
    if (!admin && a.kind !== "REVOKE") throw new ForbiddenException();
    const passwordHash = a.kind === "MANAGER" ? await hash(a.password) : "";
    try {
      return await this.db.$transaction(async (tx) => {
        let target: string;
        if (a.kind === "REVOKE") {
          const result = await tx.session.updateMany({
            where: {
              id: a.id,
              user: { orgId },
              userId: admin ? undefined : user.id,
              revoked: false,
            },
            data: { revoked: true },
          });
          if (!result.count) throw new NotFoundException();
          target = a.id;
        } else if (a.kind === "BRANCH") {
          const row = await tx.branch.create({
            data: { orgId, name: a.name, address: a.address, code: a.code },
          });
          await tx.location.create({
            data: { orgId, branchId: row.id, code: "MAIN" },
          });
          target = row.id;
        } else if (a.kind === "MANAGER") {
          const role = await tx.role.findFirst({
            where: { orgId, name: "Manager" },
          });
          if (
            !role ||
            role.grants.includes("admin") ||
            role.grants.includes("branches.all") ||
            !(await tx.branch.findFirst({
              where: { orgId, id: a.branchId, active: true },
            }))
          )
            throw new ForbiddenException();
          const row = await tx.user.create({
            data: {
              orgId,
              roleId: role.id,
              login: a.login,
              email: a.email,
              passwordHash,
              forceChange: true,
            },
          });
          await tx.assignment.create({
            data: { orgId, branchId: a.branchId, userId: row.id },
          });
          target = row.id;
        } else {
          const result = await tx.user.updateMany({
            where: { orgId, id: a.id, role: { name: "Manager" } },
            data: { active: a.active },
          });
          if (!result.count) throw new ForbiddenException();
          if (!a.active)
            await tx.session.updateMany({
              where: { userId: a.id },
              data: { revoked: true },
            });
          target = a.id;
        }
        await tx.audit.create({
          data: audit(
            req,
            a.kind + ":" + target + (a.kind === "ACCESS" ? ":" + a.active : ""),
            user,
          ),
        });
        return { id: target };
      });
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === "P2002"
      )
        throw new ConflictException(
          "This code, email or username is already in use.",
        );
      throw e;
    }
  }
  @Throttle(throttle)
  @Post("auth/password")
  async password(@Req() req: Request, @Body() body: unknown) {
    const user = await this.current(req, true);
    const a = changePassword.parse(body);
    const old = await this.db.user.findUniqueOrThrow({
      where: { id: user.id },
    });
    if (
      !(await verify(old.passwordHash, a.current)) ||
      a.current === a.password
    )
      throw new ConflictException(
        "Check your current password and choose a different new password.",
      );
    const passwordHash = await hash(a.password);
    await this.db.$transaction(async (tx) => {
      const changed = await tx.user.updateMany({
        where: { id: user.id, passwordHash: old.passwordHash, active: true },
        data: { passwordHash, forceChange: false },
      });
      if (!changed.count) throw new UnauthorizedException();
      await tx.session.updateMany({
        where: { userId: user.id },
        data: { revoked: true },
      });
      await tx.audit.create({ data: audit(req, "password.changed", user) });
    });
    return { ok: true };
  }
  @Get("auth/me") async me(@Req() req: Request): Promise<Identity> {
    const user = await this.current(req, true);
    return {
      forceChange: user.forceChange,
      login: user.login,
      role: user.role.name,
      admin: user.role.grants.includes("admin"),
      branch: user.branch?.code ?? null,
    };
  }
  private async scope(req: Request): Promise<Prisma.BranchWhereInput> {
    const user = await this.current(req);
    if (!user.role.grants.includes("branches.read"))
      throw new ForbiddenException();
    return {
      orgId: user.orgId,
      ...(user.branch ? { AND: [{ id: user.branch.id, active: true }] } : {}),
    };
  }
  @Get("branches") async branches(
    @Req() req: Request,
    @Query() query: unknown,
  ) {
    const { branchId, q, page, pageSize } = z
      .strictObject({
        branchId: z.uuid().optional(),
        q: z.string().max(60).default(""),
        page: z.coerce.number().int().min(1).max(10000).default(1),
        pageSize: z.coerce.number().int().min(1).max(50).default(25),
      })
      .parse(query);
    const where: Prisma.BranchWhereInput = {
      ...(await this.scope(req)),
      id: branchId,
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { code: { contains: q, mode: "insensitive" } },
      ],
    };
    const [data, total] = await this.db.$transaction([
      this.db.branch.findMany({
        where,
        orderBy: { code: "asc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: { id: true, name: true, code: true, active: true },
      }),
      this.db.branch.count({ where }),
    ]);
    return {
      data,
      meta: { page, pageSize, total },
      requestId: req.res!.locals.id,
    };
  }
  @Get("branches/:id") async detail(
    @Req() req: Request,
    @Param("id") id: string,
  ) {
    const branch = await this.db.branch.findFirst({
      where: { ...(await this.scope(req)), id: z.uuid().parse(id) },
      select: {
        id: true,
        name: true,
        address: true,
        code: true,
        active: true,
        locations: { select: { code: true } },
      },
    });
    if (!branch) throw new NotFoundException();
    return branch;
  }
}
export async function createApp(db: ReturnType<typeof connect>) {
  if (
    !["development", "test"].includes(process.env.NODE_ENV || "") ||
    !process.env.APP_ORIGIN
  )
    throw Error("Only local development and test are supported");
  @Module({
    imports: [ThrottlerModule.forRoot([{ ttl: 60000, limit: 200 }])],
    controllers: [Portal],
    providers: [
      { provide: "DB", useValue: db },
      { provide: APP_GUARD, useClass: ThrottlerGuard },
      {
        provide: "Shutdown",
        useValue: { onApplicationShutdown: () => db.$disconnect() },
      },
    ],
  })
  class AppModule {}
  const app = await NestFactory.create(AppModule, {
    logger: ["error", "warn"],
  });
  app.setGlobalPrefix("api/v1");
  app.use(
    helmet(),
    cookieParser(),
    (req: Request, res: Response, next: NextFunction) => {
      const id = randomUUID(),
        start = Date.now();
      res.locals.id = id;
      res.set({ "Cache-Control": "no-store", "X-Request-Id": id });
      res.on("finish", () =>
        console.info(
          JSON.stringify({
            id,
            status: res.statusCode,
            route: req.route?.path,
            ms: Date.now() - start,
          }),
        ),
      );
      if (
        req.method !== "GET" &&
        (req.headers.origin !== process.env.APP_ORIGIN ||
          req.headers["x-erp"] !== "1")
      ) {
        res.status(403).json({
          error: { code: "ORIGIN", message: "Invalid origin" },
          requestId: id,
        });
        return;
      }
      next();
    },
  );
  app.useGlobalFilters({
    catch(err: unknown, host) {
      const res = host.switchToHttp().getResponse<Response>();
      const status =
        err instanceof HttpException
          ? err.getStatus()
          : err instanceof ZodError
            ? 422
            : 500;
      const message: Record<number, string> = {
        401: "Sign in again or check your credentials.",
        403: "Access denied.",
        404: "Record unavailable.",
        422: "Check the submitted fields.",
        429: "Too many attempts. Try again later.",
      };
      res.status(status).json({
        error: {
          code: "HTTP_" + status,
          message:
            status === 409 && err instanceof HttpException
              ? err.message
              : message[status] || "Request failed. Please retry.",
        },
        requestId: res.locals.id,
      });
    },
  });
  if (process.env.NODE_ENV === "development")
    SwaggerModule.setup(
      "api/docs",
      app,
      SwaggerModule.createDocument(
        app,
        new DocumentBuilder().setTitle("Shop ERP").setVersion("1").build(),
      ),
    );
  return app;
}
