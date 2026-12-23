import Link from "next/link";
import { isOpen, label, today } from "@/lib/rules";
import type { ListingCard as Listing } from "@/lib/services/internships";
import { formatDate, formatPay, Status } from "./ui";
import { CompanyMark, DeadlineRing } from "./visuals";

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
    <CompanyMark name={name} size={size} />
  );
}

export function ListingCard({ listing: l, note }: { listing: Listing; note?: string }) {
  const open = isOpen(l, l.companyStatus);
  return (
    <article className="card group relative flex flex-col gap-3 transition-[border-color,transform,box-shadow] duration-200 focus-within:border-brand hover:-translate-y-0.5 hover:border-brand hover:shadow-md">
      <div className="flex gap-3">
        <Logo id={l.logoId} name={l.companyName} />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug">
            <Link href={`/internships/${l.id}`} className="after:absolute after:inset-0 group-hover:underline">
              {l.title}
            </Link>
          </h3>
          <p className="muted">{l.companyName}</p>
        </div>
        {open && l.deadline && <DeadlineRing deadline={l.deadline} />}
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
