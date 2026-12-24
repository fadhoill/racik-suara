import { getCatalog } from "@/lib/catalog";

export async function GET() {
  const catalog = await getCatalog();
  return Response.json(catalog);
}
