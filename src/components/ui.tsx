import Link from "next/link";
import type { ReactNode } from "react";
import { label } from "@/lib/rules";
import { EmptyRoute } from "./visuals";

export function Page({
  title,
  intro,
  actions,
  children,
  narrow,
}: {
  title: string;
  intro?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  narrow?: boolean;
}) {
  return (
    <div className={`wrap py-8 ${narrow ? "max-w-2xl" : ""}`}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>{title}</h1>
          {intro && <div className="muted mt-1">{intro}</div>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-line bg-white p-8 text-center">
      <EmptyRoute />
      <p className="font-medium">{title}</p>
      {children && <div className="muted mt-2">{children}</div>}
    </div>
  );
}

const TONES: Record<string, string> = {
  accepted: "bg-emerald-100 text-emerald-900",
  published: "bg-emerald-100 text-emerald-900",
  active: "bg-emerald-100 text-emerald-900",
  interview: "bg-indigo-100 text-indigo-900",
  shortlisted: "bg-sky-100 text-sky-900",
  under_review: "bg-amber-100 text-amber-900",
  paused: "bg-amber-100 text-amber-900",
  rejected: "bg-red-100 text-red-900",
  suspended: "bg-red-100 text-red-900",
  disabled: "bg-red-100 text-red-900",
  removed: "bg-red-100 text-red-900",
};
export const Status = ({ value }: { value: string }) => (
  <span
    className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${TONES[value] ?? "bg-stone-200 text-stone-800"}`}
  >
    {label(value)}
  </span>
);

export const Stat = ({ name, value, href }: { name: string; value: ReactNode; href?: string }) => {
  const body = (
    <>
      <div className="muted">{name}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${value === 0 ? "text-muted" : ""}`}>{value}</div>
    </>
  );
  return href ? <Link href={href}>{body}</Link> : <div>{body}</div>;
};

/** Horizontal bars with the number written next to each, so the chart is readable without color or hover. */
export function Bars({ rows }: { rows: { name: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.name} className="grid grid-cols-[8rem_1fr_3rem] items-center gap-3 text-sm">
          <span className="truncate">{r.name}</span>
          <span className="h-3 rounded bg-line/60" aria-hidden>
            <span className="grow block h-3 rounded bg-brand" style={{ width: `${(r.value / max) * 100}%` }} />
          </span>
          <span className={`text-right tabular-nums ${r.value ? "font-medium" : "text-muted"}`}>{r.value}</span>
        </li>
      ))}
    </ul>
  );
}

export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-white">
      <table className="w-full min-w-[36rem] text-left text-sm [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-2 [&_tr]:border-b [&_tr]:border-line">
        <thead className="bg-paper text-muted">
          <tr>
            {head.map((h) => (
              <th key={h} className="font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Pager({
  page,
  pages,
  params,
  path,
}: {
  page: number;
  pages: number;
  params: Record<string, string | undefined>;
  path: string;
}) {
  if (pages <= 1) return null;
  const href = (n: number) => {
    const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1]));
    q.set("page", String(n));
    return `${path}?${q}`;
  };
  return (
    <nav aria-label="Pagination" className="mt-6 flex items-center justify-between">
      {page > 1 ? (
        <Link className="btn-quiet" href={href(page - 1)}>
          Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="muted">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link className="btn-quiet" href={href(page + 1)}>
          Next
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

export const formatDate = (value: Date | string | null) =>
  value ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(value)) : "—";
export const formatDateTime = (value: Date | string) =>
  `${new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(value))} UTC`;
export const formatPay = (amount: number | null, currency: string) =>
  amount === null
    ? "Compensation not stated"
    : amount === 0
      ? "Unpaid"
      : `${new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount)} / month`;
