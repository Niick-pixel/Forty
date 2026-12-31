// 6.0: what you say in the daily check-in besides mood, energy and how rested you are. Several answers a day keep their
// time. The key is the same on every computer, so two computers never overwrite each other's.
module.exports = `
CREATE TABLE day_answers (date TEXT NOT NULL, q TEXT NOT NULL, at INTEGER NOT NULL, v TEXT NOT NULL, PRIMARY KEY (date, q, at)) STRICT;
`;
