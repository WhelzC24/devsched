-- Fix check constraints on tasks to match frontend types
-- Frontend TaskStatus: 'todo' | 'in_progress' | 'under_review' | 'completed' | 'cancelled'
-- Frontend TaskPriority: 'low' | 'medium' | 'high' | 'critical'

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_status_check;
ALTER TABLE tasks ADD CONSTRAINT tasks_status_check
  CHECK (status = ANY (ARRAY['todo'::text, 'in_progress'::text, 'under_review'::text, 'completed'::text, 'cancelled'::text]));

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_priority_check;
ALTER TABLE tasks ADD CONSTRAINT tasks_priority_check
  CHECK (priority = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'critical'::text]));
