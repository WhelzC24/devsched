import { supabase } from '@/lib/supabase'

export async function startGoogleSignIn(origin: string) {
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/`,
      queryParams: { hd: 'bisu.edu.ph' },
    },
  })
}
