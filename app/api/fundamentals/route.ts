import { getFundamentalSnapshot } from "../../../server/fundamentals.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 20;

export async function GET() {
  const snapshot = await getFundamentalSnapshot({ env: process.env });
  // No user-supplied provider URL, API credential, or time travel parameter.
  return Response.json(snapshot, { headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
