export const SUPABASE_URL = 'https://wpkgrgxlbqqjlkaniybg.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY: string = 'PASTE_SUPABASE_PUBLISHABLE_KEY_HERE';
export const ADMIN_EMAIL = 'maramsanthosh@111gmail.com';

export function isSupabaseConfigured(): boolean {
  return (
    SUPABASE_PUBLISHABLE_KEY !== '' &&
    SUPABASE_PUBLISHABLE_KEY !== 'PASTE_SUPABASE_PUBLISHABLE_KEY_HERE'
  );
}
