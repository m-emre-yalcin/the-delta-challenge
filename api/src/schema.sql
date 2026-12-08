PRAGMA foreign_keys = ON;

-- Everyone we know about: members and their contacts. profile_key = normalised LinkedIn URL (NULL for Google-only contacts).
CREATE TABLE IF NOT EXISTS people (
  id           INTEGER PRIMARY KEY,
  profile_key  TEXT UNIQUE,
  name         TEXT NOT NULL,
  headline     TEXT,
  location     TEXT,
  about        TEXT,
  company      TEXT,           -- current, from enrichment exp[0] if present, else Connections snapshot
  position     TEXT,
  role_source  TEXT,           -- 'enrichment' | 'connections' | 'google' | 'profile'
  role_as_of   TEXT,
  skills       TEXT,           -- JSON array
  education    TEXT,           -- JSON array
  fetched_at   TEXT,
  is_member    INTEGER NOT NULL DEFAULT 0  -- a user of our app (kept even with no connectors)
);

CREATE TABLE IF NOT EXISTS experience (
  person_id   INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  company     TEXT,
  title       TEXT,
  start       TEXT,
  end         TEXT,
  location    TEXT,
  description TEXT
);
CREATE INDEX IF NOT EXISTS experience_person ON experience(person_id);

-- A data source shared by a member. Members = people who own >= 1 connector.
CREATE TABLE IF NOT EXISTS connectors (
  id         INTEGER PRIMARY KEY,
  owner_id   INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,    -- 'linkedin' | 'google'
  source     TEXT NOT NULL,    -- folder under data/
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (owner_id, kind)
);

-- owner knows person, via a connector. No message/note text stored, only aggregates.
CREATE TABLE IF NOT EXISTS edges (
  connector_id INTEGER NOT NULL REFERENCES connectors(id) ON DELETE CASCADE,
  owner_id     INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  person_id    INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  connected_on TEXT,
  msg_count    INTEGER NOT NULL DEFAULT 0,
  last_msg_at  TEXT,
  warm         INTEGER NOT NULL DEFAULT 0,   -- intro/dinner/party/coffee style messages
  google_tie   INTEGER NOT NULL DEFAULT 0,   -- 0..3 from Google contact notes
  strength     REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (connector_id, person_id)
);
CREATE INDEX IF NOT EXISTS edges_person ON edges(person_id);

CREATE VIRTUAL TABLE IF NOT EXISTS people_fts USING fts5(name, headline, about, role, skills, history, location);
