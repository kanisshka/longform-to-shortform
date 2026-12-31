// Where the accounts live (values in .env.local, see supabase/README.md). Both may be seen by a browser: on its own the
// publishable key can only do what the database rules allow.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
