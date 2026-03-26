import Link from "next/link";
import { SignOutButton } from "@/components/auth/sign-out-button";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="bg-background flex min-h-full flex-col">
      <header className="flex items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Link href="/dashboard" className="text-lg font-bold tracking-tight">
          VoxBounce
        </Link>
        <div className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/dashboard/billing"
            className="text-muted-foreground hover:text-foreground text-sm font-medium"
          >
            Plan
          </Link>
          <SignOutButton />
        </div>
      </header>
      {children}
    </div>
  );
}
