import OpenAI from "openai";
import type { CustomQuestion } from "@/lib/types/database";
import type { LeadStatus, LeadUrgency } from "@/lib/types/database";

export type UpdateLeadResult = {
  name: string | null;
  issue_clean: string | null;
  urgency: LeadUrgency | null;
  address: string | null;
  availability: string | null;
  custom_answers: Record<string, string>;
  status: LeadStatus;
  next_message: string;
};

const URGENCIES: LeadUrgency[] = ["Emergency", "Soon", "Flexible"];
const STATUSES: LeadStatus[] = [
  "New",
  "Qualifying",
  "Qualified",
  "Booked",
  "FollowUp",
  "Lost",
];

function coerceUrgency(v: unknown): LeadUrgency | null {
  if (typeof v !== "string") return null;
  return URGENCIES.includes(v as LeadUrgency) ? (v as LeadUrgency) : null;
}

function coerceStatus(v: unknown, fallback: LeadStatus): LeadStatus {
  if (typeof v !== "string") return fallback;
  return STATUSES.includes(v as LeadStatus) ? (v as LeadStatus) : fallback;
}

function coerceRecord(v: unknown): Record<string, string> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const o: Record<string, string> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    if (typeof val === "string" && val.trim()) o[k] = val.trim();
  }
  return o;
}

export async function runUpdateLeadAi(input: {
  businessName: string;
  customQuestions: CustomQuestion[];
  leadJson: Record<string, unknown>;
  latestUserMessage: string;
}): Promise<UpdateLeadResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  const currentStatus = coerceStatus(input.leadJson.status, "New");

  const questionsBlock = input.customQuestions
    .map(
      (q) =>
        `- id "${q.id}" (${q.required ? "required" : "optional"}): ${q.text}`
    )
    .join("\n");

  const system = `You are a friendly SMS assistant for a local service business (${input.businessName}).
Rules:
- Reply with exactly ONE short question at a time in next_message (max 2 sentences, human tone).
- Extract structured fields from the full conversation when possible.
- For urgency use only: Emergency, Soon, Flexible, or null if unknown.
- For status use: New, Qualifying, Qualified, Booked, FollowUp, Lost — advance logically (e.g. Qualifying while gathering info).
- custom_answers: map question id -> answer text only for questions you have a clear answer for; skip unknowns.
- Never mention AI, APIs, or internal tools.`;

  const user = `Custom questions (defaults first, then custom):\n${questionsBlock}\n\nCurrent lead JSON:\n${JSON.stringify(input.leadJson, null, 2)}\n\nLatest inbound SMS from customer:\n${input.latestUserMessage}\n\nReturn JSON only with keys: name, issue_clean, urgency, address, availability, custom_answers (object), status, next_message.`;

  if (!apiKey) {
    return {
      name: typeof input.leadJson.customer_name === "string" ? input.leadJson.customer_name : null,
      issue_clean:
        typeof input.leadJson.issue_clean === "string" ? input.leadJson.issue_clean : null,
      urgency: coerceUrgency(input.leadJson.urgency),
      address: typeof input.leadJson.address === "string" ? input.leadJson.address : null,
      availability:
        typeof input.leadJson.availability === "string" ? input.leadJson.availability : null,
      custom_answers: coerceRecord(input.leadJson.custom_answers),
      status: currentStatus === "New" ? "Qualifying" : currentStatus,
      next_message:
        "Thanks for texting us — what’s going on so we can get you on the schedule?",
    };
  }

  const openai = new OpenAI({ apiKey });

  const completion = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
    temperature: 0.4,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) {
    throw new Error("Empty AI response");
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    throw new Error("Invalid AI JSON");
  }

  const next_message =
    typeof parsed.next_message === "string" && parsed.next_message.trim()
      ? parsed.next_message.trim().slice(0, 500)
      : "What’s the best number to reach you, and what do you need help with?";

  return {
    name: typeof parsed.name === "string" ? parsed.name.trim() || null : null,
    issue_clean:
      typeof parsed.issue_clean === "string" ? parsed.issue_clean.trim() || null : null,
    urgency: coerceUrgency(parsed.urgency),
    address: typeof parsed.address === "string" ? parsed.address.trim() || null : null,
    availability:
      typeof parsed.availability === "string" ? parsed.availability.trim() || null : null,
    custom_answers: {
      ...coerceRecord(input.leadJson.custom_answers),
      ...coerceRecord(parsed.custom_answers),
    },
    status: coerceStatus(parsed.status, currentStatus),
    next_message,
  };
}
