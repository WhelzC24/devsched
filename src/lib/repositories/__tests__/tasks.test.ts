import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockDb = vi.hoisted(() => ({
  select: vi.fn().mockReturnThis(),
  from: vi.fn().mockReturnThis(),
  where: vi.fn().mockReturnThis(),
  orderBy: vi.fn().mockReturnThis(),
  limit: vi.fn().mockReturnThis(),
  insert: vi.fn().mockReturnThis(),
  update: vi.fn().mockReturnThis(),
  delete: vi.fn().mockReturnThis(),
  set: vi.fn().mockReturnThis(),
  values: vi.fn().mockReturnThis(),
  returning: vi.fn().mockResolvedValue([]),
}))

vi.mock('../../drizzle', () => ({
  db: mockDb,
}))

import { TasksRepository } from '../tasks'

describe('TasksRepository', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('should have all required methods', () => {
    expect(typeof TasksRepository.findAll).toBe('function')
    expect(typeof TasksRepository.findById).toBe('function')
    expect(typeof TasksRepository.findByProject).toBe('function')
    expect(typeof TasksRepository.create).toBe('function')
    expect(typeof TasksRepository.update).toBe('function')
    expect(typeof TasksRepository.delete).toBe('function')
  })

  it('findAll should query all tasks ordered by createdAt desc', async () => {
    await TasksRepository.findAll()
    expect(mockDb.select).toHaveBeenCalled()
    expect(mockDb.from).toHaveBeenCalled()
    expect(mockDb.orderBy).toHaveBeenCalled()
  })

  it('findById should return null when no task found', async () => {
    mockDb.limit.mockResolvedValue([])
    const result = await TasksRepository.findById('test-id')
    expect(result).toBeNull()
    expect(mockDb.where).toHaveBeenCalled()
    expect(mockDb.limit).toHaveBeenCalledWith(1)
  })

  it('findById should return task when found', async () => {
    const mockTask = { id: 'test-id', title: 'Test Task' }
    mockDb.limit.mockResolvedValue([mockTask])
    const result = await TasksRepository.findById('test-id')
    expect(result).toEqual(mockTask)
  })

  it('findByProject should query tasks by projectId', async () => {
    await TasksRepository.findByProject('project-123')
    expect(mockDb.where).toHaveBeenCalled()
    expect(mockDb.orderBy).toHaveBeenCalled()
  })

  it('create should insert and return new task', async () => {
    const mockTask = { id: 'new-id', title: 'New Task', projectId: 'proj-1' }
    mockDb.returning.mockResolvedValue([mockTask])
    const result = await TasksRepository.create({ title: 'New Task', projectId: 'proj-1' })
    expect(result).toEqual(mockTask)
    expect(mockDb.insert).toHaveBeenCalled()
    expect(mockDb.values).toHaveBeenCalled()
    expect(mockDb.returning).toHaveBeenCalled()
  })

  it('update should update and return task', async () => {
    const mockTask = { id: 'update-id', title: 'Updated Task' }
    mockDb.returning.mockResolvedValue([mockTask])
    const result = await TasksRepository.update('update-id', { title: 'Updated Task' })
    expect(result).toEqual(mockTask)
    expect(mockDb.update).toHaveBeenCalled()
    expect(mockDb.set).toHaveBeenCalledWith({ title: 'Updated Task' })
    expect(mockDb.returning).toHaveBeenCalled()
  })

  it('delete should delete task by id', async () => {
    await TasksRepository.delete('delete-id')
    expect(mockDb.delete).toHaveBeenCalled()
    expect(mockDb.where).toHaveBeenCalled()
  })
})
