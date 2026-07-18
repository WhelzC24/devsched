import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  jsonb,
  date,
  time,
  primaryKey,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable('profiles', {
  id: uuid('id').primaryKey(),
  email: text('email'),
  fullName: text('full_name'),
  campus: text('campus').default('BISU Calape'),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  role: text('role').default('student'),
  preferences: jsonb('preferences').default({}),
  studentId: text('student_id'),
  department: text('department'),
  yearLevel: text('year_level'),
  onboardingCompleted: boolean('onboarding_completed').default(false),
});

export const courseSections = pgTable('course_sections', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name'),
  code: text('code'),
  instructorId: uuid('instructor_id').references(() => profiles.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  description: text('description'),
  ownerId: uuid('owner_id').references(() => profiles.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  createdBy: uuid('created_by').defaultRandom(),
  name: text('name').default(''),
  status: text('status').default('active'),
});

export const projectMembers = pgTable('project_members', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').references(() => projects.id),
  userId: uuid('user_id').references(() => profiles.id),
  role: text('role').default('member'),
  joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow(),
});

export const tasks = pgTable('tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title'),
  description: text('description'),
  status: text('status').default('todo'),
  priority: text('priority').default('medium'),
  dueDate: timestamp('due_date', { withTimezone: true }),
  projectId: uuid('project_id').references(() => projects.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  sectionId: uuid('section_id').references(() => courseSections.id),
  createdBy: uuid('created_by'),
  assignedTo: uuid('assigned_to').references(() => profiles.id),
  course: text('course'),
});

export const enrollments = pgTable('enrollments', {
  id: uuid('id').primaryKey().defaultRandom(),
  studentId: uuid('student_id').references(() => profiles.id),
  sectionId: uuid('section_id').references(() => courseSections.id),
  enrolledAt: timestamp('enrolled_at', { withTimezone: true }).defaultNow(),
});

export const institutionalEvents = pgTable('institutional_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title'),
  description: text('description'),
  eventType: text('event_type').default('institutional'),
  eventDate: date('event_date'),
  startTime: time('start_time'),
  endTime: time('end_time'),
  location: text('location'),
  createdBy: uuid('created_by').references(() => profiles.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

export const notifications = pgTable('notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => profiles.id),
  type: text('type'),
  title: text('title'),
  message: text('message').default(''),
  link: text('link'),
  read: boolean('read').default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  audience: text('audience'),
});

export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => profiles.id),
  email: text('email'),
  eventType: text('event_type'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  metadata: jsonb('metadata').default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

export const notificationReads = pgTable(
  'notification_reads',
  {
    notificationId: uuid('notification_id')
      .references(() => notifications.id)
      .notNull(),
    userId: uuid('user_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.notificationId, t.userId] })],
);
