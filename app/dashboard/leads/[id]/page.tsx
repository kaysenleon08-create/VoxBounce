import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loginUrlWithRedirect } from "@/lib/auth/redirect-path";
import { LeadDetailView } from "@/components/dashboard/lead-detail-view";
import { parseLeadRow, parseProfileRow } from "@/lib/leads-parse";

type PageProps = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: PageProps) {
  const { id } = await params;
  return {
    title: `Lead — VoxBounce`,
    description: `Lead ${id.slice(0, 8)}…`,
  };
}

export default async function LeadDetailPage({ params }: PageProps) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(loginUrlWithRedirect(`/dashboard/leads/${id}`));
  }

  const { data: leadRow, error: leadErr } = await supabase
    .from("leads")
    .select("*")
    .eq("id", id)
    .eq("business_id", user.id)
    .maybeSingle();

  if (leadErr || !leadRow) {
    notFound();
  }

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!profileRow) {
    notFound();
  }

  const profile = parseProfileRow(profileRow);
  const lead = parseLeadRow(leadRow);

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-2 sm:px-6">
      <Link
        href="/dashboard"
        className="text-muted-foreground hover:text-foreground mb-4 inline-block text-sm font-medium"
      >
        ← Back to leads
      </Link>
      <LeadDetailView lead={lead} questions={profile.custom_questions} />
    </div>
  );
}
