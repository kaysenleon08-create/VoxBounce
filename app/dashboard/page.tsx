import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loginUrlWithRedirect } from "@/lib/auth/redirect-path";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { parseLeadRow, parseProfileRow } from "@/lib/leads-parse";

export const metadata = {
  title: "Dashboard — VoxBounce",
  description: "Your leads and assistant at a glance.",
};

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(loginUrlWithRedirect("/dashboard"));
  }

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (
    !profileRow?.business_name?.trim() ||
    !profileRow?.phone_number?.trim()
  ) {
    redirect("/onboarding");
  }

  const profile = parseProfileRow(profileRow);

  const { data: leadsRows } = await supabase
    .from("leads")
    .select("*")
    .eq("business_id", user.id)
    .order("created_at", { ascending: false });

  const leads = (leadsRows ?? []).map((row) => parseLeadRow(row));

  return <DashboardView profile={profile} leads={leads} />;
}
