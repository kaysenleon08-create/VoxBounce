import Link from "next/link";
import { PhoneMissed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function HomePage() {
  return (
    <div className="from-background via-background to-muted/40 flex min-h-full flex-1 flex-col bg-gradient-to-b">
      <header className="flex items-center justify-between px-4 py-5 sm:px-6">
        <span className="text-foreground flex items-center gap-2 text-lg font-bold tracking-tight">
          <span className="bg-primary text-primary-foreground flex size-9 items-center justify-center rounded-xl shadow-sm">
            <PhoneMissed className="size-5" aria-hidden />
          </span>
          VoxBounce
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 pb-16 pt-4 sm:px-6">
        <div className="space-y-6 text-center sm:space-y-8">
          <p className="text-primary text-sm font-semibold uppercase tracking-widest">
            Zero setup
          </p>
          <h1 className="text-foreground text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            Missed calls become qualified leads.
          </h1>
          <p className="text-muted-foreground mx-auto max-w-md text-lg leading-relaxed">
            Your assistant texts callers back instantly — so you never lose another job while
            you&apos;re on a ladder, in court, or with a patient.
          </p>
        </div>

        <Card className="border-0 shadow-lg ring-1 ring-border/60 mt-10 sm:mt-12">
          <CardContent className="flex flex-col gap-4 p-6 sm:p-8">
            <ul className="text-muted-foreground space-y-3 text-left text-base leading-relaxed">
              <li className="flex gap-3">
                <span className="text-primary font-bold">✓</span>
                Live in under a minute
              </li>
              <li className="flex gap-3">
                <span className="text-primary font-bold">✓</span>
                Nothing technical to configure
              </li>
              <li className="flex gap-3">
                <span className="text-primary font-bold">✓</span>
                Works the moment you finish setup
              </li>
            </ul>
            <Button className="w-full" asChild>
              <Link href="/onboarding">Get Started</Link>
            </Button>
            <p className="text-muted-foreground text-center text-sm mt-4">
              New here? You&apos;ll sign in or create an account next.{" "}
              <Link
                href="/auth/login?redirect=%2Fonboarding"
                className="text-primary font-medium underline-offset-4 hover:underline"
              >
                Log in
              </Link>
              {" · "}
              <Link
                href="/auth/sign-up?redirect=%2Fonboarding"
                className="text-primary font-medium underline-offset-4 hover:underline"
              >
                Sign up
              </Link>
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

