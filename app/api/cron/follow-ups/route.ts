import type { NextRequest } from "next/server";
import { processDueFollowUps } from "@/lib/follow-up-runner";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const q = request.nextUrl.searchParams.get("secret");
  const bearer = request.headers.get("authorization");
  const bearerOk = secret && bearer === `Bearer ${secret}`;
  const queryOk = secret && q === secret;
  if (!secret || (!bearerOk && !queryOk)) {
    return new Response("Unauthorized", { status: 401 });
  }
  const { processed } = await processDueFollowUps();
  return Response.json({ ok: true, processed });
}
