// 3.4: how you are, in more detail. Habits with a number, when you slept, what moved you, what was part of
// a day, anything you count, and the doctor's visits. Every column has a default, so what was there stays as it is.
module.exports = `
ALTER TABLE habits ADD COLUMN kind TEXT NOT NULL DEFAULT 'tick';
ALTER TABLE habits ADD COLUMN target REAL;
ALTER TABLE habits ADD COLUMN unit TEXT;
ALTER TABLE habits ADD COLUMN step REAL;
ALTER TABLE habits ADD COLUMN icon TEXT;
ALTER TABLE habits ADD COLUMN colour TEXT;
ALTER TABLE habits ADD COLUMN part TEXT;
CREATE TABLE habit_values (
  habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE, date TEXT NOT NULL, value REAL NOT NULL, PRIMARY KEY (habit_id, date)
) STRICT;
CREATE TABLE sleep_times (date TEXT PRIMARY KEY, bed TEXT NOT NULL, up TEXT NOT NULL) STRICT;
CREATE TABLE moves (id TEXT PRIMARY KEY, date TEXT NOT NULL, kind TEXT NOT NULL, minutes INTEGER NOT NULL, at INTEGER) STRICT;
CREATE INDEX moves_date ON moves (date);
CREATE TABLE day_tags (date TEXT NOT NULL, tag TEXT NOT NULL, PRIMARY KEY (date, tag)) STRICT;
CREATE TABLE trackers (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('number', 'yes', 'five')), unit TEXT, goal REAL,
  good TEXT NOT NULL DEFAULT 'none' CHECK (good IN ('up', 'down', 'none')), step REAL, icon TEXT, position REAL NOT NULL, created_at INTEGER NOT NULL, archived_at INTEGER
) STRICT;
CREATE TABLE tracker_log (
  tracker_id TEXT NOT NULL REFERENCES trackers(id) ON DELETE CASCADE, date TEXT NOT NULL, value REAL NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (tracker_id, date)
) STRICT;
-- a visit is a plan too, so it's on its day and can remind you
CREATE TABLE appointments (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, date TEXT NOT NULL, time TEXT, place TEXT, notes TEXT, plan_id TEXT, created_at INTEGER NOT NULL
) STRICT;
CREATE TABLE doctor_questions (
  id TEXT PRIMARY KEY, text TEXT NOT NULL, answer TEXT, position REAL NOT NULL, created_at INTEGER NOT NULL, done_at INTEGER
) STRICT;
`;
