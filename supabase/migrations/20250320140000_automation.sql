-- Automation: Twilio metadata, follow-up tracking, sheet row pointer

alter table public.profiles
  add column if not exists twilio_phone_sid text;

alter table public.leads
  add column if not exists last_customer_message_at timestamptz,
  add column if not exists follow_up_anchor_at timestamptz,
  add column if not exists follow_up_5m_sent_at timestamptz,
  add column if not exists follow_up_30m_sent_at timestamptz,
  add column if not exists google_sheet_row integer;

create index if not exists leads_follow_up_cron_idx
  on public.leads (business_id, follow_up_anchor_at)
  where follow_up_anchor_at is not null;
