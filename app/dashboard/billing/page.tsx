import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loginUrlWithRedirect } from "@/lib/auth/redirect-path";
import { PlanCheckoutButtons } from "@/components/billing/plan-checkout-buttons";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "Plan — VoxBounce",
  description: "Simple pricing for your assistant.",
};

export default async function BillingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(loginUrlWithRedirect("/dashboard/billing"));
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("subscription_status,plan_type,current_period_end")
    .eq("id", user.id)
    .maybeSingle();

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6">
      <Link
        href="/dashboard"
        className="text-muted-foreground hover:text-foreground mb-6 inline-block text-sm font-medium"
      >
        ← Dashboard
      </Link>

      <h1 className="text-2xl font-bold tracking-tight">Your plan</h1>
      <p className="text-muted-foreground mt-2 max-w-xl text-base leading-relaxed">
        Pick the plan that fits your volume. Everything runs automatically — missed-call texts,
        SMS replies, and follow-ups.
      </p>

      {profile?.subscription_status && (
        <Card className="border-0 bg-muted/40 ring-1 ring-border/50 mt-8">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Current status</CardTitle>
            <CardDescription>
              {profile.plan_type ? `${profile.plan_type} · ` : ""}
              {profile.subscription_status}
              {profile.current_period_end
                ? ` · Renews ${new Date(profile.current_period_end).toLocaleDateString()}`
                : ""}
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <div className="mt-10">
        <PlanCheckoutButtons />
      </div>
    </div>
  );
}
