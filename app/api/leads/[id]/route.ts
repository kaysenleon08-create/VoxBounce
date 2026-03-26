import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { parseLeadRow } from "@/lib/leads-parse";
import { syncLeadToGoogleSheet } from "@/lib/sync-lead-sheet";
import type { LeadStatus } from "@/lib/types/database";

const STATUSES: LeadStatus[] = [
  "New",
  "Qualifying",
  "Qualified",
  "Booked",
  "FollowUp",
  "Lost",
];

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("leads")
    .select("*")
    .eq("id", id)
    .eq("business_id", user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ lead: parseLeadRow(data) });
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const patch: Record<string, unknown> = {};

  if ("status" in body) {
    const s = body.status;
    if (typeof s !== "string" || !STATUSES.includes(s as LeadStatus)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    patch.status = s;
  }

  if ("customer_name" in body && typeof body.customer_name === "string") {
    patch.customer_name = body.customer_name.trim() || null;
  }
  if ("issue_clean" in body && typeof body.issue_clean === "string") {
    patch.issue_clean = body.issue_clean.trim() || null;
  }
  if ("notes" in body && typeof body.notes === "string") {
    patch.notes = body.notes.trim() || null;
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("leads")
    .update(patch)
    .eq("id", id)
    .eq("business_id", user.id)
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const lead = parseLeadRow(data);
  await syncLeadToGoogleSheet(lead);

  const { data: refreshed } = await supabase.from("leads").select("*").eq("id", id).single();

  return NextResponse.json({ lead: refreshed ? parseLeadRow(refreshed) : lead });
}
