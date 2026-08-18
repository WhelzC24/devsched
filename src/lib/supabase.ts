import { createClient } from '@supabase/supabase-js'

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  {
    auth: {
      // supabase-js defaults to the implicit flow, which returns the full
      // access_token, refresh_token and provider_token in the URL fragment after
      // an OAuth redirect. Those land in browser history, get captured by any
      // analytics or error reporter that records URLs, and are trivially
      // copy-pasted out of the address bar — a refresh_token leaked that way
      // mints new sessions indefinitely.
      //
      // PKCE puts a single-use, short-lived `?code=` in the URL instead and
      // exchanges it for the session over POST, so no long-lived credential is
      // ever exposed in a URL. `detectSessionInUrl` (on by default) performs the
      // exchange automatically on load.
      flowType: 'pkce',
    },
  }
)
