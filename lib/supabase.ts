import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Only PUBLIC values: the project URL and the anon / publishable key.
// They are safe in the browser because Row Level Security decides what visitors may do.
// The service_role / secret key is never used anywhere in this app.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const PHOTO_BUCKET = "wall-photos";

let client: SupabaseClient | null = null;

/** Returns the Supabase client, or null if .env.local is not set up yet. */
export function getSupabase(): SupabaseClient | null {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  client ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}
