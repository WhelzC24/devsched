-- Fix missing columns (name on projects, title/priority/due_date on tasks)
-- Already applied to remote - kept here to maintain migration chain

ALTER TABLE projects ADD COLUMN IF NOT EXISTS name text NOT NULL DEFAULT '';

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS title text NOT NULL DEFAULT '';
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'medium';
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS due_date date;
