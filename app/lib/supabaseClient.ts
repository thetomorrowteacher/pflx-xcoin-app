import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
// On the server, use the private key when it is set. Browsers never receive it: only NEXT_PUBLIC_ settings reach them.
const supabaseAnonKey = (typeof window === "undefined" && process.env.SUPABASE_SERVICE_ROLE_KEY) || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn("[supabaseClient] Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY — Supabase will not connect");
}

export const supabase = createClient(supabaseUrl || "https://placeholder.supabase.co", supabaseAnonKey || "placeholder");

// In the browser, live updates use the signed-in session too (public/pflx-db-pass.js).
if (typeof window !== "undefined") {
  (window as unknown as { pflxDbPass?: { bind: (c: unknown) => void } }).pflxDbPass?.bind(supabase);
}
