import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loginUrlWithRedirect } from "@/lib/auth/redirect-path";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";

export const metadata = {
  title: "Setup — VoxBounce",
  description: "Set up your assistant in under a minute.",
};

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(loginUrlWithRedirect("/onboarding"));
  }

  const { data: p } = await supabase
    .from("profiles")
    .select("business_name,phone_number")
    .eq("id", user.id)
    .maybeSingle();

  if (p?.business_name?.trim() && p?.phone_number?.trim()) {
    redirect("/dashboard");
  }

  return (
    <div className="bg-background flex min-h-full flex-1 flex-col">
      <header className="flex items-center justify-center px-4 py-5">
        <span className="text-lg font-bold tracking-tight">VoxBounce</span>
      </header>
      <OnboardingFlow />
    </div>
  );
}
