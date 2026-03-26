"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PLANS, type PlanKey } from "@/lib/billing/plans";

export function PlanCheckoutButtons() {
  const [loading, setLoading] = useState<PlanKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  const start = async (plan: PlanKey) => {
    setLoading(plan);
    setError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const body = (await res.json()) as { url?: string; error?: string };
      if (!res.ok) {
        setError(body.error ?? "Could not start checkout");
        return;
      }
      if (body.url) {
        window.location.href = body.url;
        return;
      }
      setError("No checkout link returned");
    } catch {
      setError("Network error");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        {(Object.keys(PLANS) as PlanKey[]).map((key) => {
          const p = PLANS[key];
          return (
            <Card key={key} className="border-0 shadow-md ring-1 ring-border/60">
              <CardHeader>
                <CardTitle className="text-lg">{p.label}</CardTitle>
                <CardDescription>
                  <span className="text-foreground text-2xl font-bold">${p.priceUsd}</span>
                  <span className="text-muted-foreground"> / mo</span>
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  type="button"
                  className="w-full"
                  disabled={loading !== null}
                  onClick={() => void start(key)}
                >
                  {loading === key ? "Loading…" : "Start 3-day trial"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <p className="text-muted-foreground text-center text-xs leading-relaxed">
        You won&apos;t be charged until after your trial. Cancel anytime from your billing
        portal (coming soon in-app).
      </p>
    </div>
  );
}
