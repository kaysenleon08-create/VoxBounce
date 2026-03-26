"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Inbox, Phone, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { LeadRow } from "@/lib/types/database";
import type { ParsedProfile } from "@/lib/leads-parse";
import { CustomQuestionsEditor } from "@/components/dashboard/custom-questions-editor";
import { formatUsDisplay } from "@/lib/phone-format";

const INDUSTRY_LABELS: Record<string, string> = {
  "home-services": "Home services",
  legal: "Legal",
  "real-estate": "Real estate",
  health: "Health & wellness",
  automotive: "Automotive",
  other: "Other",
};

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

// ---- GOOGLE SHEET SYNC FUNCTION ----
async function pushMostRecentLeadToGoogleSheet(sheetId: string) {
  try {
    const res = await fetch("/api/leads/manual-sync", { method: "POST" });
    const data = await res.json();
    if (data.needsGoogleAuth && data.authUrl) {
      const target = data.authUrl.startsWith("http")
        ? data.authUrl
        : `${window.location.origin}${data.authUrl}`;
      window.location.href = target;
      return;
    }
    if (!res.ok) throw new Error(data.error || "Unknown error");
    alert(`Manual sync completed successfully for lead ID: ${data.lead_id}`);
  } catch (err: any) {
    console.error("Manual sync error:", err);
    alert(err?.message || "Failed to sync lead. Check console for details.");
  }
}

export function DashboardView({
  profile,
  leads,
}: {
  profile: ParsedProfile;
  leads: LeadRow[];
}) {
  const router = useRouter();
  const [sheetIdInput, setSheetIdInput] = useState(profile.google_sheet_id || "");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const err = params.get("google_error");
    if (err) {
      alert(decodeURIComponent(err));
      window.history.replaceState({}, "", "/dashboard");
    }
    if (params.get("google_connected")) {
      alert("Google Sheets connected. You can sync leads now.");
      window.history.replaceState({}, "", "/dashboard");
    }
  }, []);

  async function saveSheetId() {
    try {
      const res = await fetch("/api/update-profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ google_sheet_id: sheetIdInput }),
      });

      if (!res.ok) throw new Error(await res.text());

      alert("Google Sheet ID saved!");
    } catch (err) {
      console.error(err);
      alert("Failed to save Sheet ID");
    }
  }

  const industryLabel =
    INDUSTRY_LABELS[profile.industry] ?? (profile.industry || "—");

  // Use your real Sheet ID here
  const sheetId = profile.google_sheet_id || "1UEUjZos3QTcUqAk_IYSqjtDpl2v1H85nHV1i6lG_ehY/edit?gid=0#gid=0";

  return (
    <div className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-4 py-2 pb-10 sm:py-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{profile.business_name}</h1>
        <p className="text-muted-foreground mt-1 text-base">{industryLabel}</p>
        {profile.subscription_status && (
          <p className="text-muted-foreground mt-2 text-sm">
            Plan:{" "}
            <Link href="/dashboard/billing" className="text-primary font-medium underline-offset-2 hover:underline">
              {profile.plan_type ?? "active"} · {profile.subscription_status}
            </Link>
          </p>
        )}
      </div>

      <Card className="border-0 shadow-md ring-1 ring-border/60">  
        <CardHeader className="pb-2">  
          <div className="flex items-center gap-2">  
            <Phone className="text-primary size-5" aria-hidden />  
            <CardTitle className="text-lg">Your assistant</CardTitle>  
          </div>  
          <CardDescription>Calls forwarded here are handled automatically.</CardDescription>  
        </CardHeader>  
        <CardContent>  
          <p className="font-mono text-xl font-semibold tracking-wide">  
            {formatUsDisplay(profile.phone_number)}  
          </p>  
          <input
            value={sheetIdInput}
            onChange={(e) => setSheetIdInput(e.target.value)}
            placeholder="Enter Google Sheet ID"
            className="w-full mt-3 p-2 border rounded"
          />

          <Button onClick={saveSheetId} className="mt-2">
            Save Sheet ID
          </Button>
          <Button  
            onClick={() => pushMostRecentLeadToGoogleSheet(sheetId)}  
            variant="default"  
            className="mt-3"  
          >  
            Sync Leads to Google Sheet  
          </Button>  
        </CardContent>  
      </Card>  

      <CustomQuestionsEditor  
        initialQuestions={profile.custom_questions}  
        onSaved={() => router.refresh()}  
      />  

      <Card className="border-0 shadow-md ring-1 ring-border/60">  
        <CardHeader className="pb-2">  
          <div className="flex items-center gap-2">  
            <Inbox className="text-primary size-5" aria-hidden />  
            <CardTitle className="text-lg">Recent leads</CardTitle>  
          </div>  
          <CardDescription>Open a lead to see details and the full conversation.</CardDescription>  
        </CardHeader>  
        <CardContent className="flex flex-col gap-3">  
          {leads.length === 0 ? (  
            <div className="bg-muted/50 flex min-h-[140px] flex-col items-center justify-center rounded-2xl border border-dashed border-border px-4 py-8 text-center">  
              <p className="text-muted-foreground text-base font-medium">No leads yet</p>  
              <p className="text-muted-foreground mt-1 max-w-xs text-sm leading-relaxed">  
                When SMS conversations come in, they'll appear here. You can also add leads  
                via the API.  
              </p>  
            </div>  
          ) : (  
            leads.map((lead) => (  
              <Link key={lead.id} href={`/dashboard/leads/${lead.id}`} className="block">  
                <Card className="border-border hover:bg-muted/40 transition-colors">  
                  <CardContent className="space-y-2 py-4">  
                    <div className="flex items-start justify-between gap-2">  
                      <p className="text-lg font-semibold leading-tight">  
                        {lead.customer_name?.trim() || "Unknown caller"}  
                      </p>  
                      <span  
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${urgencyStyles(lead.urgency)}`}  
                      >  
                        {lead.urgency ?? "—"}  
                      </span>  
                    </div>  
                    <p className="text-muted-foreground line-clamp-2 text-sm leading-snug">  
                      {lead.issue_clean?.trim() || "No issue summary yet"}  
                    </p>  
                    <p className="text-muted-foreground text-xs">{lead.status}</p>  
                  </CardContent>  
                </Card>  
              </Link>  
            ))  
          )}  
        </CardContent>  
      </Card>  

      <Card className="border-0 bg-muted/30 ring-1 ring-border/40">  
        <CardContent className="flex items-center gap-3 py-4">  
          <Settings2 className="text-muted-foreground size-5 shrink-0" aria-hidden />  
          <p className="text-muted-foreground text-sm leading-relaxed">  
            Billing and advanced settings will live here.  
          </p>  
        </CardContent>  
      </Card>  

      <Button variant="outline" className="w-full" asChild>  
        <Link href="/">Back to home</Link>  
      </Button>  
    </div>
  );
}