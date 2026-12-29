// 3.3: routines and how long they really took, when you drank, and pictures (kept in here, so every copy
// of your data has them too). Nothing that was there before changes.
module.exports = `
CREATE TABLE routines (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, icon TEXT, steps_json TEXT NOT NULL, days_json TEXT, at TEXT, remind INTEGER NOT NULL DEFAULT 0,
  position REAL NOT NULL, created_at INTEGER NOT NULL, archived_at INTEGER
) STRICT;
CREATE TABLE routine_runs (
  id TEXT PRIMARY KEY, routine_id TEXT NOT NULL REFERENCES routines(id) ON DELETE CASCADE, date TEXT NOT NULL,
  started_at INTEGER NOT NULL, ended_at INTEGER NOT NULL, ms INTEGER NOT NULL, steps_json TEXT NOT NULL
) STRICT;
CREATE INDEX routine_runs_date ON routine_runs (date, routine_id);
CREATE TABLE drinks (
  id INTEGER PRIMARY KEY, date TEXT NOT NULL, at INTEGER, kind TEXT NOT NULL DEFAULT 'water', ml INTEGER, glasses REAL NOT NULL
) STRICT;
CREATE INDEX drinks_date ON drinks (date);
CREATE TABLE pictures (
  id TEXT PRIMARY KEY, mime TEXT NOT NULL, data TEXT NOT NULL, w INTEGER NOT NULL, h INTEGER NOT NULL, created_at INTEGER NOT NULL
) STRICT;
`;
