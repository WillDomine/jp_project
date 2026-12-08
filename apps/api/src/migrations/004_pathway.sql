-- 004_pathway.sql

CREATE TABLE curriculums (
  id VARCHAR(255) PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  title VARCHAR(255) NOT NULL,
  level VARCHAR(2) NOT NULL CHECK (level IN ('N5', 'N4', 'N3', 'N2', 'N1')),
  status VARCHAR(10) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE units (
  id VARCHAR(255) PRIMARY KEY,
  curriculum_id VARCHAR(255) NOT NULL REFERENCES curriculums(id) ON DELETE CASCADE,
  slug VARCHAR(100) NOT NULL,
  title VARCHAR(255) NOT NULL,
  position INT NOT NULL CHECK (position >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (curriculum_id, slug),
  UNIQUE (curriculum_id, position) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE lessons (
  id VARCHAR(255) PRIMARY KEY,
  unit_id VARCHAR(255) NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  slug VARCHAR(100) NOT NULL,
  title VARCHAR(255) NOT NULL,
  position INT NOT NULL CHECK (position >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (unit_id, slug),
  UNIQUE (unit_id, position) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE items (
  id VARCHAR(255) PRIMARY KEY,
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

CREATE TABLE lesson_progress (
  user_id VARCHAR(255) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id VARCHAR(255) NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  score INT CHECK (score BETWEEN 0 AND 100),
  PRIMARY KEY (user_id, lesson_id)
);

CREATE INDEX lesson_progress_lesson_id_idx ON lesson_progress (lesson_id);