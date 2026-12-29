import { createClient } from '@supabase/supabase-js';

const DEFAULT_SUPABASE_URL = 'https://srwnksmwmnctpuntsdxf.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_t0nYcOnii0_AWu94i15Jew_12a1ZGh5';

const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || DEFAULT_SUPABASE_URL;
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ||
  DEFAULT_SUPABASE_PUBLISHABLE_KEY;

export const OWNER_USER_ID = 'aa77a18d-64b5-4a3e-9ac1-f1c1c8767cde';
export const OWNER_EMAIL = 'pete@avorria.com';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
