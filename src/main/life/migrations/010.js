// 5.0: Work. Job applications, every step they took, what they ask for, people, interviews and which CV you sent.
// What stage a job is in isn't stored: it follows from work_moves (shared/work.js), so taking a step back is deleting a row.
module.exports = `
CREATE TABLE work_cvs (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, archived_at INTEGER
) STRICT;
CREATE TABLE work_jobs (
  id TEXT PRIMARY KEY, company TEXT NOT NULL, title TEXT NOT NULL, place TEXT NOT NULL DEFAULT '', mode TEXT, type TEXT,
  pay_min REAL, pay_max REAL, pay_cur TEXT, pay_per TEXT, url TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '', cv_id TEXT,
  ad TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', star INTEGER NOT NULL DEFAULT 0, deadline TEXT, quiet_until TEXT,
  created_at INTEGER NOT NULL, edited_at INTEGER NOT NULL, removed_at INTEGER
) STRICT;
CREATE TABLE work_moves (
  id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES work_jobs(id) ON DELETE CASCADE, stage TEXT NOT NULL, date TEXT NOT NULL, reason TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL
) STRICT;
CREATE INDEX work_moves_job ON work_moves (job_id);
CREATE TABLE work_wants (
  id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES work_jobs(id) ON DELETE CASCADE, text TEXT NOT NULL, have TEXT, position REAL NOT NULL
) STRICT;
CREATE INDEX work_wants_job ON work_wants (job_id);
CREATE TABLE work_people (
  id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES work_jobs(id) ON DELETE CASCADE, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT '', contact TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX work_people_job ON work_people (job_id);
CREATE TABLE work_talks (
  id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES work_jobs(id) ON DELETE CASCADE, kind TEXT NOT NULL, date TEXT NOT NULL, time TEXT, minutes INTEGER, who TEXT NOT NULL DEFAULT '', place TEXT NOT NULL DEFAULT '',
  prep_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(prep_json)), how INTEGER, notes TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX work_talks_day ON work_talks (date);
CREATE TABLE work_log (
  id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES work_jobs(id) ON DELETE CASCADE, kind TEXT NOT NULL, date TEXT NOT NULL, text TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL
) STRICT;
CREATE INDEX work_log_job ON work_log (job_id);
`;
