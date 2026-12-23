import { AppError } from "@/lib/errors";
import { readDocument } from "@/lib/services/profiles";
import { getActor, uuidParam } from "@/lib/session";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = uuidParam((await params).id);
  try {
    const doc = await readDocument(await getActor(), id);
    return new Response(new Uint8Array(doc.data), {
      headers: {
        "Content-Type": doc.mime,
        "Content-Disposition": `${doc.kind === "resume" ? "attachment" : "inline"}; filename="${doc.filename}"`,
        "Cache-Control": doc.kind === "logo" ? "public, max-age=3600" : "private, no-store",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (error) {
    if (error instanceof AppError) return new Response("Not found", { status: 404 });
    throw error;
  }
}
