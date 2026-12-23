import Link from "next/link";
import { isOpen, label, today } from "@/lib/rules";
import type { ListingCard as Listing } from "@/lib/services/internships";
import { formatDate, formatPay, Status } from "./ui";

export function Logo({ id, name, size = 44 }: { id: string | null; name: string; size?: number }) {
  return id ? (
    // Served by our own authorized route, so next/image optimisation is not used.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/files/${id}`}
      alt=""
      width={size}
      height={size}
      className="rounded-md border border-line bg-white object-contain"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-md bg-brand-soft font-semibold text-brand-dark"
      style={{ width: size, height: size }}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export function ListingCard({ listing: l, note }: { listing: Listing; note?: string }) {
  const open = isOpen(l, l.companyStatus);
  return (
    <article className="card flex flex-col gap-3 transition-colors hover:border-brand">
      <div className="flex gap-3">
        <Logo id={l.logoId} name={l.companyName} />
        <div className="min-w-0">
          <h3 className="font-semibold leading-snug">
            <Link href={`/internships/${l.id}`} className="hover:underline">
              {l.title}
            </Link>
          </h3>
          <p className="muted">{l.companyName}</p>
        </div>
      </div>
      <p className="muted">
        {l.location} · {l.location.toLowerCase() !== l.arrangement && `${label(l.arrangement)} · `}{" "}
        {label(l.employmentType)} · {l.durationWeeks} weeks
      </p>
      <p className="font-semibold">{formatPay(l.monthlyPay, l.currency)}</p>
      {note && <p className="text-sm text-brand">{note}</p>}
      <div className="mt-auto flex items-center justify-between gap-2">
        <span className="badge">{l.category}</span>
        {open ? (
          <span className={l.deadline && l.deadline <= today(14) ? "text-sm font-medium text-accent" : "muted"}>
            {l.deadline ? `Apply by ${formatDate(l.deadline)}` : "Open"}
          </span>
        ) : (
          <Status value="closed" />
        )}
      </div>
    </article>
  );
}

export const ListingGrid = ({ children }: { children: React.ReactNode }) => (
  <div className="grid gap-4 md:grid-cols-2">{children}</div>
);
