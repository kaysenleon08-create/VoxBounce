import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/auth/redirect-path";
import { SignUpForm } from "@/components/auth/sign-up-form";

export const metadata = {
  title: "Sign up — VoxBounce",
  description: "Create your VoxBounce account.",
};

type PageProps = {
  searchParams: Promise<{ redirect?: string }>;
};

export default async function SignUpPage({ searchParams }: PageProps) {
  const { redirect: raw } = await searchParams;
  const redirectTo = safeRedirectPath(raw);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/onboarding");
  }

  return (
    <div className="from-background via-background to-muted/40 flex min-h-full flex-1 flex-col bg-gradient-to-b px-4 py-10">
      <header className="mb-8 text-center">
        <Link href="/" className="text-lg font-bold tracking-tight hover:opacity-80">
          VoxBounce
        </Link>
      </header>
      <div className="mx-auto w-full max-w-md flex-1">
        <SignUpForm redirectTo={redirectTo} />
      </div>
    </div>
  );
}
