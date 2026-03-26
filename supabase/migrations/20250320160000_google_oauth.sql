-- Per-user Google OAuth refresh token (server-side only; never expose to client)

alter table public.profiles
  add column if not exists google_oauth_refresh_token text;
