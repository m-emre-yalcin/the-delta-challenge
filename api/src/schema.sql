PRAGMA foreign_keys = ON;

-- Everyone we know about: group members and their contacts. profile_url is the dedupe key (normalised).
CREATE TABLE IF NOT EXISTS people (
  id          INTEGER PRIMARY KEY,
  profile_url TEXT UNIQUE,
  first_name  TEXT,
  last_name   TEXT,
  company     TEXT,
  position    TEXT,
  headline    TEXT,
  location    TEXT
);

-- One data source shared by a group member (LinkedIn export, Google contacts, ...).
CREATE TABLE IF NOT EXISTS connectors (
  id         INTEGER PRIMARY KEY,
  owner_id   INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- owner knows person, via a connector. Deleting a connector removes its edges.
CREATE TABLE IF NOT EXISTS edges (
  connector_id INTEGER NOT NULL REFERENCES connectors(id) ON DELETE CASCADE,
  owner_id     INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  person_id    INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  strength     REAL NOT NULL DEFAULT 0,
  connected_on TEXT,
  PRIMARY KEY (connector_id, person_id)
);
CREATE INDEX IF NOT EXISTS edges_person ON edges(person_id);
