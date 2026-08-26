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

type StudentSectionRow = {
  course_sections: {
    name: string
    code: string | null
    year_level: string | null
    section: string | null
  } | Array<{
    name: string
    code: string | null
    year_level: string | null
    section: string | null
  }> | null
}

function singleSection(section: StudentSectionRow['course_sections']) {
  return Array.isArray(section) ? section[0] ?? null : section
}

function courseName(section: NonNullable<ReturnType<typeof singleSection>>) {
  return section.code ? `${section.code} - ${section.name}` : section.name
}

const SECTION_OPTIONS = ['Block A', 'Block B'] as const

function sectionSelectValue(section: string | null | undefined) {
  return section && SECTION_OPTIONS.includes(section as (typeof SECTION_OPTIONS)[number]) ? section : ''
}

const YEAR_OPTIONS = [
  { id: '1', label: '1st Year' },
  { id: '2', label: '2nd Year' },
  { id: '3', label: '3rd Year' },
  { id: '4', label: '4th Year' },
]

/** Solid avatar background per role — mirrors `navConfig`'s `ROLE_ACCENT` semantics (coral/gold/emerald) using Bootstrap-native classes. */
const AVATAR_BG: Record<'student' | 'instructor' | 'admin', string> = {
  student: 'bg-primary',
  instructor: 'bg-gold',
  admin: 'bg-success',
}

export default function Profile() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const role = user?.role || 'student'

  const [fullName, setFullName] = useState(user?.full_name || '')
  const [department, setDepartment] = useState('')
  const [studentId, setStudentId] = useState('')
  const [yearLevel, setYearLevel] = useState('')
  const [studentSection, setStudentSection] = useState<ReturnType<typeof singleSection>>(null)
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
    async function loadProfile() {
      const [profileData, enrollmentResult] = await Promise.all([
        getCurrentProfile(),
        role === 'student'
          ? supabase
            .from('enrollments')
            .select('course_sections(name, code, year_level, section)')
            .eq('student_id', userId)
            .limit(1)
          : Promise.resolve({ data: [] }),
      ])

      if (profileData) {
        setFullName(profileData.full_name || userFullName)
        setDepartment(profileData.department || '')
        setStudentId(profileData.student_id || '')
        setYearLevel(profileData.year_level || '')
        setMemberSince(profileData.created_at ? new Date(profileData.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '')
        setAvatarUrl(profileData.avatar_url ?? null)
      }

      const row = (enrollmentResult.data?.[0] ?? null) as unknown as StudentSectionRow | null
      setStudentSection(singleSection(row?.course_sections ?? null))
    }
    void Promise.resolve().then(loadProfile)
  }, [role, user?.id, user?.full_name])

  const handleSaveProfile = async () => {
    if (!user?.id) return

    const normalizedStudentId = studentId.trim()

    if (role === 'student' && !/^\d{6}$/.test(normalizedStudentId)) {
      toast.error('Student ID must be exactly 6 digits, e.g. 717224.')
      return
    }

    setSaving(true)
    setSaved(false)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: fullName, department, student_id: role === 'student' ? normalizedStudentId : null, year_level: yearLevel })
        .eq('id', user.id)
      if (error) throw error
      window.dispatchEvent(new Event('devsched-profile-updated'))
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {
      // silent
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
    <div className="mx-auto d-flex flex-column gap-4" style={{ maxWidth: '48rem' }}>
      {/* Incomplete Profile Warning */}
      {isIncomplete && (
        <div className="d-flex align-items-start gap-3 rounded-3 border border-warning-subtle bg-warning-subtle px-4 py-3">
          <AlertTriangle size={20} className="text-warning-emphasis mt-1 flex-shrink-0" />
          <div className="d-flex flex-column gap-1">
            <p className="small fw-semibold mb-0 text-warning-emphasis">
              Complete your profile
            </p>
            <p className="mb-0 lh-base" style={{ fontSize: '0.75rem', color: 'var(--bs-warning-text-emphasis)', opacity: 0.9 }}>
              Please fill in the following:{' '}
              {emptyFields.map((f, i) => (
                <span key={f}>
                  <strong className="text-warning-emphasis">{f}</strong>
                  {i < emptyFields.length - 1 && ', '}
                </span>
              ))}
              . An incomplete profile may limit access to certain features.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="d-flex align-items-center gap-3">
        <Button
          color="tertiary"
          size="sm"
          iconLeading={ArrowLeft}
          onClick={() => navigate(-1)}
          aria-label="Go back"
        />
        <h2 className="fs-4 fw-bold mb-0" style={{ color: 'var(--color-deep-50)', letterSpacing: 'var(--tracking-display)', fontFamily: 'var(--font-display)' }}>Profile</h2>
      </div>

      {/* Profile Card */}
      <Card noPadding className="overflow-hidden">
        {/* Banner */}
        <div style={{ height: '6rem', background: 'linear-gradient(to right, rgba(var(--bs-primary-rgb), 0.08), rgba(var(--bs-primary-rgb), 0.04), transparent)' }} />

        <div className="px-4 pb-4">
          {/* Avatar + Name */}
          <div className="d-flex align-items-end gap-4 mt-n4">
            <ProfilePictureField
              userId={user?.id ?? ''}
              avatarUrl={avatarUrl}
              initials={initials}
              contentClassName={`${avatarBg} text-white`}
              onChange={setAvatarUrl}
            />
            <div className="pb-1">
              <h2 className="fs-5 fw-bold mb-0" style={{ color: 'var(--color-deep-50)', fontFamily: 'var(--font-display)' }}>{displayName}</h2>
              <div className="d-flex align-items-center gap-2 mt-1">
                <Pill color={rolePillColor} size="sm" uppercase>{roleLabel}</Pill>
                <span style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>{user?.email}</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Personal Information */}
      <Card className="d-flex flex-column gap-4">
        <div className="d-flex align-items-center gap-2 mb-1">
          <User size={16} className="text-primary" />
          <h3 className="small fw-bold mb-0" style={{ color: 'var(--color-deep-50)', fontFamily: 'var(--font-display)' }}>Personal Information</h3>
        </div>

        <div className="row g-4">
          <div className="col-12 col-sm-6">
            <Input
              label="Full Name"
              icon={User}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
            />
          </div>
          <div className="col-12 col-sm-6">
            <Input
              label="Email"
              type="email"
              icon={Mail}
              value={user?.email || ''}
              disabled
            />
          </div>
        </div>

        <div className="row g-4">
          <div className="col-12 col-sm-6">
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
              <div className="col-12 col-sm-6">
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
              <div className="col-12 col-sm-6">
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
              <div className="col-12 col-sm-6">
                <Select
                  label="Section"
                  value={sectionSelectValue(studentSection?.section)}
                  disabled
                  hint="Admins manage official section assignment."
                >
                  <option value="" disabled>Not assigned</option>
                  {SECTION_OPTIONS.map((section) => (
                    <SelectItem key={section} id={section} label={section} />
                  ))}
                </Select>
              </div>
            </>
          )}
        </div>

        <div className="d-flex align-items-center gap-3 pt-2">
          <Button
            color="primary"
            size="sm"
            iconLeading={Save}
            onClick={handleSaveProfile}
            isDisabled={saving}
          >
            {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Changes'}
          </Button>
          {saved && (
            <span className="small fw-medium text-success">Profile updated.</span>
          )}
        </div>
      </Card>

      {/* Academic Info (read-only summary) */}
      <Card className="d-flex flex-column gap-3">
        <div className="d-flex align-items-center gap-2 mb-1">
          <BookOpen size={16} className="text-primary" />
          <h3 className="small fw-bold mb-0" style={{ color: 'var(--color-deep-50)', fontFamily: 'var(--font-display)' }}>Academic Summary</h3>
        </div>

        <div className="row g-4">
          {[
            { label: 'Role', value: roleLabel },
            { label: role === 'student' ? 'Course' : 'Department', value: role === 'student' ? (studentSection ? courseName(studentSection) : department || '—') : department || '—' },
            ...(role === 'student' ? [
              { label: 'Year', value: studentSection?.year_level || yearLevel || '—' },
              { label: 'Section', value: studentSection?.section || '—' },
            ] : []),
            { label: 'Member Since', value: memberSince || '—' },
            { label: 'Status', value: 'Active' },
          ].map((item) => (
            <div key={item.label} className="col-6 col-sm-3">
              <div className="rounded-2 px-3 py-2" style={{ backgroundColor: 'color-mix(in srgb, var(--color-surface-warm) 40%, transparent)' }}>
                <div className="text-uppercase fw-semibold" style={{ fontSize: '0.625rem', letterSpacing: '0.06em', color: 'var(--color-deep-400)' }}>{item.label}</div>
                <div className="small fw-medium mt-1" style={{ color: 'var(--color-deep-100)' }}>{item.value}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Change Password */}
      <Card className="d-flex flex-column gap-3">
        <div className="d-flex align-items-center gap-2 mb-1">
          <Lock size={16} className="text-primary" />
          <h3 className="small fw-bold mb-0" style={{ color: 'var(--color-deep-50)', fontFamily: 'var(--font-display)' }}>Change Password</h3>
        </div>

        {pwError && (
          <div className="rounded-2 border border-danger-subtle bg-danger-subtle px-3 py-2 text-danger-emphasis" style={{ fontSize: '0.75rem' }}>{pwError}</div>
        )}
        {pwSuccess && (
          <div className="rounded-2 border border-success-subtle bg-success-subtle px-3 py-2 text-success-emphasis" style={{ fontSize: '0.75rem' }}>{pwSuccess}</div>
        )}

        <div className="row g-4">
          <div className="col-12 col-sm-6">
            <Input
              label="New Password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
            />
          </div>
          <div className="col-12 col-sm-6">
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
      <Card className="d-flex flex-column gap-2">
        <div className="d-flex align-items-center gap-2 mb-1">
          <Shield size={16} className="text-primary" />
          <h3 className="small fw-bold mb-0" style={{ color: 'var(--color-deep-50)', fontFamily: 'var(--font-display)' }}>Account Settings</h3>
        </div>

        <button
          onClick={() => navigate('/preferences')}
          className="btn w-100 d-flex align-items-center justify-content-between px-3 py-2 rounded-2 text-start"
        >
          <div>
            <div className="small fw-medium" style={{ color: 'var(--color-deep-100)' }}>Preferences</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>Email notifications, dark mode, display settings</div>
          </div>
          <span className="small" style={{ color: 'var(--color-deep-300)' }}>→</span>
        </button>

        <button
          onClick={() => navigate('/help')}
          className="btn w-100 d-flex align-items-center justify-content-between px-3 py-2 rounded-2 text-start"
        >
          <div>
            <div className="small fw-medium" style={{ color: 'var(--color-deep-100)' }}>Help & Support</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>FAQs, keyboard shortcuts, documentation</div>
          </div>
          <span className="small" style={{ color: 'var(--color-deep-300)' }}>→</span>
        </button>
      </Card>

      {/* Danger Zone */}
      <div className="rounded-3 border border-danger-subtle bg-danger-subtle p-4">
        <h3 className="small fw-bold mb-1 text-danger" style={{ fontFamily: 'var(--font-display)' }}>Sign Out</h3>
        <p className="mb-3" style={{ fontSize: '0.75rem', color: 'var(--color-deep-400)' }}>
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
