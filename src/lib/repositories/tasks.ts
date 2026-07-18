import { eq, desc } from 'drizzle-orm'
import { db } from '../drizzle'
import { tasks } from '../db/schema'

export const TasksRepository = {
  async findAll() {
    return db.select().from(tasks).orderBy(desc(tasks.createdAt))
  },

  async findById(id: string) {
    const result = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1)
    return result[0] ?? null
  },

  async findByProject(projectId: string) {
    return db.select().from(tasks)
      .where(eq(tasks.projectId, projectId))
      .orderBy(desc(tasks.createdAt))
  },

  async create(data: typeof tasks.$inferInsert) {
    const result = await db.insert(tasks).values(data).returning()
    return result[0]
  },

  async update(id: string, data: Partial<typeof tasks.$inferInsert>) {
    const result = await db.update(tasks).set(data).where(eq(tasks.id, id)).returning()
    return result[0]
  },

  async delete(id: string) {
    await db.delete(tasks).where(eq(tasks.id, id))
  },
}
