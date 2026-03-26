import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sanitizeCustomQuestionsForSave } from "@/lib/custom-questions";
import { parseProfileRow } from "@/lib/leads-parse";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ profile: null });
  }

  return NextResponse.json({ profile: parseProfileRow(data) });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }

  const custom_questions = (body as { custom_questions?: unknown }).custom_questions;
  if (custom_questions === undefined) {
    return NextResponse.json({ error: "custom_questions required" }, { status: 400 });
  }

  const merged = sanitizeCustomQuestionsForSave(custom_questions);

  const { data, error } = await supabase
    .from("profiles")
    .update({ custom_questions: merged })
    .eq("id", user.id)
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!data) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  return NextResponse.json({ profile: parseProfileRow(data) });
}
