import type { Metadata } from "next";
import Link from "next/link";
import { resolveReportAction } from "../actions";
import { ActionForm } from "@/components/form";
import { ListingToggle } from "@/components/toggle";
import { Empty, formatDateTime, Page } from "@/components/ui";
import { listReports } from "@/lib/services/admin";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "Reports" };

export default async function Reports() {
  const rows = await listReports(await requirePage("admin"));
  return (
    <Page title="Listing reports">
      {rows.length ? (
        <ul className="space-y-3">
          {rows.map(({ report: r, title, removed, reporter }) => (
            <li key={r.id} className="card">
              <p className="font-medium">
                <Link className="link" href={`/internships/${r.internshipId}`}>
                  {title}
                </Link>
              </p>
              <p className="muted">
                Reported by {reporter} · {formatDateTime(r.createdAt)} · {r.resolved ? "Resolved" : "Open"}
              </p>
              <p className="my-3 whitespace-pre-line text-sm">{r.reason}</p>
              <div className="flex flex-wrap gap-2">
                <ListingToggle id={r.internshipId} removed={removed} />
                {!r.resolved && (
                  <ActionForm
                    action={resolveReportAction.bind(null, r.id)}
                    submit="Mark resolved"
                    submitClass="btn-quiet"
                    className=""
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No reports" />
      )}
    </Page>
  );
}
