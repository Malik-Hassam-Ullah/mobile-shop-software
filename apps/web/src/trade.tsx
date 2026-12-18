import React, { useState } from "react";
import type { Action, Doc, Snapshot } from "../../../packages/contracts/retail";
export type Context = {
  s: Snapshot;
  branchId: string;
  base: string;
  submit: (a: Action, summary: string) => void;
};
export const cents = (s = "0") => {
  const [whole, frac = ""] = s.replace("-", "").split(".");
  return (
    (BigInt(whole || 0) * 100n + BigInt(frac.padEnd(2, "0").slice(0, 2))) *
    (s.startsWith("-") ? -1n : 1n)
  );
};
export const decimal = (n: bigint) =>
  (n < 0n ? "-" : "") +
  String((n < 0n ? -n : n) / 100n) +
  "." +
  String((n < 0n ? -n : n) % 100n).padStart(2, "0");
export function money(n: string | bigint) {
  const value = typeof n === "string" ? cents(n) : n;
  const [whole, frac] = decimal(value < 0n ? -value : value).split(".");
  return (
    (value < 0n ? "−" : "") +
    "Rs " +
    BigInt(whole).toLocaleString("en-US") +
    (frac === "00" ? "" : "." + frac)
  );
}
export function sum<T>(rows: T[], value: (x: T) => bigint) {
  return rows.reduce((n, x) => n + value(x), 0n);
}
export function balance(s: Snapshot, doc: Doc) {
  const linked = s.docs.filter((d) => d.original === doc.id);
  return linked.some((d) => d.kind === "RETURN")
    ? 0n
    : cents(doc.total) -
        (doc.kind === "SALE" ? 1n : -1n) * cents(doc.cash) -
        sum(linked, (d) => cents(d.total));
}
export const date = (timestamp: string) =>
  new Date(timestamp).toLocaleString("en-GB", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
export const day = (timestamp: string) =>
  new Date(timestamp).toLocaleDateString("sv-SE", { timeZone: "Asia/Karachi" });
export const can = (s: Snapshot, k: string) => s.grants.includes("post." + k);
export function Table({
  head,
  rows,
  empty = "No records yet.",
}: {
  head: string[];
  rows: React.ReactNode[][];
  empty?: string;
}) {
  const [page, set] = useState(0);
  const index = Math.min(page, Math.max(0, Math.ceil(rows.length / 25) - 1));
  if (!rows.length) return <p className="zero">{empty}</p>;
  return (
    <>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(index * 25, index * 25 + 25).map((r, i) => (
              <tr key={i}>
                {r.map((v, j) => (
                  <td key={j}>{v}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 25 && (
        <div className="bar">
          <button disabled={!index} onClick={() => set(index - 1)}>
            Previous
          </button>
          Page {index + 1} of {Math.ceil(rows.length / 25)}
          <button
            disabled={(index + 1) * 25 >= rows.length}
            onClick={() => set(index + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
export function Form({
  children,
  run,
  label,
}: {
  children: React.ReactNode;
  run: (data: Record<string, string>) => void;
  label: string;
}) {
  return (
    <form
      className="tradeForm"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          Object.fromEntries(new FormData(e.currentTarget)) as Record<
            string,
            string
          >,
        );
      }}
    >
      {children}
      <button className="act" type="submit">
        {label}
      </button>
    </form>
  );
}
export function Field({
  name,
  title,
  number,
  optional = false,
  initial,
  pattern,
  minimum = "0.01",
}: {
  name: string;
  title: string;
  number?: boolean;
  optional?: boolean;
  initial?: string;
  pattern?: string;
  minimum?: string;
}) {
  return (
    <label>
      {title}
      <input
        name={name}
        required={!optional}
        type={number ? "number" : "text"}
        defaultValue={initial}
        min={number ? minimum : undefined}
        step={number ? "0.01" : undefined}
        maxLength={100}
        pattern={pattern}
      />
    </label>
  );
}
export function Quantity({ serial }: { serial: boolean }) {
  return (
    <label>
      Quantity
      <input
        key={String(serial)}
        name="qty"
        type="number"
        min="1"
        max="9999"
        readOnly={serial}
        defaultValue="1"
        required
      />
    </label>
  );
}
export function BranchHint() {
  return (
    <p className="zero">Choose a shop in the branch selector above to start.</p>
  );
}
