import { createAdminClient } from "@/lib/supabase/admin";
import { sendSms } from "@/lib/twilio-sms";
import { normalizeToE164 } from "@/lib/phone-format";
import { syncLeadToGoogleSheet } from "@/lib/sync-lead-sheet";
import { parseLeadRow } from "@/lib/leads-parse";

function followUpBody(issue: string | null, stage: "5m" | "30m"): string {
  const topic = issue?.trim() ? ` with ${issue.trim().slice(0, 80)}` : "";
  if (stage === "5m") {
    return `Quick follow-up — still need help${topic}? Reply here and we’ll take care of it.`;
  }
  return `Still with you — want us to hold a spot${topic}? Just reply YES or let us know what changed.`;
}

export async function processDueFollowUps(): Promise<{ processed: number }> {
  const admin = createAdminClient();
  const now = new Date().toISOString();

  const { data: leads, error } = await admin
    .from("leads")
    .select(
      "id,business_id,customer_phone,issue_clean,follow_up_anchor_at,follow_up_5m_sent_at,follow_up_30m_sent_at,status,chat_history"
    )
    .not("follow_up_anchor_at", "is", null)
    .in("status", ["New", "Qualifying", "Qualified", "FollowUp"]);

  if (error || !leads?.length) {
    if (error) console.error("[follow-up] query", error.message);
    return { processed: 0 };
  }

  let processed = 0;

  for (const lead of leads) {
    const anchor = lead.follow_up_anchor_at
      ? new Date(lead.follow_up_anchor_at).getTime()
      : 0;
    if (!anchor) continue;

    const due5 =
      !lead.follow_up_5m_sent_at && Date.now() >= anchor + 5 * 60 * 1000;
    const due30 =
      Boolean(lead.follow_up_5m_sent_at) &&
      !lead.follow_up_30m_sent_at &&
      Date.now() >= anchor + 30 * 60 * 1000;

    if (!due5 && !due30) continue;

    const { data: profile } = await admin
      .from("profiles")
      .select("phone_number")
      .eq("id", lead.business_id)
      .maybeSingle();

    const fromNum = profile?.phone_number;
    if (!fromNum) continue;

    const to = normalizeToE164(lead.customer_phone);
    if (!to) continue;

    const stage = due5 ? "5m" : "30m";
    const body = followUpBody(lead.issue_clean, stage);

    const sent = await sendSms(to, body, normalizeToE164(fromNum));
    if (!sent.ok) continue;

    const history = Array.isArray(lead.chat_history) ? [...lead.chat_history] : [];
    history.push({
      role: "assistant",
      content: body,
      at: now,
    });

    const patch =
      stage === "5m"
        ? { follow_up_5m_sent_at: now, chat_history: history }
        : { follow_up_30m_sent_at: now, chat_history: history };

    await admin.from("leads").update(patch).eq("id", lead.id);

    const { data: updated } = await admin.from("leads").select("*").eq("id", lead.id).single();
    if (updated) await syncLeadToGoogleSheet(parseLeadRow(updated));

    processed += 1;
  }

  return { processed };
}
