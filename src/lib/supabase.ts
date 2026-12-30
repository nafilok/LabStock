import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function cleanEnvValue(value: string | undefined): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.includes('your-project-ref') ||
    trimmed.includes('your-supabase-anon-key')
  ) {
    return '';
  }
  return trimmed;
}

export const supabaseUrl: string =
  cleanEnvValue(import.meta.env.SUPABASE_URL) ||
  cleanEnvValue(import.meta.env.VITE_SUPABASE_URL);

export const supabaseAnonKey: string =
  cleanEnvValue(import.meta.env.SUPABASE_ANON_KEY) ||
  cleanEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY);

export const isSupabaseConfigured: boolean = Boolean(
  supabaseUrl && supabaseAnonKey && /^https?:\/\//i.test(supabaseUrl),
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
