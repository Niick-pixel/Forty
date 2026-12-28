// 3.1: how well you slept (1 badly, 2 okay, 3 well), next to the hours. A CHECK can't be changed in place,
// so the table is copied row by row; nothing else about it is different.
module.exports = `
CREATE TABLE metrics_new (
  date TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('water', 'sleep_min', 'sleep_q', 'move_min', 'mood', 'energy')),
  value REAL NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (date, kind)
) STRICT;
INSERT INTO metrics_new (date, kind, value, updated_at) SELECT date, kind, value, updated_at FROM metrics;
DROP TABLE metrics;
ALTER TABLE metrics_new RENAME TO metrics;
`;
