export type LeadStatus =
  | "New"
  | "Qualifying"
  | "Qualified"
  | "Booked"
  | "FollowUp"
  | "Lost";

export type LeadUrgency = "Emergency" | "Soon" | "Flexible";

export type CustomQuestion = {
  id: string;
  text: string;
  required: boolean;
  isDefault?: boolean;
};

export type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  at?: string;
};

export type ProfileRow = {
  id: string;
  business_name: string;
  industry: string;
  phone_number: string;
  twilio_phone_sid: string | null;
  custom_questions: CustomQuestion[];
  stripe_customer_id: string | null;
  subscription_status: string | null;
  plan_type: string | null;
  current_period_end: string | null;
  google_sheet_id: string | null;
  google_oauth_refresh_token: string | null;
  created_at: string;
};

export type LeadRow = {
  id: string;
  business_id: string;
  customer_phone: string;
  customer_name: string | null;
  status: LeadStatus;
  urgency: LeadUrgency | null;
  issue_clean: string | null;
  address: string | null;
  availability: string | null;
  notes: string | null;
  custom_answers: Record<string, string>;
  chat_history: ChatMessage[];
  created_at: string;
  last_customer_message_at: string | null;
  follow_up_anchor_at: string | null;
  follow_up_5m_sent_at: string | null;
  follow_up_30m_sent_at: string | null;
  google_sheet_row: number | null;
};
