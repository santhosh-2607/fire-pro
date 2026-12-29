export const SUPABASE_URL = 'https://wpkgrgxlbqqjlkaniybg.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY: string = 'sb_publishable_rL2ZeGLHWCSVcZrzF6j1cA_6NqWSTLB';
export const ADMIN_EMAIL = 'maramsanthosh111@gmail.com';

export function isSupabaseConfigured(): boolean {
  return (
    SUPABASE_PUBLISHABLE_KEY !== '' &&
    SUPABASE_PUBLISHABLE_KEY !== 'PASTE_SUPABASE_PUBLISHABLE_KEY_HERE'
  );
}
