import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { Form, Field, Table, date } from "./trade";
import {
  accessAction,
  type AccountData,
} from "../../../packages/contracts/access";
import type { Snapshot } from "../../../packages/contracts/retail";
export function PasswordForm() {
  const change = useMutation({
    mutationFn: (data: unknown) => api("auth/password", data),
    onSuccess: () => window.location.replace("/login"),
  });
  return (
    <article>
      <h2>Change password</h2>
      <p>
        Use 12 or more characters. After saving, sign in again on all devices.
      </p>
      <Form
        label="Change password"
        run={(data) => {
          if (!change.isPending) change.mutate(data);
        }}
      >
        <label>
          Current or temporary password
          <input
            required
            name="current"
            type="password"
            autoComplete="current-password"
          />
        </label>
        <label>
          New password
          <input
            required
            minLength={12}
            maxLength={128}
            name="password"
            type="password"
            autoComplete="new-password"
          />
        </label>
      </Form>
      {change.error && <p role="alert">{change.error.message}</p>}
    </article>
  );
}
export function Access({ s }: { s: Snapshot }) {
  const cache = useQueryClient();
  const q = useQuery({
    queryKey: ["access"],
    queryFn: () => api<AccountData>("access"),
  });
  const update = useMutation({
    mutationFn: (body: unknown) => {
      const parsed = accessAction.safeParse(body);
      if (!parsed.success)
        throw Error(
          "Check " + parsed.error.issues[0].path.join(" ") + " and try again.",
        );
      return api("access", parsed.data);
    },
    onSuccess: async () => {
      await Promise.all(
        ["access", "retail", "branches"].map((key) =>
          cache.invalidateQueries({ queryKey: [key] }),
        ),
      );
    },
  });
  const d = q.data;
  if (q.error)
    return <button onClick={() => q.refetch()}>Retry loading access</button>;
  if (!d) return <p>Loading accounts…</p>;
  function send(body: unknown, question: string) {
    if (!update.isPending && window.confirm(question)) update.mutate(body);
  }
  return (
    <div key={update.isSuccess ? update.submittedAt : 0}>
      {update.error && <p role="alert">{update.error.message}</p>}
      {update.isSuccess && (
        <p role="status" className="notice">
          Changes saved.
        </p>
      )}
      {d.admin && (
        <>
          <article>
            <h2>Create branch</h2>
            <Form
              label="Create branch"
              run={(f) =>
                send(
                  { ...f, kind: "BRANCH" },
                  "Create " + f.name + " with a main stock location?",
                )
              }
            >
              <Field
                title="Branch code"
                name="code"
                pattern="[A-Za-z][A-Za-z0-9]{1,9}"
              />
              <Field title="Shop name" name="name" />
              <Field name="address" title="Address" />
            </Form>
          </article>
          <article>
            <h2>New branch manager</h2>
            <p>
              The manager must change the temporary password before using the
              shop.
            </p>
            <Form
              label="Create account"
              run={(f) =>
                send(
                  { ...f, kind: "MANAGER", email: f.email || undefined },
                  "Create branch account for " + f.login + "?",
                )
              }
            >
              <Field
                name="login"
                title="Username"
                pattern="[a-zA-Z0-9._\-]{3,64}"
              />
              <Field name="email" title="Email (optional)" optional />
              <label>
                Assigned branch
                <select name="branchId" required defaultValue="">
                  <option disabled value="">
                    Choose a branch
                  </option>
                  {s.targets.map((t) => (
                    <option value={t.id} key={t.id}>
                      {t.code} · {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Temporary password
                <input
                  type="password"
                  required
                  name="password"
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                />
              </label>
            </Form>
          </article>
          <article>
            <h2>Staff accounts</h2>
            <Table
              head={["Username", "Role", "Scope", "Status", "Access"]}
              rows={d.users.map((u) => [
                u.login,
                u.role,
                u.branches || "Company",
                u.active ? "Active" : "Disabled",
                u.role === "Manager" ? (
                  <button
                    onClick={() =>
                      send(
                        { kind: "ACCESS", id: u.id, active: !u.active },
                        (u.active ? "Disable and sign out " : "Enable ") +
                          u.login +
                          "?",
                      )
                    }
                  >
                    {u.active ? "Disable" : "Enable"}
                  </button>
                ) : (
                  "—"
                ),
              ])}
            />
          </article>
        </>
      )}
      <article>
        <h2>Active sessions</h2>
        <Table
          head={["User", "Context", "Expires", "Action"]}
          rows={d.sessions.map((x) => [
            x.login,
            x.branch,
            date(x.until),
            x.current ? (
              "This device"
            ) : (
              <button
                onClick={() =>
                  send({ kind: "REVOKE", id: x.id }, "Sign out this session?")
                }
              >
                Revoke
              </button>
            ),
          ])}
        />
      </article>
      <PasswordForm />
      {d.admin && (
        <article>
          <h2>Latest 100 audit events</h2>
          <Table
            head={["When", "User", "Action"]}
            rows={d.events.map((x) => [date(x.created), x.login, x.action])}
          />
        </article>
      )}
    </div>
  );
}
