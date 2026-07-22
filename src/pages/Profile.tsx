import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import useAuth from '../hooks/useAuth'
import {
  User, Mail, Shield, BookOpen, Lock, Save, ArrowLeft,
  Camera, Building2, Calendar, GraduationCap, AlertTriangle
} from 'lucide-react'
import { toast } from 'sonner'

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
      const [profileResult, enrollmentResult] = await Promise.all([
        supabase.from('profiles')
        .select('full_name, department, student_id, year_level, created_at')
        .eq('id', userId)
          .single(),
        role === 'student'
          ? supabase
            .from('enrollments')
            .select('course_sections(name, code, year_level, section)')
            .eq('student_id', userId)
            .limit(1)
          : Promise.resolve({ data: [] }),
      ])

      const data = profileResult.data
      if (data) {
        setFullName(data.full_name || userFullName)
        setDepartment(data.department || '')
        setStudentId(data.student_id || '')
        setYearLevel(data.year_level || '')
        setMemberSince(data.created_at ? new Date(data.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '')
      }

      const row = (enrollmentResult.data?.[0] ?? null) as unknown as StudentSectionRow | null
      setStudentSection(singleSection(row?.course_sections ?? null))
    }
    void Promise.resolve().then(loadProfile)
  }, [role, user?.id, user?.full_name])

  const handleSaveProfile = async () => {
    if (!user?.id) return
    setSaving(true)
    setSaved(false)
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: fullName, department, student_id: studentId, year_level: yearLevel })
        .eq('id', user.id)
      if (error) throw error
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
  const roleColor = role === 'admin' ? 'bg-amber/10 text-amber-dark' : role === 'instructor' ? 'bg-accent/10 text-accent-dark' : 'bg-emerald/10 text-emerald-dark'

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
        <div className="flex items-start gap-3 rounded-xl border border-amber/30 bg-amber/8 px-5 py-4">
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
        <button
          onClick={() => navigate(-1)}
          className="p-2 rounded-lg text-deep-300 hover:text-deep-100 hover:bg-surface-warm/50 transition-all"
          aria-label="Go back"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-deep-50 tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>Profile</h1>
          <p className="text-sm text-deep-300">Manage your account and personal information.</p>
        </div>
      </div>

      {/* Profile Card */}
      <div className="glass-card overflow-hidden">
        {/* Banner */}
        <div className="h-24 bg-gradient-to-r from-accent/8 via-accent/4 to-transparent" />

        <div className="px-6 pb-6">
          {/* Avatar + Name */}
          <div className="flex items-end gap-4 -mt-8">
            <div className="relative">
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-accent text-white text-2xl font-bold border-4 border-surface shadow-md">
                {initials}
              </div>
              <button
                onClick={() => toast.info('Profile photo upload coming soon')}
                className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-surface border border-border-cream text-deep-300 hover:text-accent hover:bg-surface-warm transition-all"
                aria-label="Change profile photo"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="pb-1">
              <h2 className="text-lg font-bold text-deep-50" style={{ fontFamily: 'var(--font-display)' }}>{displayName}</h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={`tag-pill text-[10px] ${roleColor}`}>{roleLabel}</span>
                <span className="text-xs text-deep-400">{user?.email}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Personal Information */}
      <div className="glass-card p-6 space-y-5">
        <div className="flex items-center gap-2 mb-1">
          <User className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-bold text-deep-50" style={{ fontFamily: 'var(--font-display)' }}>Personal Information</h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-full-name" className="block text-xs font-medium text-deep-300 mb-1.5">Full Name</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-deep-400" />
              <input
                id="profile-full-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-field pl-10"
                placeholder="Your full name"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-deep-300 mb-1.5">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-deep-400" />
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="input-field pl-10 opacity-60 cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-deep-300 mb-1.5">Department</label>
            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-deep-400" />
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="input-field pl-10"
                placeholder="e.g. Computer Science"
              />
            </div>
          </div>
          {role === 'student' && (
            <>
              <div>
                <label className="block text-xs font-medium text-deep-300 mb-1.5">Student ID</label>
                <div className="relative">
                  <GraduationCap className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-deep-400" />
                  <input
                    type="text"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    className="input-field pl-10"
                    placeholder="e.g. 2023-0001"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-deep-300 mb-1.5">Year Level</label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-deep-400" />
                  <select
                    value={yearLevel}
                    onChange={(e) => setYearLevel(e.target.value)}
                    className="input-field pl-10"
                  >
                    <option value="">Select year</option>
                    <option value="1">1st Year</option>
                    <option value="2">2nd Year</option>
                    <option value="3">3rd Year</option>
                    <option value="4">4th Year</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="profile-section" className="block text-xs font-medium text-deep-300 mb-1.5">Section</label>
                <select
                  id="profile-section"
                  value={sectionSelectValue(studentSection?.section)}
                  disabled
                  className="input-field"
                >
                  <option value="">Not assigned</option>
                  {SECTION_OPTIONS.map(section => <option key={section} value={section}>{section}</option>)}
                </select>
                <p className="mt-1 text-[11px] text-deep-400">Admins manage official section assignment.</p>
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={handleSaveProfile}
            disabled={saving}
            className="btn btn-primary"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Changes'}
          </button>
          {saved && (
            <span className="text-xs text-emerald font-medium">Profile updated.</span>
          )}
        </div>
      </div>

      {/* Academic Info (read-only summary) */}
      <div className="glass-card p-6 space-y-4">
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
            <div key={item.label} className="rounded-xl bg-surface-warm/40 px-4 py-3">
              <div className="text-[10px] font-semibold text-deep-400 uppercase tracking-wider">{item.label}</div>
              <div className="text-sm font-medium text-deep-100 mt-1">{item.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Change Password */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex items-center gap-2 mb-1">
          <Lock className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-bold text-deep-50" style={{ fontFamily: 'var(--font-display)' }}>Change Password</h3>
        </div>

        {pwError && (
          <div className="rounded-lg bg-rose/8 border border-rose/20 px-4 py-2.5 text-xs text-rose">{pwError}</div>
        )}
        {pwSuccess && (
          <div className="rounded-lg bg-emerald/8 border border-emerald/20 px-4 py-2.5 text-xs text-emerald">{pwSuccess}</div>
        )}

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-deep-300 mb-1.5">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="input-field"
              placeholder="At least 6 characters"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-deep-300 mb-1.5">Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="input-field"
              placeholder="Re-enter password"
            />
          </div>
        </div>

        <button
          onClick={handleChangePassword}
          disabled={changingPw || !newPassword || !confirmPassword}
          className="btn btn-ghost"
        >
          <Lock className="h-3.5 w-3.5" />
          {changingPw ? 'Updating...' : 'Update Password'}
        </button>
      </div>

      {/* Quick Links */}
      <div className="glass-card p-6 space-y-3">
        <div className="flex items-center gap-2 mb-1">
          <Shield className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-bold text-deep-50" style={{ fontFamily: 'var(--font-display)' }}>Account Settings</h3>
        </div>

        <button
          onClick={() => navigate('/preferences')}
          className="w-full flex items-center justify-between px-4 py-3 rounded-xl hover:bg-surface-warm/50 transition-all text-left"
        >
          <div>
            <div className="text-sm font-medium text-deep-100">Preferences</div>
            <div className="text-xs text-deep-400">Email notifications, dark mode, display settings</div>
          </div>
          <span className="text-deep-300 text-sm">→</span>
        </button>

        <button
          onClick={() => navigate('/help')}
          className="w-full flex items-center justify-between px-4 py-3 rounded-xl hover:bg-surface-warm/50 transition-all text-left"
        >
          <div>
            <div className="text-sm font-medium text-deep-100">Help & Support</div>
            <div className="text-xs text-deep-400">FAQs, keyboard shortcuts, documentation</div>
          </div>
          <span className="text-deep-300 text-sm">→</span>
        </button>
      </div>

      {/* Danger Zone */}
      <div className="rounded-2xl border border-rose/20 bg-rose/3 p-6">
        <h3 className="text-sm font-bold text-rose mb-1" style={{ fontFamily: 'var(--font-display)' }}>Danger Zone</h3>
        <p className="text-xs text-deep-400 mb-4">
          Permanently delete your account and all associated data. This action cannot be undone.
        </p>
        <button
          onClick={async () => {
            if (window.confirm('Are you sure you want to delete your account? This cannot be undone.')) {
              await logout()
            }
          }}
          className="px-4 py-2 rounded-lg text-xs font-semibold text-rose bg-rose/8 hover:bg-rose/15 transition-all border border-rose/20"
        >
          Delete Account
        </button>
      </div>
    </div>
  )
}
