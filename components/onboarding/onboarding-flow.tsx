"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, CheckCircle2, PhoneForwarded } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { finalizeOnboarding, prepareLiveProfile } from "@/app/actions/onboarding";
import { formatUsDisplay } from "@/lib/phone-format";

const INDUSTRIES = [
  { id: "home-services", label: "Home services" },
  { id: "legal", label: "Legal" },
  { id: "real-estate", label: "Real estate" },
  { id: "health", label: "Health & wellness" },
  { id: "automotive", label: "Automotive" },
  { id: "other", label: "Other" },
] as const;

type Step = "name" | "industry" | "loading" | "live";

export function OnboardingFlow() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("name");
  const [businessName, setBusinessName] = useState("");
  const [industry, setIndustry] = useState<string | null>(null);
  const [assistantNumber, setAssistantNumber] = useState("");
  const [sheetsSync, setSheetsSync] = useState(false);
  const [prepError, setPrepError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);

  useEffect(() => {
    if (step !== "loading" || !industry) return;
    let cancelled = false;
    setPrepError(null);

    const minDelay = new Promise((r) => setTimeout(r, 2000));

    void (async () => {
      const res = await prepareLiveProfile({
        businessName: businessName.trim(),
        industry,
      });
      await minDelay;
      if (cancelled) return;
      if (!res.ok) {
        setPrepError(res.error);
        setStep("industry");
        return;
      }
      setAssistantNumber(res.data.phoneNumber);
      setStep("live");
    })();

    return () => {
      cancelled = true;
    };
  }, [step, businessName, industry]);

  const canContinueName = businessName.trim().length >= 2;
  const canContinueIndustry = Boolean(industry);

  const finishToDashboard = useCallback(async () => {
    setFinishing(true);
    const res = await finalizeOnboarding({ sheetsSync });
    setFinishing(false);
    if (!res.ok) {
      setPrepError(res.error);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }, [router, sheetsSync]);

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8 sm:py-10">
      {prepError && step === "industry" && (
        <p
          className="border-destructive/30 bg-destructive/10 text-destructive rounded-xl border px-4 py-3 text-sm"
          role="alert"
        >
          {prepError}
        </p>
      )}

      {step === "name" && (
        <Card className="border-0 shadow-md ring-1 ring-border/60">
          <CardHeader className="space-y-2">
            <CardTitle className="text-2xl">What&apos;s your business called?</CardTitle>
            <CardDescription className="text-base">
              We&apos;ll use this when we text your callers.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <div className="space-y-2">
              <Label htmlFor="biz" className="sr-only">
                Business name
              </Label>
              <Input
                id="biz"
                autoComplete="organization"
                placeholder="e.g. Brightside Plumbing"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                autoFocus
              />
            </div>
            <Button
              type="button"
              className="w-full"
              disabled={!canContinueName}
              onClick={() => setStep("industry")}
            >
              Continue
            </Button>
          </CardContent>
        </Card>
      )}

      {step === "industry" && (
        <Card className="border-0 shadow-md ring-1 ring-border/60">
          <CardHeader className="space-y-2">
            <CardTitle className="text-2xl">What do you do?</CardTitle>
            <CardDescription className="text-base">
              Pick the closest match. You can change this later.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {INDUSTRIES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setIndustry(item.id)}
                  className={cn(
                    "min-h-14 rounded-2xl border-2 px-4 text-left text-base font-medium transition-colors",
                    industry === item.id
                      ? "border-primary bg-primary/10 text-foreground"
                      : "border-border bg-muted/30 hover:bg-muted/50"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <Button
              type="button"
              className="w-full"
              disabled={!canContinueIndustry}
              onClick={() => setStep("loading")}
            >
              Continue
            </Button>
          </CardContent>
        </Card>
      )}

      {step === "loading" && (
        <Card className="border-0 shadow-md ring-1 ring-border/60">
          <CardContent
            className="flex flex-col items-center gap-6 py-16 text-center"
            role="status"
            aria-live="polite"
            aria-busy="true"
          >
            <div className="flex size-16 items-center justify-center rounded-2xl bg-primary/10">
              <Loader2 className="size-9 animate-spin text-primary" aria-hidden />
            </div>
            <div className="space-y-2">
              <p className="text-xl font-semibold">Setting up your assistant…</p>
              <p className="text-muted-foreground text-base leading-relaxed">
                Almost there. This usually takes a few seconds.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {step === "live" && (
        <div className="flex flex-col gap-5">
          <Card className="border-0 bg-primary/5 shadow-md ring-1 ring-primary/20">
            <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-sm">
                <CheckCircle2 className="size-8" aria-hidden />
              </div>
              <p className="text-2xl font-bold tracking-tight">You&apos;re Live 🎉</p>
              <p className="text-muted-foreground max-w-xs text-base">
                Your assistant is ready to catch missed calls.
              </p>
              <div className="mt-2 w-full max-w-sm rounded-2xl border-2 border-dashed border-primary/30 bg-background px-4 py-5">
                <p className="text-muted-foreground text-sm font-medium">Your number</p>
                <p className="mt-1 font-mono text-2xl font-semibold tracking-wide">
                  {formatUsDisplay(assistantNumber)}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-md ring-1 ring-border/60">
            <CardHeader>
              <div className="flex items-center gap-2">
                <PhoneForwarded className="text-primary size-5" aria-hidden />
                <CardTitle className="text-lg">Call forwarding</CardTitle>
              </div>
              <CardDescription className="text-base font-medium leading-relaxed text-foreground/90">
                To capture missed calls, forward calls you don&apos;t answer to this number.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="list-decimal space-y-3 pl-5 text-base leading-relaxed text-foreground/90">
                <li>
                  Open <strong>phone settings</strong> on your device.
                </li>
                <li>
                  Tap <strong>Call Forwarding</strong>.
                </li>
                <li>
                  Turn <strong>ON</strong>.
                </li>
                <li>
                  Select <strong>Forward when unanswered</strong>.
                </li>
                <li>
                  Paste your new number:{" "}
                  <strong className="font-mono">{formatUsDisplay(assistantNumber)}</strong>
                </li>
              </ol>
            </CardContent>
          </Card>

          <Card className="border-0 shadow-md ring-1 ring-border/60">
            <CardContent className="flex items-center justify-between gap-4 py-5">
              <div className="space-y-1 pr-2">
                <p className="text-base font-semibold">Google Sheets sync</p>
                <p className="text-muted-foreground text-sm leading-snug">
                  We&apos;ll create a spreadsheet for you and keep every lead in sync automatically.
                </p>
              </div>
              <Switch
                checked={sheetsSync}
                onCheckedChange={setSheetsSync}
                aria-label="Enable Google Sheets sync"
              />
            </CardContent>
          </Card>

          {prepError && (
            <p className="text-destructive text-center text-sm" role="alert">
              {prepError}
            </p>
          )}

          <Button
            type="button"
            className="w-full"
            onClick={() => void finishToDashboard()}
            disabled={finishing}
          >
            {finishing ? "Saving…" : "Go to dashboard"}
          </Button>
        </div>
      )}
    </div>
  );
}
