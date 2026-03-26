import { createAdminClient } from "@/lib/supabase/admin";
import type { LeadRow } from "@/lib/types/database";
import { appendLeadRow, leadToSheetRow, updateLeadRow } from "@/lib/google-sheets";

export async function syncLeadToGoogleSheet(lead: LeadRow): Promise<void> {
  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("google_sheet_id, google_oauth_refresh_token")
    .eq("id", lead.business_id)
    .maybeSingle();

  const sheetId = (profile?.google_sheet_id ?? "").trim();
  const refreshToken = profile?.google_oauth_refresh_token;
  if (!sheetId || sheetId === "pending" || !refreshToken) return;

  const row = leadToSheetRow({
    id: lead.id,
    created_at: lead.created_at,
    customer_name: lead.customer_name,
    customer_phone: lead.customer_phone,
    status: lead.status,
    urgency: lead.urgency,
    issue_clean: lead.issue_clean,
    address: lead.address,
    availability: lead.availability,
  });

  try {
    if (lead.google_sheet_row) {
      await updateLeadRow(sheetId, lead.google_sheet_row, row, refreshToken);
    } else {
      const newRow = await appendLeadRow(sheetId, row, refreshToken);
      if (newRow) {
        await admin
          .from("leads")
          .update({ google_sheet_row: newRow })
          .eq("id", lead.id);
      }
    }
  } catch (e) {
    console.error("[sheets] syncLeadToGoogleSheet", e);
  }
}
