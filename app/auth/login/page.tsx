import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/auth/redirect-path";
import { LoginForm } from "@/components/auth/login-form";

export const metadata = {
  title: "Log in — VoxBounce",
  description: "Sign in to your VoxBounce account.",
};

type PageProps = {
  searchParams: Promise<{ redirect?: string; error?: string }>;
};

export default async function LoginPage({ searchParams }: PageProps) {
  const { redirect: raw, error: errParam } = await searchParams;
  const redirectTo = safeRedirectPath(raw);
  let callbackError: string | null = null;
  if (typeof errParam === "string" && errParam.trim()) {
    const raw = errParam.trim();
    try {
      callbackError = decodeURIComponent(raw);
    } catch {
      callbackError = raw;
    }
  }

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
        <LoginForm redirectTo={redirectTo} callbackError={callbackError} />
      </div>
    </div>
  );
}
