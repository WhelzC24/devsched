import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { projectMembersService } from '../lib/services'

export type ProjectMember = {
  id: string
  project_id: string
  user_id: string
  role: 'owner' | 'member' | 'viewer'
  joined_at: string
}

type ProjectMembersState = {
  loading: boolean
  members: ProjectMember[]
  error: string | null
  addMember: (userId: string, role?: string) => Promise<ProjectMember>
  removeMember: (userId: string) => Promise<void>
}

export default function useProjectMembers(projectId?: string): ProjectMembersState {
  const [loading, setLoading] = useState(true)
  const [members, setMembers] = useState<ProjectMember[]>([])
  const [error, setError] = useState<string | null>(null)

  const fetchMembers = async () => {
    if (!projectId) {
      setMembers([])
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      const { data, error: fetchError } = await supabase
        .from('project_members')
        .select('*')
        .eq('project_id', projectId)
        .order('joined_at', { ascending: false })

      if (fetchError) {
        setError(fetchError.message)
        setMembers([])
      } else {
        setMembers((data || []) as ProjectMember[])
        setError(null)
      }
    } catch (err) {
      setError((err as Error).message)
      setMembers([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMembers()
  }, [projectId])

  const addMember = async (userId: string, role?: string) => {
    if (!projectId) throw new Error('No project selected')
    try {
      const newMember = await projectMembersService.addMember(projectId, userId, role || 'member')
      setMembers([newMember, ...members])
      return newMember
    } catch (err) {
      setError((err as Error).message)
      throw err
    }
  }

  const removeMember = async (userId: string) => {
    if (!projectId) throw new Error('No project selected')
    try {
      await projectMembersService.removeMember(projectId, userId)
      setMembers(members.filter(m => m.user_id !== userId))
    } catch (err) {
      setError((err as Error).message)
      throw err
    }
  }

  return { loading, members, error, addMember, removeMember }
}
