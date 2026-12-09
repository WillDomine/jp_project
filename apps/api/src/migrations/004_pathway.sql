CREATE TABLE curriculums (
  id VARCHAR(255) PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  level VARCHAR(2) NOT NULL UNIQUE CHECK (level IN ('N5', 'N4', 'N3', 'N2', 'N1')),
  color VARCHAR(7) NOT NULL DEFAULT '#4F46E5' CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE lessons (
  id VARCHAR(255) PRIMARY KEY,
  curriculum_id VARCHAR(255) NOT NULL REFERENCES curriculums(id) ON DELETE CASCADE,
  slug VARCHAR(100) NOT NULL,
  title VARCHAR(255) NOT NULL,
  unit_title VARCHAR(255),
  goal TEXT,
  position INT NOT NULL CHECK (position >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (curriculum_id, slug),
  UNIQUE (curriculum_id, position)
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
  UNIQUE (lesson_id, position)
);

-- A word is taught once per curriculum
CREATE UNIQUE INDEX items_word_unique
  ON items (curriculum_id, text, reading) WHERE type = 'word';
CREATE INDEX items_curriculum_id_idx ON items (curriculum_id);

CREATE TABLE lesson_progress (
  user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id VARCHAR(255) NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, lesson_id)
);

CREATE INDEX lesson_progress_lesson_id_idx ON lesson_progress (lesson_id);