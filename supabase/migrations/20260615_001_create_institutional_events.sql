-- Create institutional_events table if it doesn't exist
CREATE TABLE IF NOT EXISTS institutional_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  event_type TEXT NOT NULL DEFAULT 'institutional' CHECK (event_type IN ('class', 'exam', 'deadline', 'thesis', 'institutional', 'holiday')),
  event_date DATE NOT NULL,
  start_time TIME,
  end_time TIME,
  location TEXT,
  created_by UUID REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE institutional_events ENABLE ROW LEVEL SECURITY;

-- Drop old policies if they exist
drop policy if exists "Anyone can read institutional events" on institutional_events;
drop policy if exists "Admins can insert institutional events" on institutional_events;
drop policy if exists "Admins can update institutional events" on institutional_events;
drop policy if exists "Admins can delete institutional events" on institutional_events;
drop policy if exists "Users can insert institutional events" on institutional_events;
drop policy if exists "Users can update own institutional events" on institutional_events;
drop policy if exists "Users can delete own institutional events" on institutional_events;

-- Everyone can read (needed for calendar display)
CREATE POLICY "Anyone can read institutional events"
  ON institutional_events FOR SELECT
  TO authenticated
  USING (true);

-- Any authenticated user can insert their own events
CREATE POLICY "Users can insert institutional events"
  ON institutional_events FOR INSERT
  TO authenticated
  WITH CHECK (created_by = auth.uid());

-- Users can update their own events
CREATE POLICY "Users can update own institutional events"
  ON institutional_events FOR UPDATE
  TO authenticated
  USING (created_by = auth.uid())
  WITH CHECK (created_by = auth.uid());

-- Users can delete their own events
CREATE POLICY "Users can delete own institutional events"
  ON institutional_events FOR DELETE
  TO authenticated
  USING (created_by = auth.uid());

-- Also allow anon role for backward compatibility
CREATE POLICY "Anon can read institutional events"
  ON institutional_events FOR SELECT
  TO anon
  USING (true);

-- Index for date-based queries
CREATE INDEX IF NOT EXISTS idx_institutional_events_date ON institutional_events(event_date);
