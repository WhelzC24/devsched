import { supabase } from './supabase'

export type DecryptedProfile = {
  id: string
  full_name: string | null
  email: string | null
  role: string | null
  student_id?: string | null
  department?: string | null
  year_level?: string | null
  onboarding_completed?: boolean | null
  created_at?: string | null
  avatar_url?: string | null
}

export function profileName(profile: Pick<DecryptedProfile, 'full_name' | 'email'> | null | undefined, fallback = 'User') {
  return profile?.full_name || profile?.email || fallback
}

export async function getCurrentProfile() {
  const { data, error } = await supabase.rpc('get_current_profile_decrypted')
  if (error) throw error
  return ((data ?? [])[0] ?? null) as DecryptedProfile | null
}

export async function getProfiles(ids: Array<string | null | undefined>) {
  const uniqueIds = [...new Set(ids.filter((id): id is string => Boolean(id)))]
  if (uniqueIds.length === 0) return new Map<string, DecryptedProfile>()

  const { data, error, status } = await supabase.rpc('get_profiles_decrypted', { profile_ids: uniqueIds })
  if (error) throw Object.assign(error, { status })
  return new Map(((data ?? []) as DecryptedProfile[]).map(profile => [profile.id, profile]))
}

export async function getAdminProfiles() {
  const { data, error } = await supabase.rpc('get_admin_profiles_decrypted')
  if (error) throw error
  return (data ?? []) as DecryptedProfile[]
}
