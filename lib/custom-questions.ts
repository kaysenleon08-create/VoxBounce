import type { CustomQuestion } from "@/lib/types/database";

/** Built-in questions — always first; `isDefault` marks them as non-removable. */
export const DEFAULT_CUSTOM_QUESTIONS: CustomQuestion[] = [
  {
    id: "dq-name",
    text: "What is your name?",
    required: true,
    isDefault: true,
  },
  {
    id: "dq-issue",
    text: "What can we help you with today?",
    required: true,
    isDefault: true,
  },
  {
    id: "dq-urgency",
    text: "How soon do you need help?",
    required: false,
    isDefault: true,
  },
];

const DEFAULT_IDS = new Set(DEFAULT_CUSTOM_QUESTIONS.map((q) => q.id));

export function initialCustomQuestionsJson(): CustomQuestion[] {
  return DEFAULT_CUSTOM_QUESTIONS.map((q) => ({ ...q }));
}

/** Merge stored customs with canonical defaults (defaults first). */
export function mergeCustomQuestions(stored: unknown): CustomQuestion[] {
  const customs = normalizeCustomsArray(stored);
  const byId = new Map(customs.map((q) => [q.id, q]));
  const defaults = DEFAULT_CUSTOM_QUESTIONS.map((d) => {
    const over = byId.get(d.id);
    if (over && over.isDefault) {
      return { ...d, text: over.text, required: over.required };
    }
    return { ...d };
  });
  const extras = customs.filter((q) => !DEFAULT_IDS.has(q.id));
  return [...defaults, ...extras];
}

export function normalizeCustomsArray(raw: unknown): CustomQuestion[] {
  if (!Array.isArray(raw)) return [];
  const out: CustomQuestion[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const id = typeof o.id === "string" ? o.id : "";
    const text = typeof o.text === "string" ? o.text.trim() : "";
    const required = Boolean(o.required);
    const isDefault = Boolean(o.isDefault);
    if (!id || !text) continue;
    out.push({ id, text, required, isDefault });
  }
  return out;
}

/**
 * Persistable list: full ordered array. Server ensures defaults exist first,
 * then user-defined questions (non-default ids).
 */
export function sanitizeCustomQuestionsForSave(incoming: unknown): CustomQuestion[] {
  const list = normalizeCustomsArray(incoming);
  const customs = list.filter((q) => !DEFAULT_IDS.has(q.id));
  const defaultOverrides = list.filter((q) => DEFAULT_IDS.has(q.id));
  const overrideById = new Map(defaultOverrides.map((q) => [q.id, q]));
  const defaults = DEFAULT_CUSTOM_QUESTIONS.map((d) => {
    const o = overrideById.get(d.id);
    if (!o) return { ...d };
    return {
      ...d,
      text: o.text.trim() || d.text,
      required: o.required,
    };
  });
  const seen = new Set<string>();
  const uniqueCustoms: CustomQuestion[] = [];
  for (const q of customs) {
    if (seen.has(q.id)) continue;
    seen.add(q.id);
    uniqueCustoms.push({
      id: q.id,
      text: q.text.slice(0, 500),
      required: q.required,
      isDefault: false,
    });
  }
  return [...defaults, ...uniqueCustoms];
}
