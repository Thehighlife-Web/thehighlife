import { googlePlaceId } from "@/data/site";
import { loadGoogleReviews, type GoogleReviews } from "@/lib/google-reviews";

export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };

// Share simultaneous reads in this worker, without retaining Google's content.
let pending: Promise<GoogleReviews | null> | undefined;

export async function GET(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json(null, { status: 403, headers });
  }
  const purpose = request.headers.get("sec-purpose") ?? request.headers.get("purpose");
  if (purpose?.includes("prefetch")) return new Response(null, { status: 204, headers });

  // Only the store's own listing can be queried. The key stays on the server.
  pending ??= loadGoogleReviews(googlePlaceId, process.env.GOOGLE_PLACES_API_KEY)
    .finally(() => { pending = undefined; });
  const data = await pending;
  return Response.json(data, { status: data ? 200 : 503, headers });
}

// Avoid a billable Places lookup when a crawler checks response headers.
export function HEAD() {
  return new Response(null, { headers });
}
