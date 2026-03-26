# VoxBounce — Supabase

## 1. Run the migration

Open the Supabase SQL Editor and run the contents of:

1. `migrations/20250320120000_init_leadloop.sql`  
2. `migrations/20250320140000_automation.sql` (Twilio metadata, follow-ups, sheet row index)

Or use the Supabase CLI: `supabase db push`.

## 2. Enable Email authentication

**Authentication → Providers → Email** — turn **on**.

VoxBounce uses **email + password** sign-up and login (`/auth/sign-up`, `/auth/login`). Sessions persist via Supabase cookies (same as the rest of the app).

For the smoothest **local** testing, disable **“Confirm email”** (or use the confirmation link Supabase sends). Optional: **Site URL** and **Redirect URLs** should include `http://localhost:3000` and `http://localhost:3000/auth/callback`.

## 3. Environment variables

In `.env.local` (already used by the app):

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

The **service role** key is required for Twilio/Stripe webhooks, follow-up cron, and Google Sheet row updates (server-only; never expose to the browser).

## 4. Creating leads (API)

With a logged-in session (cookies), `POST /api/leads`:

```json
{
  "customer_phone": "+15551234567",
  "customer_name": "Alex Rivera",
  "urgency": "Soon",
  "issue_clean": "Water heater leaking",
  "address": "123 Main St",
  "availability": "After 3pm weekdays",
  "notes": "Gate code 1234",
  "custom_answers": { "dq-name": "Alex Rivera" },
  "chat_history": [
    { "role": "assistant", "content": "Hi! How can we help?", "at": "10:02 AM" },
    { "role": "user", "content": "Leak under the sink", "at": "10:03 AM" }
  ]
}
```

`status` defaults to `New`. Allowed: `New`, `Qualifying`, `Qualified`, `Booked`, `FollowUp`, `Lost`.

`urgency`: `Emergency` | `Soon` | `Flexible` or omit.

Twilio webhooks (`/api/webhooks/twilio/voice` and `/sms`) and automation use the service role via `lib/supabase/admin.ts`.

## 5. Full-stack automation (outside Supabase)

See the repo root `.env.example` for Twilio, OpenAI, Google Sheets (service account JSON), Stripe, cron secret, and `NEXT_PUBLIC_APP_URL` (required for provisioning numbers and webhooks).

**Follow-ups:** `GET /api/cron/follow-ups` with `Authorization: Bearer CRON_SECRET` or `?secret=CRON_SECRET`. On Vercel, add `CRON_SECRET` to project env; `vercel.json` schedules the route every 5 minutes.
