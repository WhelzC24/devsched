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
import { Avatar } from '@/components/base/avatar/avatar'
import { Pill } from '@/components/base/badges/pill'
import { Button } from '@/components/base/buttons/button'
import { Input } from '@/components/base/input/input'
import { Select, SelectItem } from '@/components/base/select/select'
import { Card } from '@/components/base/card/card'
import { ROLE_ACCENT } from '@/components/navConfig'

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
  const accent = ROLE_ACCENT[role]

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
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Incomplete Profile Warning */}
      {isIncomplete && (
        <div className="flex items-start gap-3 rounded-lg border border-amber/30 bg-amber/8 px-5 py-4">
          <AlertTriangle className="h-5 w-5 text-amber mt-0.5 shrink-0" />
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-amber">
              Complete your profile
            </p>
            <p className="text-xs text-amber/80 leading-relaxed">
              Please fill in the following:{' '}
              {emptyFields.map((f, i) => (
                <span key={f}>
                  <strong className="text-amber">{f}</strong>
                  {i < emptyFields.length - 1 && ', '}
                </span>
              ))}
              . An incomplete profile may limit access to certain features.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center gap-3">
        <Button
          color="tertiary"
          size="sm"
          iconLeading={ArrowLeft}
          onClick={() => navigate(-1)}
          aria-label="Go back"
        />
        <div>
          <h1 className="text-2xl font-bold text-deep-50 tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>Profile</h1>
          <p className="text-sm text-deep-300">Manage your account and personal information.</p>
        </div>
      </div>

      {/* Profile Card */}
      <Card noPadding className="overflow-hidden">
        {/* Banner */}
        <div className="h-24 bg-gradient-to-r from-accent/8 via-accent/4 to-transparent" />

        <div className="px-6 pb-6">
          {/* Avatar + Name */}
          <div className="flex items-end gap-4 -mt-8">
            <Avatar
              size="2xl"
              initials={initials}
              className="ring-4 ring-surface shadow-md"
              contentClassName={`${accent.solidBg} [&>span]:text-primary-foreground [&>span]:text-2xl`}
            />
            <div className="pb-1">
              <h2 className="text-lg font-bold text-deep-50" style={{ fontFamily: 'var(--font-display)' }}>{displayName}</h2>
              <div className="flex items-center gap-2 mt-0.5">
                <Pill color={rolePillColor} size="sm" uppercase>{roleLabel}</Pill>
                <span className="text-xs text-deep-400">{user?.email}</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Personal Information */}
      <Card className="space-y-5">
        <div className="flex items-center gap-2 mb-1">
          <User className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-bold text-deep-50" style={{ fontFamily: 'var(--font-display)' }}>Personal Information</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Full Name"
            icon={User}
            value={fullName}
            onChange={(value) => setFullName(value)}
            placeholder="Your full name"
          />
          <Input
            label="Email"
            type="email"
            icon={Mail}
            value={user?.email || ''}
            isDisabled
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Department"
            icon={Building2}
            value={department}
            onChange={(value) => setDepartment(value)}
            placeholder="e.g. Computer Science"
          />
          {role === 'student' && (
            <>
              <Input
                label="Student ID"
                icon={GraduationCap}
                value={studentId}
                onChange={(value) => setStudentId(value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                pattern="\d{6}"
                placeholder="e.g. 717224"
                hint="Use the official 6-digit student ID format."
              />
              <Select
                label="Year Level"
                placeholder="Select year"
                selectedKey={yearLevel || null}
                onSelectionChange={(key) => setYearLevel(key ? String(key) : '')}
              >
                {YEAR_OPTIONS.map((option) => (
                  <SelectItem key={option.id} id={option.id} label={option.label} />
                ))}
              </Select>
              <Select
                label="Section"
                placeholder="Not assigned"
                selectedKey={sectionSelectValue(studentSection?.section) || null}
                isDisabled
                hint="Admins manage official section assignment."
              >
                {SECTION_OPTIONS.map((section) => (
                  <SelectItem key={section} id={section} label={section} />
                ))}
              </Select>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 pt-2">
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
            <span className="text-xs text-emerald font-medium">Profile updated.</span>
          )}
        </div>
      </Card>

      {/* Academic Info (read-only summary) */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2 mb-1">
          <BookOpen className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-bold text-deep-50" style={{ fontFamily: 'var(--font-display)' }}>Academic Summary</h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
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
            <div key={item.label} className="rounded-md bg-surface-warm/40 px-4 py-3">
              <div className="text-[10px] font-semibold text-deep-400 uppercase tracking-wider">{item.label}</div>
              <div className="text-sm font-medium text-deep-100 mt-1">{item.value}</div>
            </div>
          ))}
        </div>
      </Card>

      {/* Change Password */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2 mb-1">
          <Lock className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-bold text-deep-50" style={{ fontFamily: 'var(--font-display)' }}>Change Password</h3>
        </div>

        {pwError && (
          <div className="rounded-md bg-rose/8 border border-rose/20 px-4 py-2.5 text-xs text-rose">{pwError}</div>
        )}
        {pwSuccess && (
          <div className="rounded-md bg-emerald/8 border border-emerald/20 px-4 py-2.5 text-xs text-emerald">{pwSuccess}</div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="New Password"
            type="password"
            value={newPassword}
            onChange={(value) => setNewPassword(value)}
            placeholder="At least 6 characters"
          />
          <Input
            label="Confirm New Password"
            type="password"
            value={confirmPassword}
            onChange={(value) => setConfirmPassword(value)}
            placeholder="Re-enter password"
          />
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
      <Card className="space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <Shield className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-bold text-deep-50" style={{ fontFamily: 'var(--font-display)' }}>Account Settings</h3>
        </div>

        <button
          onClick={() => navigate('/preferences')}
          className="w-full flex items-center justify-between px-4 py-3 rounded-md hover:bg-surface-warm/50 transition-all text-left"
        >
          <div>
            <div className="text-sm font-medium text-deep-100">Preferences</div>
            <div className="text-xs text-deep-400">Email notifications, dark mode, display settings</div>
          </div>
          <span className="text-deep-300 text-sm">→</span>
        </button>

        <button
          onClick={() => navigate('/help')}
          className="w-full flex items-center justify-between px-4 py-3 rounded-md hover:bg-surface-warm/50 transition-all text-left"
        >
          <div>
            <div className="text-sm font-medium text-deep-100">Help & Support</div>
            <div className="text-xs text-deep-400">FAQs, keyboard shortcuts, documentation</div>
          </div>
          <span className="text-deep-300 text-sm">→</span>
        </button>
      </Card>

      {/* Danger Zone */}
      <div className="rounded-lg border border-rose/20 bg-rose/3 p-6">
        <h3 className="text-sm font-bold text-rose mb-1" style={{ fontFamily: 'var(--font-display)' }}>Danger Zone</h3>
        <p className="text-xs text-deep-400 mb-4">
          Permanently delete your account and all associated data. This action cannot be undone.
        </p>
        <Button
          color="secondary-destructive"
          size="sm"
          onClick={async () => {
            if (window.confirm('Are you sure you want to delete your account? This cannot be undone.')) {
              await logout()
            }
          }}
        >
          Delete Account
        </Button>
      </div>
    </div>
  )
}
