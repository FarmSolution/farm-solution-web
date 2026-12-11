import { API_URL } from "@/lib/api";
import { sessionToken } from "@/lib/session";

const MAX_BYTES = 50 * 1024 * 1024;

// Shapefile zips can be far over the 1 MB Server Action limit, so the browser posts the
// multipart form here and it is streamed to the API with the session's token attached.
export async function POST(request: Request, ctx: RouteContext<"/api/farms/[farm]/shapefile-imports">) {
  const { farm } = await ctx.params;
  const token = await sessionToken();
  if (!token) return error(401, "Your session has ended. Sign in again.");
  if (!/^\d+$/.test(farm)) return error(404, "Farm not found.");
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) {
    return error(413, "The file is larger than 50 MB.", { archive: ["The file is larger than 50 MB."] });
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}/farms/${farm}/shapefile-imports`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "Content-Type": request.headers.get("content-type") ?? "",
      },
      body: request.body,
      duplex: "half",
    } as RequestInit & { duplex: "half" });
  } catch {
    return error(502, "We couldn't reach FarmSolution. Check your connection and try again.");
  }

  return new Response(response.body, {
    status: response.status,
    headers: { "Content-Type": response.headers.get("content-type") ?? "application/json" },
  });
}

function error(status: number, message: string, errors?: Record<string, string[]>) {
  return Response.json({ message, errors }, { status });
}
