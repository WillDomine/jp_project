CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE FUNCTION forbid_slug_change() RETURNS trigger AS $$
BEGIN
  IF NEW.slug IS DISTINCT FROM OLD.slug THEN
    RAISE EXCEPTION 'slug is immutable';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE curriculums (
  id VARCHAR(255) PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  level VARCHAR(2) CHECK (level IN ('N5', 'N4', 'N3', 'N2', 'N1')),
  color VARCHAR(7) NOT NULL DEFAULT '#4F46E5' CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  status VARCHAR(10) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  position INT NOT NULL DEFAULT 0 CHECK (position >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- At most one curriculum per JLPT level; custom ones have NULL level
CREATE UNIQUE INDEX curriculums_level_unique ON curriculums (level) WHERE level IS NOT NULL;

CREATE TABLE lessons (
  id VARCHAR(255) PRIMARY KEY,
  curriculum_id VARCHAR(255) NOT NULL REFERENCES curriculums(id) ON DELETE CASCADE,
  slug VARCHAR(100) NOT NULL,
  title VARCHAR(255) NOT NULL,
  unit_title VARCHAR(255),
  goal TEXT,
  position INT NOT NULL CHECK (position >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (curriculum_id, slug),
  UNIQUE (curriculum_id, position) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE items (
  id VARCHAR(255) PRIMARY KEY,
  curriculum_id VARCHAR(255) NOT NULL REFERENCES curriculums(id) ON DELETE CASCADE,
  lesson_id VARCHAR(255) NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  position INT NOT NULL CHECK (position >= 0),
  type VARCHAR(10) NOT NULL CHECK (type IN ('word', 'sentence')),
  text TEXT NOT NULL,
  reading TEXT NOT NULL,
  meaning TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (lesson_id, position) DEFERRABLE INITIALLY DEFERRED
);

-- A word appears once per curriculum (same word in different curriculums is fine)
CREATE UNIQUE INDEX items_word_unique
  ON items (curriculum_id, text, reading) WHERE type = 'word';
CREATE INDEX items_curriculum_id_idx ON items (curriculum_id);

CREATE TRIGGER curriculums_updated BEFORE UPDATE ON curriculums
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER lessons_updated BEFORE UPDATE ON lessons
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER items_updated BEFORE UPDATE ON items
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  CREATE TRIGGER curriculums_slug_immutable BEFORE UPDATE ON curriculums
    FOR EACH ROW EXECUTE FUNCTION forbid_slug_change();
  CREATE TRIGGER lessons_slug_immutable BEFORE UPDATE ON lessons
    FOR EACH ROW EXECUTE FUNCTION forbid_slug_change();
    
CREATE TABLE lesson_progress (
  user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id VARCHAR(255) NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);
CREATE INDEX lesson_progress_lesson_id_idx ON lesson_progress (lesson_id);