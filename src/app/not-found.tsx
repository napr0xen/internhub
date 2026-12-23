import Link from "next/link";
import { Page } from "@/components/ui";

export default function NotFound() {
  return (
    <Page title="Page not found" narrow>
      <p className="muted">It may have been removed, or you may not have access to it.</p>
      <Link className="btn mt-4" href="/">
        Go to the home page
      </Link>
    </Page>
  );
}
