-- CronoApp initial PostgreSQL schema
-- Supports configurable multi-calendars, events, and arbitrarily nested recursive sub-events.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(100) PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS calendars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(80) NOT NULL,
  slug VARCHAR(80) NOT NULL UNIQUE,
  color VARCHAR(20) NOT NULL DEFAULT '#2563EB',
  description TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  calendar_id UUID NOT NULL REFERENCES calendars(id) ON DELETE RESTRICT,
  title VARCHAR(160) NOT NULL,
  description TEXT,
  location VARCHAR(160),
  assignees TEXT[] NOT NULL DEFAULT '{}',
  is_all_day BOOLEAN NOT NULL DEFAULT FALSE,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT events_end_after_start CHECK (end_at >= start_at)
);

CREATE TABLE IF NOT EXISTS sub_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  parent_sub_event_id UUID REFERENCES sub_events(id) ON DELETE CASCADE,
  title VARCHAR(160) NOT NULL,
  scheduled_time TIME,
  minute_offset INTEGER,
  duration_minutes INTEGER,
  assignees TEXT[] NOT NULL DEFAULT '{}',
  comments TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT sub_events_minute_offset_non_negative CHECK (minute_offset IS NULL OR minute_offset >= 0),
  CONSTRAINT sub_events_duration_positive CHECK (duration_minutes IS NULL OR duration_minutes > 0),
  CONSTRAINT sub_events_no_self_parent CHECK (parent_sub_event_id IS NULL OR parent_sub_event_id <> id)
);

CREATE INDEX IF NOT EXISTS idx_calendars_active_sort
  ON calendars (is_active, sort_order, name);

CREATE INDEX IF NOT EXISTS idx_events_calendar_start
  ON events (calendar_id, start_at);

CREATE INDEX IF NOT EXISTS idx_events_start_end
  ON events (start_at, end_at);

CREATE INDEX IF NOT EXISTS idx_sub_events_tree
  ON sub_events (event_id, parent_sub_event_id, sort_order, created_at);

CREATE OR REPLACE FUNCTION set_updated_at_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_calendars_updated_at ON calendars;
CREATE TRIGGER trg_calendars_updated_at
  BEFORE UPDATE ON calendars
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

DROP TRIGGER IF EXISTS trg_events_updated_at ON events;
CREATE TRIGGER trg_events_updated_at
  BEFORE UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

DROP TRIGGER IF EXISTS trg_sub_events_updated_at ON sub_events;
CREATE TRIGGER trg_sub_events_updated_at
  BEFORE UPDATE ON sub_events
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();
