-- Person groups (reusable groups of people) and group assignees on events/templates

CREATE TABLE IF NOT EXISTS person_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_person_groups_name_unique
  ON person_groups (LOWER(name));

CREATE TABLE IF NOT EXISTS person_group_members (
  group_id UUID NOT NULL REFERENCES person_groups(id) ON DELETE CASCADE,
  person_id UUID NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (group_id, person_id)
);

CREATE INDEX IF NOT EXISTS idx_person_group_members_person
  ON person_group_members (person_id);

DROP TRIGGER IF EXISTS trg_person_groups_updated_at ON person_groups;
CREATE TRIGGER trg_person_groups_updated_at
  BEFORE UPDATE ON person_groups
  FOR EACH ROW EXECUTE FUNCTION set_updated_at_timestamp();

ALTER TABLE events
  ADD COLUMN IF NOT EXISTS assignee_group_ids UUID[] NOT NULL DEFAULT '{}';

ALTER TABLE event_templates
  ADD COLUMN IF NOT EXISTS assignee_group_ids UUID[] NOT NULL DEFAULT '{}';
