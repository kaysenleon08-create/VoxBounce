"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { CustomQuestion, LeadRow } from "@/lib/types/database";
import { worksheetEntries } from "@/lib/leads-parse";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function urgencyStyles(u: LeadRow["urgency"]) {
  switch (u) {
    case "Emergency":
      return "bg-red-100 text-red-900 dark:bg-red-950/80 dark:text-red-100";
    case "Soon":
      return "bg-amber-100 text-amber-950 dark:bg-amber-950/60 dark:text-amber-100";
    case "Flexible":
      return "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-100";
    default:
      return "bg-muted text-muted-foreground";
  }
}

export function LeadDetailView({
  lead,
  questions,
}: {
  lead: LeadRow;
  questions: CustomQuestion[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const rows = worksheetEntries(lead, questions);

  const patchStatus = async (status: "Booked" | "Lost") => {
    setBusy(status);
    setError(null);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? "Update failed");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold tracking-tight">
            {lead.customer_name?.trim() || "Unknown caller"}
          </h1>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${urgencyStyles(lead.urgency)}`}
          >
            {lead.urgency ?? "Urgency —"}
          </span>
        </div>

        <Card className="border-0 shadow-md ring-1 ring-border/60">
          <CardHeader>
            <CardTitle className="text-lg">Worksheet</CardTitle>
            <CardDescription>Structured answers and custom qualifying questions.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {rows.map((row) => (
              <div
                key={row.label}
                className="border-border/80 flex flex-col gap-1 border-b pb-3 last:border-0 last:pb-0"
              >
                <p className="text-muted-foreground text-xs font-semibold uppercase tracking-wide">
                  {row.label}
                </p>
                <p className="text-base leading-relaxed whitespace-pre-wrap">{row.value}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            type="button"
            className="flex-1"
            disabled={busy !== null || lead.status === "Booked"}
            onClick={() => void patchStatus("Booked")}
          >
            {busy === "Booked" ? "Updating…" : "Mark as Booked"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="border-destructive/40 text-destructive hover:bg-destructive/10 flex-1"
            disabled={busy !== null || lead.status === "Lost"}
            onClick={() => void patchStatus("Lost")}
          >
            {busy === "Lost" ? "Updating…" : "Mark as Lost"}
          </Button>
        </div>
        {error && (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        )}
      </div>

      <Card className="border-0 shadow-md ring-1 ring-border/60 lg:min-h-[320px]">
        <CardHeader>
          <CardTitle className="text-lg">Conversation</CardTitle>
          <CardDescription>Full SMS thread with this lead.</CardDescription>
        </CardHeader>
        <CardContent>
          {lead.chat_history.length === 0 ? (
            <p className="text-muted-foreground text-sm">No messages yet.</p>
          ) : (
            <ul className="flex max-h-[min(70vh,560px)] flex-col gap-3 overflow-y-auto pr-1">
              {lead.chat_history.map((msg, i) => (
                <li
                  key={i}
                  className={
                    msg.role === "user"
                      ? "bg-muted/80 mr-8 rounded-2xl rounded-tl-sm px-4 py-3 text-sm"
                      : "bg-primary/10 ml-8 rounded-2xl rounded-tr-sm px-4 py-3 text-sm"
                  }
                >
                  <span className="text-muted-foreground mb-1 block text-xs font-medium capitalize">
                    {msg.role === "user" ? "Lead" : "Assistant"}
                    {msg.at ? ` · ${msg.at}` : ""}
                  </span>
                  <span className="whitespace-pre-wrap leading-relaxed">{msg.content}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
