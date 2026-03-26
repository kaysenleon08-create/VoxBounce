import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import OpenAI from "openai";
import { createAdminClient } from "@/lib/supabase/admin";
import { appendSheet1RowsOAuth, extractSpreadsheetId } from "@/lib/google-sheets";

// Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

function basicCleanIssue(text: string) {
  if (!text) return "";
  return text.slice(0, 80);
}

function basicUrgency(text: string) {
  if (!text) return "Flexible";
  const lower = text.toLowerCase();

  if (
    lower.includes("asap") ||
    lower.includes("urgent") ||
    lower.includes("emergency") ||
    lower.includes("right now")
  ) return "Emergency";

  if (
    lower.includes("soon") ||
    lower.includes("today")
  ) return "Soon";

  return "Flexible";
}

async function aiExtract(text: string) {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return null;
    }

    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You extract structured data from customer messages for local service businesses. Return ONLY valid JSON with keys: issue_clean and urgency. urgency must be one of: Emergency, Soon, Flexible.",
        },
        {
          role: "user",
          content: text,
        },
      ],
      temperature: 0,
    });

    const content = response.choices[0]?.message?.content;

    if (!content) return null;

    return JSON.parse(content);
  } catch (err) {
    console.error("AI parse failed:", err);
    return null;
  }
}

export async function POST(req: Request) {
  console.log("ROUTE HIT"); // Debug

  try {
    // Read JSON body safely
    const body = await req.json();
    console.log("BODY:", JSON.stringify(body, null, 2));

    // Normalize body: always an array of lead objects
    const leadsArray = Array.isArray(body) ? body : [body];

    // Validate required fields for each lead
    for (const lead of leadsArray) {
      const { name, business_name, customer_name, customer_phone } = lead;
      if (!name || !business_name || !customer_name || !customer_phone) {
        return NextResponse.json(
          {
            error:
              "Missing required fields: name, business_name, customer_name, customer_phone",
          },
          { status: 400 }
        );
      }
    }

    const enrichedLeads = await Promise.all(
      leadsArray.map(async (lead) => {
        const rawText =
          lead.issue_clean ||
          lead.message ||
          "";

        let cleanedIssue = basicCleanIssue(rawText);
        let urgency = basicUrgency(rawText);

        // Try AI enhancement
        const aiResult = await aiExtract(rawText);

        if (aiResult?.issue_clean) {
          cleanedIssue = aiResult.issue_clean;
        }

        if (aiResult?.urgency) {
          urgency = aiResult.urgency;
        }

        return {
          ...lead,
          issue_clean: cleanedIssue,
          urgency: urgency,
        };
      })
    );

    // Insert only the new leads into Supabase
    const { data: insertedLeads, error: insertError } = await supabase
      .from("leads")
      .insert(enrichedLeads)
      .select(); // Return the inserted rows only

    if (insertError) throw insertError;

    // --- Google Sheets sync for only the newly inserted leads (per business, OAuth) ---
    if (insertedLeads && insertedLeads.length > 0) {
      try {
        const admin = createAdminClient();
        const byBusiness = new Map<string, typeof insertedLeads>();
        for (const lead of insertedLeads) {
          const bid = (lead as { business_id?: string }).business_id;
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
          const sid = (profile?.google_sheet_id ?? "").trim();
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
      } catch (e) {
        console.error("[sheets] POST /api/leads append", e);
      }
    }

    // Return only the newly inserted leads
    return NextResponse.json({ success: true, data: insertedLeads });
  } catch (err: any) {
    console.error("FULL ERROR:", err);
    return NextResponse.json(
      { error: err?.message || JSON.stringify(err) },
      { status: 500 }
    );
  }
}
