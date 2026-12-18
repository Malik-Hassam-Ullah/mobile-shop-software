import { Access } from "./access";
import { ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  useLocation,
  useNavigate,
  Routes,
  Route,
  Navigate,
  Link,
} from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  History,
  ArrowLeftRight,
  ShoppingCart,
  Wallet,
  Receipt,
  Store,
  BookOpen,
  Truck,
  Users,
  Landmark,
  Banknote,
  Menu,
  X,
  Plus,
} from "lucide-react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { api } from "./api";
import type { Identity } from "../../../packages/contracts";
import type { Snapshot, Action } from "../../../packages/contracts/retail";
import { command } from "../../../packages/contracts/retail";
import { Form, Field, money, BranchHint, can } from "./trade";
import { POS, Register, NewProduct, Receive, Transfers } from "./operations";
import { Overview, Stock, Records, Finance, Detail } from "./records";
import "./retail.css";
type Review = { a: Action; key: string; summary: string };
export function Workspace({
  user,
  base,
  shops,
  shop,
}: {
  user: Identity;
  base: string;
  shops: ReactNode;
  shop: ReactNode;
}) {
  const path = useLocation().pathname.slice(base.length + 1);
  const navigate = useNavigate(),
    cache = useQueryClient();
  const [selected, choose] = useState(""),
    [open, toggle] = useState(false);
  const [review, confirm] = useState<Review | null>(null),
    [message, notify] = useState("");
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (review) dialog.current?.showModal();
    else dialog.current?.close();
  }, [review]);
  useEffect(() => {
    toggle(false);
    window.scrollTo(0, 0);
  }, [path]);
  const query = useQuery({
    queryKey: ["retail", user.login, user.branch],
    queryFn: () => api<Snapshot>("retail"),
    refetchInterval: 30000,
  });
  const send = useMutation({
    networkMode: "always",
    mutationFn: ({ a, key }: Review) => api<{ id: string }>("retail", a, key),
    onSuccess: async (result, { a }) => {
      await cache.invalidateQueries({ queryKey: ["retail"] });
      confirm(null);
      notify(
        a.kind === "PRODUCT"
          ? "Product saved."
          : a.kind === "OPEN"
            ? "Shift opened."
            : a.kind === "CLOSE"
              ? "Shift closed."
              : "Document posted successfully.",
      );
      if (a.kind === "PRODUCT") navigate(base + "/inventory");
      else if (!["OPEN", "CLOSE"].includes(a.kind))
        navigate(base + "/documents/" + result.id);
    },
  });
  const s = query.data;
  if (query.error)
    return (
      <div className="zero" role="alert">
        Unable to load shop data.
        <button onClick={() => query.refetch()}>Retry</button>
      </div>
    );
  if (!s) return <div className="zero">Loading workspace…</div>;
  const branchId = user.branch
    ? s.targets.find((x) => x.code === user.branch)?.id || ""
    : selected;
  const branch = s.targets.find((x) => x.id === branchId);
  const context = {
    s,
    branchId,
    base,
    submit: (a: Action, summary: string) => {
      const parsed = command.safeParse(a);
      if (!parsed.success) {
        notify(
          "Check " +
            parsed.error.issues[0].path.join(" ") +
            " before submitting.",
        );
        return;
      }
      send.reset();
      notify("");
      confirm({ a: parsed.data, key: crypto.randomUUID(), summary });
    },
  };
  const links = [
    ["dashboard", "Overview", LayoutDashboard, true],
    ["branches", "Branches", Store, true],
    ["inventory", "Inventory", Package, true],
    ["transfers", "Transfers", ArrowLeftRight, true],
    ["purchases", "Purchases", Truck, can(s, "PURCHASE")],
    ["suppliers", "Suppliers", Landmark, can(s, "PAY")],
    ["pos", "Point of sale", ShoppingCart, can(s, "SALE")],
    ["sales", "Sales & returns", Receipt, true],
    ["customers", "Customers", Users, can(s, "COLLECT")],
    ["cash-register", "Cash register", Wallet, can(s, "OPEN")],
    ["expenses", "Expenses", Banknote, can(s, "EXPENSE")],
    ["accounts", "Accounts", BookOpen, s.grants.includes("finance.read")],
    ["history", "History", History, true],
    [
      "access",
      user.admin && !user.branch ? "Team & access" : "Security",
      ShieldCheck,
      true,
    ],
  ] as const;
  const title =
    path === "products/new"
      ? "Add product"
      : path === "purchases/new"
        ? "Receive stock"
        : links.find((l) => path.split("/")[0] === l[0])?.[1] || "Document";
  const records = (section: string) => (
    <Records key={section} {...context} section={section} />
  );
  return (
    <main className="retail">
      <button className="burger" onClick={() => toggle(!open)}>
        {open ? <X /> : <Menu />} Menu
      </button>
      <nav className={open ? "shown" : ""}>
        <small>Workspace</small>
        {links.map(
          ([url, label, Icon, visible]) =>
            visible && (
              <Link
                onClick={() => {
                  toggle(false);
                  notify("");
                }}
                className={path.split("/")[0] === url ? "active" : ""}
                key={url}
                to={base + "/" + url}
              >
                <Icon size={18} />
                {label}
              </Link>
            ),
        )}
        <small>Development · PKR</small>
      </nav>
      <section className="content">
        {!online && <p role="alert">Offline. Reconnect before posting.</p>}
        <div className="bar top">
          <div>
            <small>
              {user.role} · {branch?.code || "Company"}
            </small>
            <h1>{title}</h1>
          </div>
          <div className="tools">
            {user.branch ? (
              <strong>{branch?.name}</strong>
            ) : (
              <select
                aria-label="Working branch"
                value={branchId}
                onChange={(e) => {
                  choose(e.target.value);
                  notify("");
                  if (path.startsWith("documents/"))
                    navigate(base + "/history");
                }}
              >
                <option value="">All branches</option>
                {s.targets.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.code} · {x.name}
                  </option>
                ))}
              </select>
            )}
            {can(s, "SALE") && path !== "pos" && (
              <Link className="act" to={base + "/pos"}>
                <Plus size={17} /> New sale
              </Link>
            )}
          </div>
        </div>
        {message && (
          <div className="notice" role="status">
            {message}
            <button aria-label="Dismiss" onClick={() => notify("")}>
              <X size={16} />
            </button>
          </div>
        )}
        <div key={branchId + path}>
          <Routes>
            <Route path={base}>
              <Route
                path="dashboard"
                element={
                  <>
                    <Overview {...context} />
                    <div className="directory">{shops}</div>
                  </>
                }
              />
              <Route path="access" element={<Access s={s} />} />
              <Route path="branches" element={shops} />
              <Route path="branches/:id" element={shop} />
              <Route path="inventory" element={<Stock {...context} />} />
              {can(s, "PRODUCT") && (
                <Route
                  path="products/new"
                  element={<NewProduct {...context} />}
                />
              )}
              {can(s, "PURCHASE") && (
                <Route
                  path="purchases/new"
                  element={<Receive {...context} />}
                />
              )}
              {can(s, "PURCHASE") && (
                <Route
                  path="purchases"
                  element={
                    <>
                      <Link className="act" to={base + "/purchases/new"}>
                        Receive stock
                      </Link>
                      {records("purchases")}
                    </>
                  }
                />
              )}
              {can(s, "SALE") && (
                <Route path="pos" element={<POS {...context} />} />
              )}
              {can(s, "OPEN") && (
                <Route
                  path="cash-register"
                  element={<Register {...context} />}
                />
              )}
              <Route
                path="transfers"
                element={
                  <>
                    <Transfers {...context} />
                    {records("transfers")}
                  </>
                }
              />
              {can(s, "EXPENSE") && (
                <Route
                  path="expenses"
                  element={
                    <>
                      {branchId ? (
                        <article>
                          <h2>Cash expense</h2>
                          <Form
                            label="Post expense"
                            run={(f) =>
                              context.submit(
                                {
                                  kind: "EXPENSE",
                                  branchId,
                                  amount: f.amount,
                                  note: f.note,
                                },
                                f.note + " • " + money(f.amount),
                              )
                            }
                          >
                            <Field name="note" title="Description" />
                            <Field name="amount" title="Amount (PKR)" number />
                          </Form>
                        </article>
                      ) : (
                        <BranchHint />
                      )}
                      {records("expenses")}
                    </>
                  }
                />
              )}
              {s.grants.includes("finance.read") && (
                <Route path="accounts" element={<Finance {...context} />} />
              )}
              {[
                "sales",
                "history",
                "customers",
                ...(can(s, "PAY") ? ["suppliers"] : []),
              ].map((k) => (
                <Route key={k} path={k} element={records(k)} />
              ))}
              <Route path="documents/:id" element={<Detail {...context} />} />
            </Route>
            <Route
              path="*"
              element={<Navigate replace to={base + "/dashboard"} />}
            />
          </Routes>
        </div>
      </section>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          if (!send.isPending) confirm(null);
        }}
      >
        {review && (
          <>
            <small>
              {s.targets.find((x) => x.id === review.a.branchId)?.name}
            </small>
            <h2>Confirm {review.a.kind.toLowerCase()}</h2>
            <p>{review.summary}</p>
            {!online && (
              <p role="alert">Offline. Reconnect and confirm again.</p>
            )}
            {send.error && <p role="alert">{send.error.message}</p>}
            <div className="bar">
              <button disabled={send.isPending} onClick={() => confirm(null)}>
                Cancel
              </button>
              <button
                className="act"
                disabled={send.isPending}
                onClick={() => {
                  if (online) send.mutate(review);
                }}
              >
                {send.isPending ? "Saving…" : send.error ? "Retry" : "Confirm"}
              </button>
            </div>
          </>
        )}
      </dialog>
    </main>
  );
}
