import type { ChatMessage, CustomQuestion, LeadRow, LeadStatus, LeadUrgency } from "@/lib/types/database";
import { mergeCustomQuestions } from "@/lib/custom-questions";
import { formatUsDisplay } from "@/lib/phone-format";

const STATUSES: LeadStatus[] = [
  "New",
  "Qualifying",
  "Qualified",
  "Booked",
  "FollowUp",
  "Lost",
];

const URGENCIES: LeadUrgency[] = ["Emergency", "Soon", "Flexible"];

function parseStatus(v: unknown): LeadStatus {
  if (typeof v === "string" && STATUSES.includes(v as LeadStatus)) return v as LeadStatus;
  return "New";
}

function parseUrgency(v: unknown): LeadUrgency | null {
  if (typeof v === "string" && URGENCIES.includes(v as LeadUrgency)) return v as LeadUrgency;
  return null;
}

function parseChatHistory(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const out: ChatMessage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const role = o.role === "user" || o.role === "assistant" ? o.role : null;
    const content = typeof o.content === "string" ? o.content : "";
    const at = typeof o.at === "string" ? o.at : undefined;
    if (!role || !content) continue;
    out.push({ role, content, at });
  }
  return out;
}

function parseCustomAnswers(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

export function parseProfileRow(row: {
  id: string;
  business_name: string;
  industry: string;
  phone_number: string;
  twilio_phone_sid?: string | null;
  custom_questions: unknown;
  stripe_customer_id: string | null;
  subscription_status: string | null;
  plan_type: string | null;
  current_period_end: string | null;
  google_sheet_id: string | null;
  created_at: string;
  google_oauth_refresh_token?: string | null;
}) {
  return {
    id: row.id,
    business_name: row.business_name,
    industry: row.industry,
    phone_number: row.phone_number,
    twilio_phone_sid: row.twilio_phone_sid ?? null,
    custom_questions: mergeCustomQuestions(row.custom_questions),
    stripe_customer_id: row.stripe_customer_id,
    subscription_status: row.subscription_status,
    plan_type: row.plan_type,
    current_period_end: row.current_period_end,
    google_sheet_id: row.google_sheet_id,
    created_at: row.created_at,
  };
}

export type ParsedProfile = ReturnType<typeof parseProfileRow>;

export function parseLeadRow(row: {
  id: string;
  business_id: string;
  customer_phone: string;
  customer_name: string | null;
  status: string;
  urgency: string | null;
  issue_clean: string | null;
  address: string | null;
  availability: string | null;
  notes: string | null;
  custom_answers: unknown;
  chat_history: unknown;
  created_at: string;
  last_customer_message_at?: string | null;
  follow_up_anchor_at?: string | null;
  follow_up_5m_sent_at?: string | null;
  follow_up_30m_sent_at?: string | null;
  google_sheet_row?: number | null;
}): LeadRow {
  return {
    id: row.id,
    business_id: row.business_id,
    customer_phone: row.customer_phone,
    customer_name: row.customer_name,
    status: parseStatus(row.status),
    urgency: parseUrgency(row.urgency),
    issue_clean: row.issue_clean,
    address: row.address,
    availability: row.availability,
    notes: row.notes,
    custom_answers: parseCustomAnswers(row.custom_answers),
    chat_history: parseChatHistory(row.chat_history),
    created_at: row.created_at,
    last_customer_message_at:
      typeof row.last_customer_message_at === "string" ? row.last_customer_message_at : null,
    follow_up_anchor_at:
      typeof row.follow_up_anchor_at === "string" ? row.follow_up_anchor_at : null,
    follow_up_5m_sent_at:
      typeof row.follow_up_5m_sent_at === "string" ? row.follow_up_5m_sent_at : null,
    follow_up_30m_sent_at:
      typeof row.follow_up_30m_sent_at === "string" ? row.follow_up_30m_sent_at : null,
    google_sheet_row:
      typeof row.google_sheet_row === "number" ? row.google_sheet_row : null,
  };
}

export function worksheetEntries(
  lead: LeadRow,
  questions: CustomQuestion[]
): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [
    { label: "Name", value: lead.customer_name || "—" },
    { label: "Phone", value: formatUsDisplay(lead.customer_phone) },
    { label: "Issue", value: lead.issue_clean || "—" },
    { label: "Urgency", value: lead.urgency || "—" },
    { label: "Address", value: lead.address || "—" },
    { label: "Availability", value: lead.availability || "—" },
    { label: "Notes", value: lead.notes || "—" },
    { label: "Status", value: lead.status },
  ];
  for (const q of questions) {
    const ans = lead.custom_answers[q.id];
    if (ans === undefined || ans === "") continue;
    rows.push({ label: q.text, value: ans });
  }
  return rows;
}
