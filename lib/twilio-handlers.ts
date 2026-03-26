import twilio from "twilio";
import { createAdminClient } from "@/lib/supabase/admin";
import { mergeCustomQuestions } from "@/lib/custom-questions";
import { normalizeToE164 } from "@/lib/phone-format";
import { sendSms } from "@/lib/twilio-sms";
import { runUpdateLeadAi } from "@/lib/ai/update-lead";
import { syncLeadToGoogleSheet } from "@/lib/sync-lead-sheet";
import { parseLeadRow } from "@/lib/leads-parse";
import type { NextRequest } from "next/server";
import type { LeadStatus, LeadUrgency, ProfileRow } from "@/lib/types/database";

function formObject(rawBody: string): Record<string, string> {
  const o: Record<string, string> = {};
  for (const [k, v] of new URLSearchParams(rawBody).entries()) {
    o[k] = v;
  }
  return o;
}

async function findOpenLead(
  admin: ReturnType<typeof createAdminClient>,
  businessId: string,
  customerPhone: string
) {
  const { data } = await admin
    .from("leads")
    .select("*")
    .eq("business_id", businessId)
    .eq("customer_phone", customerPhone)
    .in("status", ["New", "Qualifying", "Qualified", "FollowUp"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

export async function handleTwilioVoice(
  request: NextRequest,
  rawBody: string
): Promise<Response> {
  const hangupXml = () => {
    const vr = new twilio.twiml.VoiceResponse();
    vr.hangup();
    return new Response(vr.toString(), {
      headers: { "Content-Type": "text/xml" },
    });
  };

  try {
    const params = formObject(rawBody);
    // Twilio signature already validated in API route

    const fromRaw = params.From ?? "";
    const from = normalizeToE164(fromRaw);
    const toFromBody = normalizeToE164(params.To ?? "");

    let admin: ReturnType<typeof createAdminClient>;
    try {
      admin = createAdminClient();
    } catch (e) {
      console.error("[voice] createAdminClient", e);
      return hangupXml();
    }

    let profile: ProfileRow | null = null;

    const fetchProfileByPhone = async (phoneE164: string): Promise<ProfileRow | null> => {
      if (!phoneE164) return null;
      try {
        const { data, error } = await admin
          .from("profiles")
          .select("*")
          .eq("phone_number", phoneE164)
          .maybeSingle();
        if (error) console.error("[voice] profiles lookup", error);
        return data as ProfileRow | null;
      } catch (e) {
        console.error("[voice] profiles lookup", e);
        return null;
      }
    };

    try {
      profile = await fetchProfileByPhone(toFromBody);
      if (!profile && params.Called) {
        profile = await fetchProfileByPhone(normalizeToE164(params.Called));
      }
      if (!profile && params.ForwardedFrom) {
        profile = await fetchProfileByPhone(normalizeToE164(params.ForwardedFrom));
      }
    } catch (e) {
      console.error("[voice] profile chain", e);
    }

    const companyName = (profile?.business_name ?? "").trim() || "Your Company";
    const body = `Hey, this is ${companyName}! We saw your call. Can you tell us your service request?`;

    const smsFrom =
      process.env.TWILIO_NUMBER && process.env.TWILIO_NUMBER.trim().length > 0
        ? normalizeToE164(process.env.TWILIO_NUMBER)
        : profile?.phone_number
          ? normalizeToE164(profile.phone_number)
          : toFromBody;

    void (async () => {
      try {
        if (!from) {
          console.error("[voice] missing From");
          return;
        }
        if (!smsFrom) {
          console.error("[voice] missing sender number for SMS");
          return;
        }
        try {
          const r = await sendSms(from, body, smsFrom);
          if (!r.ok) console.error("[voice] sendSms", r.error);
        } catch (e) {
          console.error("[voice] sendSms", e);
        }
        if (!profile) return;
        const now = new Date().toISOString();
        let adminBg: ReturnType<typeof createAdminClient>;
        try {
          adminBg = createAdminClient();
        } catch (e) {
          console.error("[voice] createAdminClient async", e);
          return;
        }
        let lead = await findOpenLead(adminBg, profile.id, from).catch((e) => {
          console.error("[voice] findOpenLead", e);
          return null;
        });
        if (!lead) {
          try {
            const { data: created, error } = await adminBg
              .from("leads")
              .insert({
                business_id: profile.id,
                customer_phone: from,
                status: "New",
                chat_history: [],
                follow_up_anchor_at: now,
                follow_up_5m_sent_at: null,
                follow_up_30m_sent_at: null,
                last_customer_message_at: null,
              })
              .select("*")
              .single();
            if (error || !created) {
              console.error("[voice] lead insert", error);
            } else {
              lead = created;
            }
          } catch (e) {
            console.error("[voice] lead insert", e);
          }
        }
        if (!lead) return;
        try {
          const history = Array.isArray(lead.chat_history) ? [...lead.chat_history] : [];
          history.push({ role: "assistant", content: body, at: now });
          const { error: upErr } = await adminBg
            .from("leads")
            .update({
              chat_history: history,
              follow_up_anchor_at: now,
              follow_up_5m_sent_at: null,
              follow_up_30m_sent_at: null,
            })
            .eq("id", lead.id);
          if (upErr) console.error("[voice] lead update", upErr);
          const { data: fresh } = await adminBg.from("leads").select("*").eq("id", lead.id).single();
          if (fresh) {
            try {
              await syncLeadToGoogleSheet(parseLeadRow(fresh));
            } catch (e) {
              console.error("[voice] syncLeadToGoogleSheet", e);
            }
          }
        } catch (e) {
          console.error("[voice] lead update / sheets", e);
        }
      } catch (e) {
        console.error("[voice] async follow-up", e);
      }
    })().catch((e) => {
      console.error("[voice] async promise", e);
    });

    return hangupXml();
  } catch (e) {
    console.error("[voice] handler", e);
    return hangupXml();
  }
}

export async function handleTwilioSms(
  request: NextRequest,
  rawBody: string
): Promise<Response> {
  const params = formObject(rawBody);
  // Twilio signature already validated in API route

  const from = normalizeToE164(params.From ?? "");
  const to = normalizeToE164(params.To ?? "");
  const inbound = (params.Body ?? "").trim();
  if (!from || !to || !inbound) {
    return new Response("", { status: 200 });
  }

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("*")
    .eq("phone_number", to)
    .maybeSingle();

  if (!profile) {
    return new Response("", { status: 200 });
  }

  const now = new Date().toISOString();
  let lead = await findOpenLead(admin, profile.id, from);

  if (!lead) {
    const { data: created, error } = await admin
      .from("leads")
      .insert({
        business_id: profile.id,
        customer_phone: from,
        status: "New",
        chat_history: [],
        last_customer_message_at: now,
        follow_up_anchor_at: null,
        follow_up_5m_sent_at: null,
        follow_up_30m_sent_at: null,
      })
      .select("*")
      .single();
    if (error || !created) {
      console.error("[sms] lead insert", error);
      return new Response("", { status: 500 });
    }
    lead = created;
  }

  const history = Array.isArray(lead.chat_history) ? [...lead.chat_history] : [];
  history.push({ role: "user", content: inbound, at: now });

  const questions = mergeCustomQuestions(profile.custom_questions);

  const leadJson: Record<string, unknown> = {
    customer_name: lead.customer_name,
    issue_clean: lead.issue_clean,
    urgency: lead.urgency,
    address: lead.address,
    availability: lead.availability,
    custom_answers: lead.custom_answers,
    status: lead.status,
  };

  let ai;
  try {
    ai = await runUpdateLeadAi({
      businessName: profile.business_name ?? "our business",
      customQuestions: questions,
      leadJson,
      latestUserMessage: inbound,
    });
  } catch (e) {
    console.error("[sms] ai", e);
    ai = {
      name: lead.customer_name,
      issue_clean: lead.issue_clean,
      urgency: lead.urgency as LeadUrgency | null,
      address: lead.address,
      availability: lead.availability,
      custom_answers: (lead.custom_answers as Record<string, string>) ?? {},
      status: lead.status as LeadStatus,
      next_message:
        "Thanks for texting — what’s going on so we can get you on the schedule?",
    };
  }

  history.push({ role: "assistant", content: ai.next_message, at: now });

  await admin
    .from("leads")
    .update({
      customer_name: ai.name ?? lead.customer_name,
      issue_clean: ai.issue_clean ?? lead.issue_clean,
      urgency: ai.urgency,
      address: ai.address ?? lead.address,
      availability: ai.availability ?? lead.availability,
      custom_answers: ai.custom_answers,
      status: ai.status,
      chat_history: history,
      last_customer_message_at: now,
      follow_up_anchor_at: null,
      follow_up_5m_sent_at: null,
      follow_up_30m_sent_at: null,
    })
    .eq("id", lead.id);

  await sendSms(from, ai.next_message, to);

  const { data: fresh } = await admin.from("leads").select("*").eq("id", lead.id).single();
  if (fresh) await syncLeadToGoogleSheet(parseLeadRow(fresh));

  const twiml = new twilio.twiml.MessagingResponse();
  return new Response(twiml.toString(), {
    headers: { "Content-Type": "text/xml" },
  });
}
