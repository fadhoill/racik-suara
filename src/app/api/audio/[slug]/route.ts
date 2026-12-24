import { get } from "@vercel/blob";
import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { sounds } from "@/db/schema";

async function getSoundBlobMeta(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("catalog");

  const [row] = await db
    .select({
      blobPathname: sounds.blobPathname,
      mimeType: sounds.mimeType,
      isActive: sounds.isActive,
    })
    .from(sounds)
    .where(eq(sounds.slug, slug));

  if (!row || !row.isActive) return null;
  return row;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  if (!slug || slug.length > 120) {
    return new Response("Invalid sound slug", { status: 400 });
  }

  const meta = await getSoundBlobMeta(slug);
  if (!meta) {
    return new Response("Sound not found", { status: 404 });
  }

  const ifNoneMatch = request.headers.get("if-none-match") ?? undefined;
  const result = await get(meta.blobPathname, {
    access: "public",
    ifNoneMatch,
  });

  if (!result) {
    return new Response("Audio blob not found", { status: 404 });
  }

  const cacheHeaders = new Headers({
    "Cache-Control":
      "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400",
    ETag: result.blob.etag,
  });

  if (result.statusCode === 304) {
    return new Response(null, { status: 304, headers: cacheHeaders });
  }

  cacheHeaders.set("Content-Type", result.blob.contentType || meta.mimeType);
  cacheHeaders.set("Content-Length", String(result.blob.size));

  return new Response(result.stream, {
    status: 200,
    headers: cacheHeaders,
  });
}
