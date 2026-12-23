import type { Metadata } from "next";
import { markAllReadAction, openNotificationAction } from "@/app/actions";
import { Empty, formatDateTime, Page } from "@/components/ui";
import { listNotifications } from "@/lib/services/notifications";
import { requirePage } from "@/lib/session";

export const metadata: Metadata = { title: "Notifications" };

export default async function Notifications() {
  const rows = await listNotifications(await requirePage());
  return (
    <Page
      title="Notifications"
      narrow
      actions={
        rows.some((n) => !n.readAt) && (
          <form action={markAllReadAction}>
            <button className="btn-quiet">Mark all as read</button>
          </form>
        )
      }
    >
      {rows.length ? (
        <ul className="space-y-2">
          {rows.map((n) => (
            <li
              key={n.id}
              className={`card flex items-center justify-between gap-3 !p-4 ${n.readAt ? "" : "!border-brand !bg-brand-soft"}`}
            >
              <div>
                <p className={n.readAt ? "" : "font-semibold"}>
                  {n.title}
                  {!n.readAt && <span className="sr-only"> (unread)</span>}
                </p>
                <p className="muted">{n.body}</p>
                <p className="muted">{formatDateTime(n.createdAt)}</p>
              </div>
              {/* Opening marks it read; a read one is a plain link. */}
              {n.readAt ? (
                <a className="btn-quiet" href={n.link}>
                  View
                </a>
              ) : (
                <form action={openNotificationAction.bind(null, n.id)}>
                  <button className="btn-quiet">View</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No notifications yet" />
      )}
    </Page>
  );
}
