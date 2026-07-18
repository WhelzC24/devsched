import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { projectsService } from '../lib/services'

export type ProjectStatus = 'active' | 'archived' | 'completed'

export type Project = {
  id: string
  name: string
  description: string | null
  status: ProjectStatus
  created_by: string
  created_at: string
  updated_at: string
}

type ProjectsState = {
  loading: boolean
  projects: Project[]
  error: string | null
  createProject: (name: string, description?: string) => Promise<Project>
  updateProject: (id: string, updates: any) => Promise<Project>
  deleteProject: (id: string) => Promise<void>
}

export default function useProjects(): ProjectsState {
  const [loading, setLoading] = useState(true)
  const [projects, setProjects] = useState<Project[]>([])
  const [error, setError] = useState<string | null>(null)

  const fetchProjects = async () => {
    try {
      setLoading(true)
      const { data, error: fetchError } = await supabase
        .from('projects')
        .select('*')
        .order('created_at', { ascending: false })

      if (fetchError) {
        setError(fetchError.message)
        setProjects([])
      } else {
        setProjects((data || []) as Project[])
        setError(null)
      }
    } catch (err) {
      setError((err as Error).message)
      setProjects([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProjects()
  }, [])

  const createProject = async (name: string, description?: string) => {
    try {
      const newProject = await projectsService.createProject(name, description)
      setProjects([newProject, ...projects])
      return newProject
    } catch (err) {
      setError((err as Error).message)
      throw err
    }
  }

  const updateProject = async (id: string, updates: any) => {
    try {
      const updated = await projectsService.updateProject(id, updates)
      setProjects(projects.map(p => p.id === id ? updated : p))
      return updated
    } catch (err) {
      setError((err as Error).message)
      throw err
    }
  }

  const deleteProject = async (id: string) => {
    try {
      await projectsService.deleteProject(id)
      setProjects(projects.filter(p => p.id !== id))
    } catch (err) {
      setError((err as Error).message)
      throw err
    }
  }

  return { loading, projects, error, createProject, updateProject, deleteProject }
}
