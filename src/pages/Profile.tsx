import '@/styles/role-pages.css'
import { Button as UiButton } from '@/components/ui/button'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import useAuth from '../hooks/useAuth'
import { getCurrentProfile } from '../lib/profilePii'
import {
  User, Mail, Shield, BookOpen, Lock, Save, ArrowLeft,
  Building2, GraduationCap, AlertTriangle
} from 'lucide-react'
import { toast } from 'sonner'
import { Pill } from '@/components/base/badges/pill'
import { Button } from '@/components/base/buttons/button'
import { Input } from '@/components/base/input/input'
import { Select, SelectItem } from '@/components/base/select/select'
import { Card } from '@/components/base/card/card'
import { ProfilePictureField } from '../components/ProfilePictureField'

const YEAR_OPTIONS = [
  { id: '1', label: '1st Year' },
  { id: '2', label: '2nd Year' },
  { id: '3', label: '3rd Year' },
  { id: '4', label: '4th Year' },
]

/** Theme-aware identity pair, consistent with navigation and project avatars. */
const AVATAR_BG: Record<'student' | 'instructor' | 'admin', string> = {
  student: 'tw:bg-primary tw:text-primary-foreground',
  instructor: 'tw:bg-primary tw:text-primary-foreground',
  admin: 'tw:bg-primary tw:text-primary-foreground',
}

export default function Profile() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const role = user?.role || 'student'

  const [fullName, setFullName] = useState(user?.full_name || '')
  const [department, setDepartment] = useState('')
  const [studentId, setStudentId] = useState('')
  const [yearLevel, setYearLevel] = useState('')
  const [program, setProgram] = useState('')
  const [section, setSection] = useState('')
  const [loadedProfileId, setLoadedProfileId] = useState<string>()
  const [loadError, setLoadError] = useState(false)
  const [memberSince, setMemberSince] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  // Mirrors the auth user's avatar so an upload paints immediately, without waiting for
  // the `devsched-profile-updated` listener in useAuth to refetch the profile.
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatar_url ?? null)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [pwError, setPwError] = useState('')
  const [pwSuccess, setPwSuccess] = useState('')
  const [changingPw, setChangingPw] = useState(false)

  const displayName = fullName.trim() || user?.full_name || user?.email?.split('@')[0] || 'User'
  const initials = displayName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)

  useEffect(() => {
    if (!user?.id) return
    const userId = user.id
    const userFullName = user.full_name || ''
    let cancelled = false
    async function loadProfile() {
      const [profileData, academicResult] = await Promise.all([
        getCurrentProfile(),
        role === 'student'
          ? supabase.from('student_profile_academics').select('program, section').eq('student_id', userId).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ])
      if (cancelled) return
      if (academicResult.error) throw academicResult.error

      if (profileData) {
        setFullName(profileData.full_name || userFullName)
        setDepartment(profileData.department || '')
        setStudentId(profileData.student_id || '')
        setYearLevel(profileData.year_level || '')
        setMemberSince(profileData.created_at ? new Date(profileData.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '')
        setAvatarUrl(profileData.avatar_url ?? null)
      }

      setProgram(academicResult.data?.program ?? '')
      setSection(academicResult.data?.section ?? '')
      setLoadedProfileId(userId)
      setLoadError(false)
    }
    void loadProfile().catch(() => {
      if (!cancelled) setLoadError(true)
    })
    return () => { cancelled = true }
  }, [role, user?.id, user?.full_name])

  const handleSaveProfile = async () => {
    if (!user?.id || loadedProfileId !== user.id || loadError) return

    const normalizedStudentId = studentId.trim()

    if (role === 'student' && !/^\d{6}$/.test(normalizedStudentId)) {
      toast.error('Student ID must be exactly 6 digits, e.g. 717224.')
      return
    }

    setSaving(true)
    setSaved(false)
    try {
      const { error } = role === 'student'
        ? await supabase.rpc('save_student_profile_academics', {
          p_full_name: fullName,
          p_department: department,
          p_student_id: normalizedStudentId,
          p_year_level: yearLevel,
          p_program: program,
          p_section: section,
        })
        : await supabase.from('profiles')
          .update({ full_name: fullName, department, student_id: null, year_level: yearLevel })
          .eq('id', user.id)
      if (error) throw error
      window.dispatchEvent(new Event('devsched-profile-updated'))
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {
      toast.error('Could not save profile. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async () => {
    setPwError('')
    setPwSuccess('')
    if (newPassword.length < 6) {
      setPwError('Password must be at least 6 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.')
      return
    }
    setChangingPw(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      setPwSuccess('Password updated successfully.')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update password.'
      setPwError(msg)
    } finally {
      setChangingPw(false)
    }
  }

  const roleLabel = role === 'admin' ? 'Administrator' : role === 'instructor' ? 'Instructor' : 'Student'
  const rolePillColor = role === 'admin' ? 'success' : role === 'instructor' ? 'gold' : 'coral'
  const avatarBg = AVATAR_BG[role]

  // Detect incomplete profile
  const emptyFields: string[] = []
  if (!fullName.trim()) emptyFields.push('Full Name')
  if (role !== 'admin' && !department.trim()) emptyFields.push('Department')
  if (role === 'student') {
    if (!studentId.trim()) emptyFields.push('Student ID')
    if (!yearLevel) emptyFields.push('Year Level')
  }
  const isIncomplete = role !== 'admin' && emptyFields.length > 0

  return (
    <div data-ds-ui="" className="tw:mx-auto tw:flex tw:flex-col tw:gap-6" style={{ maxWidth: '48rem' }}>
      {/* Incomplete Profile Warning */}
      {isIncomplete && (
        <div className="tw:flex tw:items-start tw:gap-4 tw:rounded-lg tw:border tw:border-warning-foreground/30 tw:bg-warning tw:px-6 tw:py-4">
          <AlertTriangle size={20} className="tw:text-warning-foreground tw:mt-1 tw:shrink-0" />
          <div className="tw:flex tw:flex-col tw:gap-1">
            <p className="tw:text-sm tw:font-semibold tw:mb-0 tw:text-warning-foreground">
              Complete your profile
            </p>
            <p className="tw:mb-0 tw:leading-relaxed" style={{ fontSize: '.875rem', color: 'var(--warning-foreground)', opacity: 0.9 }}>
              Please fill in the following:{' '}
              {emptyFields.map((f, i) => (
                <span key={f}>
                  <strong className="tw:text-warning-foreground">{f}</strong>
                  {i < emptyFields.length - 1 && ', '}
                </span>
              ))}
              . An incomplete profile may limit access to certain features.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="tw:flex tw:items-center tw:gap-4">
        <Button
          color="tertiary"
          size="sm"
          iconLeading={ArrowLeft}
          onClick={() => navigate(-1)}
          aria-label="Go back"
        />
        <h2 className="tw:text-2xl tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)', letterSpacing: '-.025em', fontFamily: 'var(--tw-font-sans)' }}>Profile</h2>
      </div>

      {/* Profile Card */}
      <Card noPadding className="overflow-hidden">
        {/* Banner */}
        <div style={{ height: '6rem', background: 'linear-gradient(to right, var(--secondary), var(--card))' }} />

        <div className="tw:px-6 tw:pb-6">
          {/* Avatar + Name */}
          <div className="tw:flex tw:items-end tw:gap-6 tw:-mt-6">
            <ProfilePictureField
              userId={user?.id ?? ''}
              avatarUrl={avatarUrl}
              initials={initials}
              contentClassName={`${avatarBg} text-white`}
              onChange={setAvatarUrl}
            />
            <div className="tw:min-w-0 tw:flex-1 tw:pb-1 tw:[overflow-wrap:anywhere]">
              <h2 className="tw:text-xl tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)' }}>{displayName}</h2>
              <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-2 tw:mt-1">
                <Pill color={rolePillColor} size="sm" uppercase>{roleLabel}</Pill>
                <span style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>{user?.email}</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Personal Information */}
      <Card className="tw:flex tw:flex-col tw:gap-6">
        <div className="tw:flex tw:items-center tw:gap-2 tw:mb-1">
          <User size={16} className="tw:text-primary" />
          <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)' }}>Personal Information</h3>
        </div>

        <div className="ds-role-grid ds-role-gap-4">
          <div className="ds-role-full ds-role-sm-half">
            <Input
              label="Full Name"
              icon={User}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
            />
          </div>
          <div className="ds-role-full ds-role-sm-half">
            <Input
              label="Email"
              type="email"
              icon={Mail}
              value={user?.email || ''}
              disabled
            />
          </div>
        </div>

        <div className="ds-role-grid ds-role-gap-4">
          <div className="ds-role-full ds-role-sm-half">
            <Input
              label="Department"
              icon={Building2}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="e.g. Computer Science"
            />
          </div>
          {role === 'student' && (
            <>
              <div className="ds-role-full ds-role-sm-half">
                <Input
                  label="Student ID"
                  icon={GraduationCap}
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  inputMode="numeric"
                  pattern="\d{6}"
                  placeholder="e.g. 717224"
                  hint="Use the official 6-digit student ID format."
                />
              </div>
              <div className="ds-role-full ds-role-sm-half">
                <Select
                  label="Year Level"
                  value={yearLevel}
                  onChange={(e) => setYearLevel(e.target.value)}
                >
                  <option value="" disabled>Select year</option>
                  {YEAR_OPTIONS.map((option) => (
                    <SelectItem key={option.id} id={option.id} label={option.label} />
                  ))}
                </Select>
              </div>
              <div className="ds-role-full ds-role-sm-half">
                <Input label="Section" value={section} onChange={event => setSection(event.target.value)}
                  placeholder="e.g. Block A" maxLength={60} />
              </div>
              <div className="ds-role-full ds-role-sm-half">
                <Input label="Program" value={program} onChange={event => setProgram(event.target.value)}
                  placeholder="e.g. BS Computer Science" maxLength={120} />
              </div>
            </>
          )}
        </div>

        <div className="tw:flex tw:items-center tw:gap-4 tw:pt-2">
          <Button
            color="primary"
            size="sm"
            iconLeading={Save}
            onClick={handleSaveProfile}
            isDisabled={saving || loadedProfileId !== user?.id || loadError}
          >
            {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Changes'}
          </Button>
          {loadError && <p role="alert">Could not load your profile. Reload the page to try again.</p>}
          {saved && (
            <span className="tw:text-sm tw:font-medium tw:text-success-foreground">Profile updated.</span>
          )}
        </div>
      </Card>

      {/* Academic Info (read-only summary) */}
      <Card className="tw:flex tw:flex-col tw:gap-4">
        <div className="tw:flex tw:items-center tw:gap-2 tw:mb-1">
          <BookOpen size={16} className="tw:text-primary" />
          <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)' }}>Academic Summary</h3>
        </div>

        <div className="ds-role-grid ds-role-gap-4">
          {[
            { label: 'Role', value: roleLabel },
            { label: role === 'student' ? 'Program' : 'Department', value: (role === 'student' ? program.trim() : department) || '—' },
            ...(role === 'student' ? [
              { label: 'Year', value: yearLevel || '—' },
              { label: 'Section', value: section.trim() || '—' },
            ] : []),
            { label: 'Member Since', value: memberSince || '—' },
            { label: 'Status', value: 'Active' },
          ].map((item) => (
            <div key={item.label} className="ds-role-half ds-role-sm-quarter">
              <div className="tw:rounded-md tw:px-4 tw:py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--muted) 40%, transparent)' }}>
                <div className="tw:uppercase tw:font-semibold" style={{ fontSize: '.875rem', letterSpacing: '0.06em', color: 'var(--muted-foreground)' }}>{item.label}</div>
                <div className="tw:text-sm tw:font-medium tw:mt-1 tw:[overflow-wrap:anywhere]" style={{ color: 'var(--foreground)' }}>{item.value}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Change Password */}
      <Card className="tw:flex tw:flex-col tw:gap-4">
        <div className="tw:flex tw:items-center tw:gap-2 tw:mb-1">
          <Lock size={16} className="tw:text-primary" />
          <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)' }}>Change Password</h3>
        </div>

        {pwError && (
          <div className="tw:rounded-md tw:border tw:border-destructive/30 tw:bg-destructive/10 tw:px-4 tw:py-2 tw:text-destructive" style={{ fontSize: '.875rem' }}>{pwError}</div>
        )}
        {pwSuccess && (
          <div className="tw:rounded-md tw:border tw:border-success-foreground/30 tw:bg-success tw:px-4 tw:py-2 tw:text-success-foreground" style={{ fontSize: '.875rem' }}>{pwSuccess}</div>
        )}

        <div className="ds-role-grid ds-role-gap-4">
          <div className="ds-role-full ds-role-sm-half">
            <Input
              label="New Password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
            />
          </div>
          <div className="ds-role-full ds-role-sm-half">
            <Input
              label="Confirm New Password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
            />
          </div>
        </div>

        <Button
          color="secondary"
          size="sm"
          iconLeading={Lock}
          onClick={handleChangePassword}
          isDisabled={changingPw || !newPassword || !confirmPassword}
        >
          {changingPw ? 'Updating...' : 'Update Password'}
        </Button>
      </Card>

      {/* Quick Links */}
      <Card className="tw:flex tw:flex-col tw:gap-2">
        <div className="tw:flex tw:items-center tw:gap-2 tw:mb-1">
          <Shield size={16} className="tw:text-primary" />
          <h3 className="tw:text-sm tw:font-semibold tw:mb-0" style={{ color: 'var(--foreground)', fontFamily: 'var(--tw-font-sans)' }}>Account Settings</h3>
        </div>

        <UiButton variant="outline"
          onClick={() => navigate('/preferences')}
          className="tw:h-auto tw:whitespace-normal tw:w-full tw:flex tw:items-center tw:justify-between tw:px-4 tw:py-2 tw:rounded-md tw:text-left"
        >
          <div>
            <div className="tw:text-sm tw:font-medium" style={{ color: 'var(--foreground)' }}>Preferences</div>
            <div style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>Email notifications, dark mode, display settings</div>
          </div>
          <span className="tw:text-sm" style={{ color: 'var(--muted-foreground)' }}>→</span>
        </UiButton>

        <UiButton variant="outline"
          onClick={() => navigate('/help')}
          className="tw:h-auto tw:whitespace-normal tw:w-full tw:flex tw:items-center tw:justify-between tw:px-4 tw:py-2 tw:rounded-md tw:text-left"
        >
          <div>
            <div className="tw:text-sm tw:font-medium" style={{ color: 'var(--foreground)' }}>Help & Support</div>
            <div style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>FAQs, keyboard shortcuts, documentation</div>
          </div>
          <span className="tw:text-sm" style={{ color: 'var(--muted-foreground)' }}>→</span>
        </UiButton>
      </Card>

      {/* Danger Zone */}
      <div className="tw:rounded-lg tw:border tw:border-destructive/30 tw:bg-destructive/10 tw:p-6">
        <h3 className="tw:text-sm tw:font-semibold tw:mb-1 tw:text-destructive" style={{ fontFamily: 'var(--tw-font-sans)' }}>Sign Out</h3>
        <p className="tw:mb-4" style={{ fontSize: '.875rem', color: 'var(--muted-foreground)' }}>
          Permanent account deletion isn't self-service yet. This only signs you out of this device — your account and data stay intact. Contact an administrator if you need your data permanently deleted.
        </p>
        <Button
          color="secondary-destructive"
          size="sm"
          onClick={async () => {
            if (window.confirm('Sign out of this device? You can sign back in at any time.')) {
              await logout()
            }
          }}
        >
          Sign Out of This Device
        </Button>
      </div>
    </div>
  )
}
