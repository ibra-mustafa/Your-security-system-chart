import { catalog } from "../../lib/catalog";

export function GET() {
  return Response.json(catalog, {
    headers: {
      "Cache-Control": "public, max-age=300, stale-while-revalidate=3600",
    },
  });
}
