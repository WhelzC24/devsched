export type ProfileRole = 'student' | 'instructor' | 'admin'

export type Profile = {
  id: string
  email: string | null
  full_name: string | null
  role: ProfileRole
  created_at: string
}
