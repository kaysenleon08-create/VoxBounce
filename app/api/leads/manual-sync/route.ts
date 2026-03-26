import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { appendSheet1RowsOAuth, extractSpreadsheetId } from "@/lib/google-sheets";

function sheetsErrorMessage(err: unknown): string {
  const e = err as { code?: number; message?: string; errors?: { message?: string }[] };
  const msg = e?.errors?.[0]?.message || e?.message || String(err);
  if (e?.code === 404 || /not found/i.test(msg)) {
    return "Spreadsheet not found. Check your Sheet ID or that the sheet still exists.";
  }
  if (e?.code === 403 || /forbidden|insufficient/i.test(msg)) {
    return "Cannot access this spreadsheet. Connect Google again or verify the Sheet ID.";
  }
  if (/invalid/i.test(msg) && /spreadsheet/i.test(msg)) {
    return "Invalid Google Sheet ID. Paste the ID from the sheet URL.";
  }
  return msg || "Google Sheets request failed";
}

export async function POST(req: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ success: false, error: "Not authenticated" }, { status: 401 });
    }

    const rawText = await req.text();
    let bodyGoogleSheetId = "";
    if (rawText) {
      try {
        const parsed = JSON.parse(rawText) as { google_sheet_id?: unknown };
        if (typeof parsed.google_sheet_id === "string") {
          bodyGoogleSheetId = parsed.google_sheet_id.trim();
        }
      } catch {
        /* ignore invalid JSON */
      }
    }

    const { data: profile, error: profileErr } = await supabase
      .from("profiles")
      .select("google_sheet_id, business_name")
      .eq("id", user.id)
      .maybeSingle();

    if (profileErr) throw profileErr;

    const { data: oauthRow, error: oauthErr } = await supabase
      .from("profiles")
      .select("google_oauth_refresh_token")
      .eq("id", user.id)
      .maybeSingle();

    const refreshToken =
      oauthErr || !oauthRow ? null : oauthRow.google_oauth_refresh_token;

    if (bodyGoogleSheetId) {
      const prev = (profile?.google_sheet_id ?? "").trim();
      if (bodyGoogleSheetId !== prev) {
        const { error: saveErr } = await supabase
          .from("profiles")
          .update({ google_sheet_id: bodyGoogleSheetId })
          .eq("id", user.id);
        if (saveErr) throw saveErr;
      }
    }

    const sheetId = (bodyGoogleSheetId || (profile?.google_sheet_id ?? "").trim()).trim();

    if (!sheetId) {
      return NextResponse.json({ success: false, error: "No Google Sheet ID set" }, { status: 400 });
    }

    if (!extractSpreadsheetId(sheetId)) {
      return NextResponse.json(
        { success: false, error: "Invalid Google Sheet ID. Copy the ID from the sheet URL (between /d/ and /edit)." },
        { status: 400 }
      );
    }

    if (!refreshToken) {
      return NextResponse.json(
        {
          success: false,
          error: "Google Sheets not connected. Sign in with Google to allow access to your sheet.",
          needsGoogleAuth: true,
          authUrl: "/api/auth/google",
        },
        { status: 403 }
      );
    }

    // Fetch the most recent lead
    const { data: recentLead, error: fetchError } = await supabase
      .from("leads")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1);

    if (fetchError) throw fetchError;
    if (!recentLead || recentLead.length === 0) {
      return NextResponse.json({ success: false, message: "No leads to sync" });
    }

    const lead = recentLead[0];

    const safeLead = {
      name: (lead as { name?: string }).name || profile?.business_name || "Unknown Business",
      business_name: (lead as { business_name?: string }).business_name || profile?.business_name || "Unknown Business",
      customer_name: lead.customer_name || "Unknown Caller",
      customer_phone: lead.customer_phone || "Unknown Phone",
      issue_clean: lead.issue_clean || "No issue provided",
      urgency: lead.urgency || "Flexible",
      status: lead.status || "new",
    };

    console.log("Manual sync triggered");
    console.log("Lead being synced:", safeLead);

    // Skip if already synced
    if (lead.synced_to_google_sheets === true) {
      return NextResponse.json({
        success: true,
        leadId: lead.id,
        lead_id: lead.id,
      });
    }

    try {
      await appendSheet1RowsOAuth(
        sheetId,
        [
          [
            safeLead.customer_name,
            safeLead.customer_phone,
            safeLead.issue_clean,
            safeLead.urgency,
            safeLead.status,
          ],
        ],
        refreshToken
      );
    } catch (sheetErr: unknown) {
      console.error("Manual sync Sheets error:", sheetErr);
      return NextResponse.json(
        { success: false, error: sheetsErrorMessage(sheetErr) },
        { status: 400 }
      );
    }

    // Mark as synced
    await supabase
      .from("leads")
      .update({ synced_to_google_sheets: true })
      .eq("id", lead.id);

    console.log("Lead synced successfully:", safeLead);

    return NextResponse.json({
      success: true,
      leadId: lead.id,
      lead_id: lead.id,
    });
  } catch (err: any) {
    console.error("Manual sync error:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Unknown error" },
      { status: 500 }
    );
  }
}
