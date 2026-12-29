// 3.5: lists of your own, steps, lists you use again, number goals, a board, note looks, and the month in review.
// More about a to-do lives next to it, not in it, so list_items and plans keep their shape.
module.exports = `
CREATE TABLE lists (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, colour TEXT, position REAL NOT NULL, created_at INTEGER NOT NULL, archived_at INTEGER
) STRICT;
CREATE TABLE todo_more (
  kind TEXT NOT NULL CHECK (kind IN ('item', 'plan')), ref_id TEXT NOT NULL, list_id TEXT, priority INTEGER NOT NULL DEFAULT 0 CHECK (priority BETWEEN 0 AND 3), minutes INTEGER,
  PRIMARY KEY (kind, ref_id)
) STRICT;
CREATE TABLE todo_steps (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK (kind IN ('item', 'plan')), ref_id TEXT NOT NULL, text TEXT NOT NULL, done_on TEXT, position REAL NOT NULL
) STRICT;
CREATE INDEX todo_steps_ref ON todo_steps (kind, ref_id);
CREATE TABLE again_lists (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, icon TEXT, shop INTEGER NOT NULL DEFAULT 0, items_json TEXT NOT NULL CHECK (json_valid(items_json)), position REAL NOT NULL, created_at INTEGER NOT NULL, archived_at INTEGER
) STRICT;
CREATE TABLE again_runs (
  id TEXT PRIMARY KEY, list_id TEXT NOT NULL REFERENCES again_lists(id) ON DELETE CASCADE, started_at INTEGER NOT NULL, finished_at INTEGER, items_json TEXT NOT NULL CHECK (json_valid(items_json))
) STRICT;
CREATE TABLE goal_numbers (
  goal_id TEXT PRIMARY KEY, target REAL NOT NULL, unit TEXT, source TEXT NOT NULL DEFAULT 'hand', start REAL NOT NULL DEFAULT 0
) STRICT;
CREATE TABLE goal_log (
  id TEXT PRIMARY KEY, goal_id TEXT NOT NULL, date TEXT NOT NULL, value REAL NOT NULL
) STRICT;
CREATE INDEX goal_log_goal ON goal_log (goal_id, date);
ALTER TABLE project_tasks ADD COLUMN doing_at INTEGER;
CREATE TABLE note_looks (note_id TEXT PRIMARY KEY REFERENCES notes(id) ON DELETE CASCADE, colour TEXT, folder TEXT) STRICT;
CREATE TABLE monthly_reviews (month TEXT PRIMARY KEY, change TEXT NOT NULL DEFAULT '', done_at INTEGER NOT NULL) STRICT;
`;
