import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { appendSheet1RowsOAuth, extractSpreadsheetId } from "@/lib/google-sheets";

// Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: Request) {
  try {
    console.log("ROUTE HIT");

    // Read JSON body safely
    const body = await req.json();

    console.log("BODY:", JSON.stringify(body, null, 2));

    // Required fields for NOT NULL constraints
    const { name, business_name, customer_name, customer_phone } = body;

    if (!name || !business_name || !customer_name || !customer_phone) {
      return NextResponse.json(
        { error: "Missing required fields: name, business_name, customer_name, customer_phone" },
        { status: 400 }
      );
    }

    // Insert new lead into Supabase
    const { data: insertedLeads, error: insertError } = await supabase
      .from("leads")
      .insert([
        {
          name,
          business_name,
          customer_name,
          customer_phone,
          // Keep everything else null/optional for now; your other columns stay untouched
        },
      ]);

    if (insertError) throw insertError;

    const admin = createAdminClient();
    const { data: allLeads, error: fetchError } = await admin.from("leads").select("*");

    if (fetchError) throw fetchError;

    if (allLeads && allLeads.length > 0) {
      const byBusiness = new Map<string, typeof allLeads>();
      for (const lead of allLeads) {
        const bid = lead.business_id;
        if (!bid) continue;
        if (!byBusiness.has(bid)) byBusiness.set(bid, []);
        byBusiness.get(bid)!.push(lead);
      }
      for (const [businessId, leads] of byBusiness) {
        const { data: profile } = await admin
          .from("profiles")
          .select("google_sheet_id, google_oauth_refresh_token")
          .eq("id", businessId)
          .maybeSingle();
        const sid = profile?.google_sheet_id;
        const rt = profile?.google_oauth_refresh_token;
        if (!sid || !rt || !extractSpreadsheetId(sid)) continue;
        const values = leads.map((lead) => [
          String(lead.customer_name ?? ""),
          String(lead.customer_phone ?? ""),
          String(lead.issue_clean ?? ""),
          String(lead.urgency ?? ""),
          String(lead.status ?? ""),
        ]);
        await appendSheet1RowsOAuth(sid, values, rt);
      }
    }

    return NextResponse.json({ success: true, data: insertedLeads });
  } catch (err: any) {
    console.error("FULL ERROR:", err);
    return NextResponse.json(
      { error: err?.message || JSON.stringify(err) },
      { status: 500 }
    );
  }
}
