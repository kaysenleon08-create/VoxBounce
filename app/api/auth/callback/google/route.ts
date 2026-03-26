import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { google } from "googleapis";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const redirectUri = process.env.GOOGLE_REDIRECT_URI;

  const params = request.nextUrl.searchParams;
  const oauthErr = params.get("error");
  if (oauthErr === "access_denied") {
    return NextResponse.redirect(
      new URL(
        `/dashboard?google_error=${encodeURIComponent("Google access was denied. Try Sync again if you want to connect Sheets.")}`,
        origin
      )
    );
  }

  const code = params.get("code");
  const state = params.get("state");

  const cookieStore = await cookies();
  const saved = cookieStore.get("gs_oauth_state")?.value;
  cookieStore.delete("gs_oauth_state");

  if (!clientId || !clientSecret || !redirectUri || !code || !state || !saved || state !== saved) {
    return NextResponse.redirect(
      new URL(
        `/dashboard?google_error=${encodeURIComponent("Invalid or expired sign-in state. Click Sync again.")}`,
        origin
      )
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/auth/login", origin));
  }

  try {
    const oauth2 = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
    const { tokens } = await oauth2.getToken(code);
    if (tokens.refresh_token) {
      const { error: upErr } = await supabase
        .from("profiles")
        .update({ google_oauth_refresh_token: tokens.refresh_token })
        .eq("id", user.id);
      if (upErr) throw upErr;
    }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Google token exchange failed";
    return NextResponse.redirect(new URL(`/dashboard?google_error=${encodeURIComponent(msg)}`, origin));
  }

  return NextResponse.redirect(new URL("/dashboard?google_connected=1", origin));
}
