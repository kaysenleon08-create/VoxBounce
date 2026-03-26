"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { CustomQuestion } from "@/lib/types/database";

export function CustomQuestionsEditor({
  initialQuestions,
  onSaved,
}: {
  initialQuestions: CustomQuestion[];
  onSaved?: () => void;
}) {
  const [questions, setQuestions] = useState<CustomQuestion[]>(initialQuestions);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  useEffect(() => {
    setQuestions(initialQuestions);
  }, [initialQuestions]);

  const addQuestion = () => {
    setQuestions((q) => [
      ...q,
      {
        id: `cq-${crypto.randomUUID()}`,
        text: "New question",
        required: false,
        isDefault: false,
      },
    ]);
  };

  const removeQuestion = (id: string) => {
    setQuestions((q) => q.filter((x) => x.id !== id));
  };

  const updateQuestion = (id: string, patch: Partial<CustomQuestion>) => {
    setQuestions((q) => q.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ custom_questions: questions }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? "Could not save");
        return;
      }
      setSavedFlash(true);
      window.setTimeout(() => setSavedFlash(false), 2000);
      onSaved?.();
    } catch {
      setError("Network error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border-0 shadow-md ring-1 ring-border/60">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg">Qualifying questions</CardTitle>
        <CardDescription>
          Defaults stay first. Add your own questions — we skip any that are already answered in
          the conversation.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="space-y-4">
          {questions.map((q, index) => (
            <div
              key={q.id}
              className="bg-muted/30 flex flex-col gap-3 rounded-2xl border border-border p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground text-xs font-medium">
                  {q.isDefault ? "Default" : "Custom"} · #{index + 1}
                </span>
                {!q.isDefault && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:text-destructive shrink-0"
                    aria-label="Remove question"
                    onClick={() => removeQuestion(q.id)}
                  >
                    <Trash2 className="size-5" />
                  </Button>
                )}
              </div>
              <Input
                value={q.text}
                onChange={(e) => updateQuestion(q.id, { text: e.target.value })}
                placeholder="Question text"
              />
              <label className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium">Required</span>
                <Switch
                  checked={q.required}
                  onCheckedChange={(v) => updateQuestion(q.id, { required: v })}
                  aria-label={`Required: ${q.text.slice(0, 40)}`}
                />
              </label>
            </div>
          ))}
        </div>

        <Button type="button" variant="outline" className="w-full gap-2" onClick={addQuestion}>
          <Plus className="size-5" aria-hidden />
          Add question
        </Button>

        {error && (
          <p className="text-destructive text-sm" role="alert">
            {error}
          </p>
        )}
        {savedFlash && (
          <p className="text-primary text-sm font-medium" role="status">
            Saved
          </p>
        )}

        <Button type="button" className="w-full" onClick={() => void save()} disabled={saving}>
          {saving ? "Saving…" : "Save questions"}
        </Button>
      </CardContent>
    </Card>
  );
}
