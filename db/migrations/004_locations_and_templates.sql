-- Locations directory and reusable Event Templates (with nested sub-events JSONB)

CREATE TABLE IF NOT EXISTS locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  calendar_id UUID REFERENCES calendars(id) ON DELETE SET NULL,
  title VARCHAR(160) NOT NULL,
  description TEXT,
  location VARCHAR(160),
  assignees TEXT[] NOT NULL DEFAULT '{}',
  is_all_day BOOLEAN NOT NULL DEFAULT FALSE,
  default_start_time TIME DEFAULT '09:00',
  default_end_time TIME DEFAULT '11:00',
  sub_events JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_event_templates_updated_at ON event_templates;
CREATE TRIGGER trg_event_templates_updated_at
  BEFORE UPDATE ON event_templates
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

-- Seed initial locations from any existing events
INSERT INTO locations (name)
SELECT DISTINCT TRIM(location)
FROM events
WHERE location IS NOT NULL AND TRIM(location) <> ''
ON CONFLICT (name) DO NOTHING;
