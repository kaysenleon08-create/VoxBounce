/** @deprecated Use `createClient` from `@/lib/supabase/client` (browser) or `@/lib/supabase/server` (server). */
import { createClient } from "@/lib/supabase/client";

export const supabase = createClient();
