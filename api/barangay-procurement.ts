import { syncBarangayBacIndex } from "../src/bacSync";

export const config = { runtime: "edge" };

export async function GET(request: Request): Promise<Response> {
  const slug = new URL(request.url).searchParams.get("slug") ?? "";
  const result = await syncBarangayBacIndex(slug);
  return new Response(JSON.stringify(result), {
    status: result.ok ? 200 : result.error === "Unknown barangay" ? 400 : 502,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": result.ok ? "public, max-age=300, stale-while-revalidate=900" : "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json; charset=utf-8", Allow: "GET" },
    });
  }
  return GET(request);
}
