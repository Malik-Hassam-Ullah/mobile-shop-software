import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Package,
  Receipt,
  Wallet,
  ChartNoAxesCombined,
  Printer,
} from "lucide-react";
import {
  balance,
  Context,
  can,
  Form,
  Field,
  Table,
  date,
  day,
  cents,
  decimal,
  money,
  sum,
} from "./trade";
import type { Snapshot, Doc } from "../../../packages/contracts/retail";
const code = (s: Snapshot, id: string) =>
  s.targets.find((x) => x.id === id)?.code || "—";
const net = (docs: Doc[]) =>
  sum(docs, (d) =>
    d.kind === "SALE"
      ? cents(d.total)
      : d.kind === "RETURN"
        ? -cents(d.total)
        : 0n,
  );
export function Overview({ s, branchId, base }: Context) {
  const today = day(new Date().toISOString());
  const docs = s.docs.filter((d) => !branchId || d.branchId === branchId);
  const sales = docs.filter((d) => day(d.created) === today);
  const stock = s.stocks.filter((x) => !branchId || x.branchId === branchId);
  const shifts = s.shifts.filter(
    (x) => !x.closed && (!branchId || x.branchId === branchId),
  );
  const week = Array.from({ length: 7 }, (_, n) =>
    day(new Date(Date.now() - (6 - n) * 86400000).toISOString()),
  ).map((key) => ({
    key,
    amount: net(docs.filter((d) => day(d.created) === key)),
  }));
  const max = week.reduce((v, x) => (x.amount > v ? x.amount : v), 1n);
  return (
    <>
      <div className="metrics">
        {[
          {
            title: "Net sales today",
            value: money(net(sales)),
            path: "sales",
            icon: ChartNoAxesCombined,
          },
          {
            title: "Invoices today",
            value: sales.filter((x) => x.kind === "SALE").length,
            path: "sales",
            icon: Receipt,
          },
          {
            title: "Available units",
            value: stock.reduce((n, x) => n + x.qty, 0),
            path: "inventory",
            icon: Package,
          },
          {
            title: "Open drawers",
            value: shifts.length,
            path: "cash-register",
            icon: Wallet,
          },
        ].map(({ title, value, path, icon: Icon }) => (
          <Link key={path} to={base + "/" + path}>
            <Icon size={22} />
            <span>{title}</span>
            <strong>{value}</strong>
          </Link>
        ))}
      </div>
      <div className="overview">
        <article>
          <h2>Net sales · last 7 days</h2>
          <p>Sales less returns · PKR · Karachi time</p>
          {week.some((x) => x.amount !== 0n) ? (
            <div className="bars">
              {week.map((x) => (
                <div key={x.key} title={money(x.amount)}>
                  <span
                    style={{
                      height:
                        Number((100n * (x.amount > 0n ? x.amount : 0n)) / max) +
                        "%",
                    }}
                  />
                  {x.key.slice(5)}
                </div>
              ))}
            </div>
          ) : (
            <p className="zero">No net sales this week.</p>
          )}
        </article>
        <article>
          <h2>Recent activity</h2>
          {docs.slice(0, 4).map((d) => (
            <Link
              className="activity"
              key={d.id}
              to={base + "/documents/" + d.id}
            >
              <span>
                {d.number}
                <small>{date(d.created)}</small>
              </span>
              {cents(d.total) > 0n ? money(d.total) : "View"}
            </Link>
          ))}
          {!docs.length && (
            <p className="zero">Posted documents will appear here.</p>
          )}
        </article>
      </div>
    </>
  );
}
export function Stock({ s, branchId, base }: Context) {
  const [q, set] = useState(""),
    [low, toggle] = useState(false);
  const query = q.trim().toLowerCase();
  const products = s.products
    .map((p) => {
      const balances = s.stocks.filter(
        (x) => x.productId === p.id && (!branchId || x.branchId === branchId),
      );
      const qty = balances.reduce((v, x) => v + x.qty, 0);
      return { p, qty, value: sum(balances, (x) => cents(x.value)) };
    })
    .filter(
      ({ p, qty }) =>
        (!low || qty <= p.reorder) &&
        [p.name, p.sku, p.barcode, p.brand, p.category].some((v) =>
          v?.toLowerCase().includes(query),
        ),
    );
  const cost = s.grants.includes("cost.read");
  const devices = s.devices.filter(
    (x) =>
      (!branchId || x.branchId === branchId) &&
      [
        x.state,
        s.products.find((p) => p.id === x.productId)?.name,
        ...x.identifiers.map((i) => i.imei),
      ].some((v) => v?.toLowerCase().includes(query)),
  );
  return (
    <>
      <div className="bar">
        {can(s, "PRODUCT") && (
          <Link className="act" to={base + "/products/new"}>
            + Add product
          </Link>
        )}
        {can(s, "PURCHASE") && (
          <Link to={base + "/purchases/new"}>Receive stock →</Link>
        )}
      </div>
      <article>
        <input
          aria-label="Search inventory"
          placeholder="Search name, brand, SKU, barcode or IMEI"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
        <div className="bar">
          <h2>Catalog · {products.length}</h2>
          <button onClick={() => toggle(!low)}>
            {low ? "Show all" : "Low stock only"}
          </button>
        </div>
        <Table
          head={[
            "Product",
            "SKU",
            "Category",
            "Tracking",
            "Available",
            "Price",
            ...(cost ? ["Value"] : []),
          ]}
          rows={products.map(({ p, qty, value }) => [
            <span>
              {p.name}
              <small>{p.brand}</small>
            </span>,
            p.sku,
            p.category,
            p.serial ? "IMEI" : "Quantity",
            <span className={qty <= p.reorder ? "low" : ""}>{qty}</span>,
            money(p.price),
            ...(cost ? [money(value)] : []),
          ])}
          empty="No matching products."
        />
      </article>
      <article>
        <h2>Device registry</h2>
        <Table
          head={["Device", "IMEI", "Shop", "Status", "History"]}
          rows={devices.map((d) => [
            s.products.find((p) => p.id === d.productId)?.name,
            d.identifiers.map((i) => i.imei).join(" / "),
            code(s, d.branchId),
            d.state,
            <Link to={base + "/history?device=" + d.id}>Timeline</Link>,
          ])}
        />
      </article>
    </>
  );
}
export function Records({
  s,
  branchId,
  base,
  section,
}: { section: string } & Context) {
  const [q, set] = useState(""),
    [from, start] = useState(""),
    [to, end] = useState("");
  const device = new URLSearchParams(location.search).get("device");
  const kinds: Record<string, string[]> = {
    sales: ["SALE", "RETURN"],
    purchases: ["PURCHASE", "PAY"],
    expenses: ["EXPENSE"],
    transfers: ["DISPATCH", "RECEIVE"],
    customers: ["SALE"],
    suppliers: ["PURCHASE"],
  };
  const docs = s.docs.filter(
    (d) =>
      (!branchId || d.branchId === branchId || d.destination === branchId) &&
      (!device || d.lines.some((l) => l.deviceId === device)) &&
      (!kinds[section] || kinds[section].includes(d.kind)) &&
      (!from || day(d.created) >= from) &&
      (!to || day(d.created) <= to) &&
      [d.number, d.party, d.note, d.reference, d.kind].some((x) =>
        x?.toLowerCase().includes(q.toLowerCase()),
      ),
  );
  const parties = section === "customers" || section === "suppliers";
  return (
    <article>
      <h2>
        {parties
          ? "Outstanding " + money(sum(docs, (d) => balance(s, d)))
          : "Documents"}{" "}
        · {docs.length}
      </h2>
      <div className="filters">
        <input
          aria-label="Find document"
          value={q}
          placeholder="Invoice, name or reference"
          onChange={(e) => set(e.target.value)}
        />
        <label>
          From
          <input
            type="date"
            value={from}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label>
          To
          <input type="date" value={to} onChange={(e) => end(e.target.value)} />
        </label>
      </div>
      <Table
        head={["Document", "Date", "Party / note", "Total", "Outstanding"]}
        rows={docs.map((d) => [
          <Link to={base + "/documents/" + d.id}>{d.number}</Link>,
          date(d.created),
          d.party || d.note || "—",
          cents(d.total) > 0n ? money(d.total) : "—",
          ["SALE", "PURCHASE"].includes(d.kind) ? money(balance(s, d)) : "—",
        ])}
      />
    </article>
  );
}
export function Detail({ s, base, submit }: Context) {
  const { id } = useParams();
  const d = s.docs.find((x) => x.id === id);
  if (!d) return <article>Document unavailable.</article>;
  const due = balance(s, d),
    related = s.docs.filter((x) => x.original === id || x.id === d.original);
  const kind = d.kind === "SALE" ? "COLLECT" : "PAY";
  const target = s.targets.find((t) => t.id === d.branchId)!;
  const hidden =
    !s.grants.includes("cost.read") && ["DISPATCH", "RECEIVE"].includes(d.kind);
  return (
    <>
      <article className="invoice">
        <div className="bar">
          <h2>{d.kind === "SALE" ? "Sales invoice" : d.kind}</h2>
          <button onClick={() => window.print()}>
            <Printer size={17} /> Print
          </button>
        </div>
        <h2>{d.number}</h2>
        <p>
          {target?.name} · {date(d.created)} · {d.actorName}
        </p>
        <h3>
          {d.party || d.note || ""} {d.reference}{" "}
          {d.destination && " → " + code(s, d.destination)}
        </h3>
        {!!d.lines.length && (
          <Table
            head={[
              "Product / IMEI",
              "Qty",
              ...(hidden ? [] : ["Price", "Amount"]),
            ]}
            rows={d.lines.map((l) => [
              <span>
                {s.products.find((p) => p.id === l.productId)?.name}
                <small>
                  {s.devices
                    .find((x) => x.id === l.deviceId)
                    ?.identifiers.map((i) => i.imei)
                    .join(" / ")}
                </small>
              </span>,
              l.qty,
              ...(hidden
                ? []
                : [money(l.price), money(cents(l.price) * BigInt(l.qty))]),
            ])}
          />
        )}
        {!hidden && (
          <>
            <h2>Total {money(d.total)}</h2>
            <p>Cash movement {money(d.cash)}</p>
            {["SALE", "PURCHASE"].includes(d.kind) && (
              <p>Outstanding {money(due)}</p>
            )}
          </>
        )}
        {related.map((r) => (
          <div key={r.id}>
            <Link to={base + "/documents/" + r.id}>{r.number}</Link>
          </div>
        ))}
      </article>
      {["SALE", "PURCHASE"].includes(d.kind) && due > 0n && can(s, kind) && (
        <article>
          <h2>
            {kind === "COLLECT" ? "Collect customer payment" : "Pay supplier"}
          </h2>
          <Form
            label="Post payment"
            run={(f) =>
              submit(
                {
                  branchId: d.branchId,
                  kind,
                  amount: f.amount,
                  original: d.id,
                },
                d.number + " • " + money(f.amount),
              )
            }
          >
            <Field
              name="amount"
              title="Cash amount"
              number
              initial={decimal(due)}
            />
          </Form>
        </article>
      )}
      {d.kind === "SALE" &&
        can(s, "RETURN") &&
        !related.some((r) => r.kind === "RETURN") && (
          <article>
            <h2>Full sale return</h2>
            <p>
              Refund {money(cents(d.total) - due)} and restock all inspected
              items.
            </p>
            <Form
              label="Return & refund"
              run={(f) =>
                submit(
                  {
                    kind: "RETURN",
                    branchId: d.branchId,
                    original: d.id,
                    note: f.note,
                    inspected: true,
                  },
                  "Reverse " +
                    d.number +
                    " and refund " +
                    money(cents(d.total) - due),
                )
              }
            >
              <Field name="note" title="Return reason" />
              <label>
                <input type="checkbox" required /> All items inspected and fit
                for resale
              </label>
            </Form>
          </article>
        )}
    </>
  );
}
export function Finance({ s, branchId }: Context) {
  const ledger = s.ledger.filter((x) => !branchId || x.branchId === branchId);
  const accounts = [...new Set(ledger.map((l) => l.account))].map((name) => {
    const rows = ledger.filter((x) => x.account === name);
    return {
      name,
      debit: sum(rows, (l) => cents(l.debit)),
      credit: sum(rows, (l) => cents(l.credit)),
    };
  });
  const profit = sum(
    accounts.filter((a) =>
      ["Sales", "Sales returns", "Cost of sales", "Operating expense"].includes(
        a.name,
      ),
    ),
    (a) => a.credit - a.debit,
  );
  return (
    <>
      <article>
        <h2>Net profit · {money(profit)}</h2>
        <p>All posted activity · PKR · excluding tax</p>
        <Table
          head={["Account", "Debit", "Credit", "Net debit"]}
          rows={accounts.map((a) => [
            a.name,
            money(a.debit),
            money(a.credit),
            money(a.debit - a.credit),
          ])}
        />
        <h3>
          Debits {money(sum(accounts, (a) => a.debit))} · Credits{" "}
          {money(sum(accounts, (a) => a.credit))}
        </h3>
        {branchId && (
          <p>
            Branch lines include transfers. Choose all branches for consolidated
            totals.
          </p>
        )}
      </article>
      <article>
        <h2>Journal lines</h2>
        <Table
          head={["Date", "Branch", "Source", "Account", "Debit", "Credit"]}
          rows={ledger.map((l) => [
            l.day.slice(0, 10),
            code(s, l.branchId),
            l.number,
            l.account,
            money(l.debit),
            money(l.credit),
          ])}
        />
      </article>
    </>
  );
}
