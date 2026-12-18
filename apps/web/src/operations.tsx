import { useState } from "react";
import { Link } from "react-router-dom";
import { Trash2 } from "lucide-react";
import {
  Context,
  can,
  Form,
  Field,
  Table,
  date,
  Quantity,
  BranchHint,
  cents,
  decimal,
  money,
  sum,
} from "./trade";
import type { Action } from "../../../packages/contracts/retail";
export function NewProduct({ branchId, submit }: Context) {
  if (!branchId) return <BranchHint />;
  return (
    <article>
      <h2>New product</h2>
      <p>
        One SKU per color, storage or model variant. Products are shared across
        shops.
      </p>
      <Form
        label="Save product"
        run={(f) =>
          submit(
            {
              branchId,
              kind: "PRODUCT",
              name: f.name,
              brand: f.brand,
              sku: f.sku,
              barcode: f.barcode || undefined,
              serial: f.tracking === "IMEI",
              category: f.category,
              reorder: +f.reorder,
              price: f.price,
            },
            f.name + " • " + money(f.price),
          )
        }
      >
        <Field name="name" title="Product name" />
        <Field name="sku" title="SKU" />
        <Field name="brand" title="Brand" />
        <Field name="category" title="Category" />
        <label>
          Tracking
          <select name="tracking">
            <option value="IMEI">Phone · IMEI</option>
            <option value="QTY">Accessory · quantity</option>
          </select>
        </label>
        <Field name="barcode" title="Barcode (optional)" optional />
        <Field name="price" title="Selling price (PKR)" number />
        <label>
          Low stock threshold
          <input
            type="number"
            min="0"
            max="99999"
            name="reorder"
            required
            defaultValue="1"
          />
        </label>
      </Form>
    </article>
  );
}
export function Receive({ s, branchId, submit, base }: Context) {
  const [id, set] = useState("");
  const p = s.products.find((x) => x.id === id);
  if (!branchId) return <BranchHint />;
  if (!s.products.length)
    return (
      <article>
        <Link to={base + "/products/new"}>Create your first product</Link>
      </article>
    );
  return (
    <article>
      <h2>Receive a purchase</h2>
      <p>
        One product per supplier bill. Unpaid amounts go to supplier payables.
      </p>
      <Form
        label="Receive & post purchase"
        run={(f) => {
          if (p)
            submit(
              {
                kind: "PURCHASE",
                branchId,
                productId: id,
                qty: +f.qty,
                party: f.party,
                reference: f.reference,
                cost: f.cost,
                cash: f.cash,
                imeis: [f.imei, f.second].filter(Boolean),
              },
              f.qty +
                " × " +
                p.name +
                " • " +
                money(cents(f.cost) * BigInt(f.qty)) +
                " • Paid " +
                money(f.cash),
            );
        }}
      >
        <label>
          Product
          <select required value={id} onChange={(e) => set(e.target.value)}>
            <option value="">Select product</option>
            {s.products.map((x) => (
              <option key={x.id} value={x.id}>
                {x.sku} · {x.name}
              </option>
            ))}
          </select>
        </label>
        <Quantity serial={!!p?.serial} />
        {p?.serial && (
          <>
            <Field name="imei" title="IMEI 1" pattern="[0-9]{15}" />
            <Field
              name="second"
              title="IMEI 2 (optional)"
              pattern="[0-9]{15}"
              optional
            />
          </>
        )}
        <Field name="party" title="Supplier" />
        <Field name="reference" title="Supplier invoice" />
        <Field name="cost" title="Unit cost (PKR)" number />
        <Field
          name="cash"
          title="Paid from drawer (PKR)"
          number
          minimum="0"
          initial="0"
        />
      </Form>
    </article>
  );
}
export function Register({ s, branchId, submit }: Context) {
  if (!branchId) return <BranchHint />;
  const shifts = s.shifts.filter((x) => x.branchId === branchId);
  const current = shifts.find((x) => !x.closed);
  return (
    <>
      <article>
        <h2>{current ? "Register open" : "Open register"}</h2>
        {current ? (
          <>
            <p>
              Opened {date(current.opened)} · Expected {money(current.expected)}
            </p>
            {current.mine && can(s, "CLOSE") ? (
              <Form
                label="Close register"
                run={(f) =>
                  submit(
                    {
                      kind: "CLOSE",
                      branchId,
                      shiftId: current.id,
                      amount: f.amount,
                    },
                    "Counted " + money(f.amount),
                  )
                }
              >
                <Field
                  title="Counted cash (PKR)"
                  name="amount"
                  number
                  minimum="0"
                />
              </Form>
            ) : (
              <p>Only the cashier who opened this shift can close it.</p>
            )}
          </>
        ) : (
          <Form
            label="Open shift"
            run={(f) =>
              submit(
                { kind: "OPEN", branchId, amount: f.amount },
                "Opening count " + money(f.amount),
              )
            }
          >
            <Field
              title="Opening float (PKR)"
              name="amount"
              number
              minimum="0"
              initial={shifts[0]?.actual || "0"}
            />
          </Form>
        )}
      </article>
      <article>
        <h2>Shift history</h2>
        <Table
          head={["Opened", "Opening", "Expected", "Counted", "Closed"]}
          rows={shifts.map((x) => [
            date(x.opened),
            money(x.opening),
            money(x.expected),
            x.actual ? money(x.actual) : "—",
            x.closed ? date(x.closed) : "Open",
          ])}
        />
      </article>
    </>
  );
}
export function Transfers({ s, branchId, submit }: Context) {
  const [id, set] = useState("");
  if (!branchId) return <BranchHint />;
  const stock = s.stocks.filter((x) => x.branchId === branchId && x.qty > 0);
  const p = s.products.find((x) => x.id === id);
  const incoming = s.docs.filter(
    (d) =>
      d.destination === branchId && !s.docs.some((r) => r.original === d.id),
  );
  return (
    <>
      {can(s, "DISPATCH") && (
        <article>
          <h2>Dispatch stock</h2>
          <Form
            label="Dispatch"
            run={(f) =>
              submit(
                {
                  kind: "DISPATCH",
                  branchId,
                  item: { productId: id, deviceId: f.device, qty: +f.qty },
                  destination: f.target,
                },
                f.qty +
                  " × " +
                  p?.name +
                  " to " +
                  s.targets.find((x) => x.id === f.target)?.name,
              )
            }
          >
            <label>
              Product
              <select required value={id} onChange={(e) => set(e.target.value)}>
                <option value="">Select available stock</option>
                {stock.map((x) => (
                  <option key={x.productId} value={x.productId}>
                    {s.products.find((p) => p.id === x.productId)?.name} ·{" "}
                    {x.qty}
                  </option>
                ))}
              </select>
            </label>
            {p?.serial && (
              <label>
                IMEI
                <select name="device" required>
                  {s.devices
                    .filter(
                      (x) =>
                        x.branchId === branchId &&
                        x.productId === id &&
                        x.state === "AVAILABLE",
                    )
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.identifiers[0].imei}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <Quantity serial={!!p?.serial} />
            <label>
              Destination
              <select name="target" required>
                {s.targets
                  .filter((t) => t.id !== branchId)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.code} · {t.name}
                    </option>
                  ))}
              </select>
            </label>
          </Form>
        </article>
      )}
      <article>
        <h2>Incoming shipments</h2>
        {!incoming.length && <p>No shipments awaiting receipt.</p>}
        {incoming.map((d) => (
          <div key={d.id}>
            <h3>
              {d.number} · {d.lines[0].qty} ×{" "}
              {s.products.find((x) => x.id === d.lines[0].productId)?.name}
            </h3>
            <Form
              label="Receive shipment"
              run={(f) =>
                submit(
                  { kind: "RECEIVE", branchId, original: d.id, imei: f.imei },
                  d.number,
                )
              }
            >
              {d.lines[0].deviceId && (
                <Field
                  name="imei"
                  title="Scan incoming IMEI"
                  pattern="[0-9]{15}"
                />
              )}
            </Form>
          </div>
        ))}
      </article>
    </>
  );
}
type Cart = Extract<Action, { kind: "SALE" }>["items"];
export function POS({ s, branchId, submit, base }: Context) {
  const [cart, update] = useState<Cart>([]),
    [q, search] = useState(""),
    [paid, setPaid] = useState("");
  const shift = s.shifts.find(
    (x) => x.branchId === branchId && x.mine && !x.closed,
  );
  if (!branchId) return <BranchHint />;
  if (!shift)
    return (
      <article>
        <h2>Open your register first</h2>
        <Link to={base + "/cash-register"}>Go to cash register →</Link>
      </article>
    );
  const rows = s.products.flatMap((p) => {
    const qty =
      s.stocks.find((x) => x.productId === p.id && x.branchId === branchId)
        ?.qty || 0;
    if (!qty) return [];
    const devices = p.serial
      ? s.devices.filter(
          (x) =>
            x.productId === p.id &&
            x.branchId === branchId &&
            x.state === "AVAILABLE",
        )
      : [undefined];
    return devices.map((d) => ({ p, d, qty: d ? 1 : qty }));
  });
  const hits = rows.filter(({ p, d }) =>
    [
      p.name,
      p.sku,
      p.barcode,
      p.brand,
      ...(d?.identifiers.map((x) => x.imei) || []),
    ].some((v) => v?.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const total = sum(cart, (x) => cents(x.price) * BigInt(x.qty));
  const tender = paid ? cents(paid) : total;
  function add(row: (typeof rows)[number]) {
    const { p, d, qty } = row;
    const existing = cart.find(
      (i) => i.productId === p.id && i.deviceId === d?.id,
    );
    if (existing && existing.qty >= qty) return;
    update(
      existing
        ? cart.map((i) => (i === existing ? { ...i, qty: i.qty + 1 } : i))
        : [
            ...cart,
            { productId: p.id, deviceId: d?.id, qty: 1, price: p.price },
          ],
    );
    search("");
    setPaid("");
  }
  return (
    <div className="posgrid">
      <article>
        <h2>Available stock</h2>
        <input
          aria-label="Scan or search"
          placeholder="Scan IMEI, barcode or search SKU"
          value={q}
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && hits.length === 1) add(hits[0]);
          }}
        />
        {!hits.length && (
          <p className="zero">No matching stock at this shop.</p>
        )}
        {hits.slice(0, 40).map((r) => (
          <button
            className="pick"
            key={r.d?.id || r.p.id}
            disabled={cart.some(
              (i) =>
                i.productId === r.p.id &&
                i.deviceId === r.d?.id &&
                i.qty >= r.qty,
            )}
            onClick={() => add(r)}
          >
            <span>
              {r.p.name}
              <small>
                {r.d?.identifiers[0].imei || r.p.sku} · {r.qty} available
              </small>
            </span>
            {money(r.p.price)}
          </button>
        ))}
      </article>
      <article>
        <h2>Current sale</h2>
        {cart.length === 0 ? (
          <p>Select a product to begin.</p>
        ) : (
          <>
            {cart.map((i, k) => (
              <div className="bar" key={i.deviceId || i.productId}>
                <span>
                  {i.qty} × {s.products.find((x) => x.id === i.productId)?.name}
                  <small>
                    {
                      s.devices.find((x) => x.id === i.deviceId)?.identifiers[0]
                        .imei
                    }
                  </small>
                </span>
                {money(cents(i.price) * BigInt(i.qty))}
                <button
                  aria-label="Remove line"
                  onClick={() => {
                    update(cart.filter((_, n) => n !== k));
                    setPaid("");
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <h2>Total {money(total)}</h2>
            <Form
              label="Complete sale"
              run={(f) =>
                submit(
                  {
                    branchId,
                    kind: "SALE",
                    items: cart,
                    party: f.party || undefined,
                    cash: decimal(tender > total ? total : tender),
                    shiftId: shift.id,
                  },
                  "Total " +
                    money(total) +
                    " • " +
                    (tender >= total
                      ? "Change " + money(tender - total)
                      : "Credit " + money(total - tender)),
                )
              }
            >
              <Field
                name="party"
                title={tender < total ? "Customer name" : "Customer (optional)"}
                optional={tender >= total}
              />
              <label>
                Cash tendered (PKR)
                <input
                  type="text"
                  inputMode="decimal"
                  value={paid}
                  placeholder={decimal(total)}
                  onChange={(e) => {
                    if (/^\d{0,11}(\.\d{0,2})?$/.test(e.target.value))
                      setPaid(e.target.value);
                  }}
                />
              </label>
              <p>
                {tender < total
                  ? "Credit due " + money(total - tender)
                  : "Change " + money(tender - total)}
              </p>
            </Form>
          </>
        )}
      </article>
    </div>
  );
}
