-- Create institutional_events table for schedule uploads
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

-- RLS: authenticated users can read all events
CREATE POLICY "Anyone can read institutional events"
  ON institutional_events FOR SELECT
  TO authenticated
  USING (true);

-- RLS: admins can insert events
CREATE POLICY "Admins can insert institutional events"
  ON institutional_events FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- RLS: admins can update their own events
CREATE POLICY "Admins can update institutional events"
  ON institutional_events FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- RLS: admins can delete events
CREATE POLICY "Admins can delete institutional events"
  ON institutional_events FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- Index for date-based queries
CREATE INDEX idx_institutional_events_date ON institutional_events(event_date);
