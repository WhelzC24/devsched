-- Seed test data for DevSched dashboard
-- Run this manually in Supabase SQL Editor if needed

-- First, create a real test user and get their ID
-- (In production, use Supabase auth API, but for testing we can insert directly)

-- Assuming you have a confirmed user with ID: <your-user-id>
-- Replace the UUID below with your actual user ID from the profiles table

-- Insert test projects
INSERT INTO projects (id, name, description, status, created_by, created_at, updated_at)
VALUES
  (gen_random_uuid(), 'DevSched MVP', 'Complete the minimum viable product for DevSched', 'active', auth.uid(), NOW(), NOW()),
  (gen_random_uuid(), 'API Integration', 'Integrate with institutional calendar API', 'active', auth.uid(), NOW(), NOW()),
  (gen_random_uuid(), 'Mobile App', 'Build iOS/Android companion apps', 'active', auth.uid(), NOW(), NOW())
ON CONFLICT DO NOTHING;

-- Insert test tasks for this week
INSERT INTO tasks (id, title, description, status, priority, due_date, created_by, created_at, updated_at)
VALUES
  (gen_random_uuid(), 'Wire Dashboard to real data', 'Connect dashboard stats to Supabase queries', 'in_progress', 'high', (CURRENT_DATE + INTERVAL '2 days')::date, auth.uid(), NOW(), NOW()),
  (gen_random_uuid(), 'Add task creation form', 'Build form UI for creating new tasks', 'todo', 'high', (CURRENT_DATE + INTERVAL '3 days')::date, auth.uid(), NOW(), NOW()),
  (gen_random_uuid(), 'Write database schema', 'Create migrations for tasks and projects tables', 'completed', 'critical', (CURRENT_DATE - INTERVAL '1 days')::date, auth.uid(), NOW(), NOW()),
  (gen_random_uuid(), 'Design Kanban board', 'Plan layout and interactions', 'completed', 'medium', (CURRENT_DATE - INTERVAL '2 days')::date, auth.uid(), NOW(), NOW()),
  (gen_random_uuid(), 'Set up auth flow', 'Implement Supabase authentication', 'completed', 'critical', (CURRENT_DATE - INTERVAL '3 days')::date, auth.uid(), NOW(), NOW()),
  (gen_random_uuid(), 'Test RLS policies', 'Verify row-level security enforcement', 'todo', 'medium', (CURRENT_DATE + INTERVAL '4 days')::date, auth.uid(), NOW(), NOW())
ON CONFLICT DO NOTHING;
