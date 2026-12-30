// 5.1: a drink's number was 1, 2, 3 on every computer, so two computers would mean different glasses by the same
// number. Now it comes from the moment it was drunk. The same drink still gets the same number everywhere.
module.exports = `
UPDATE drinks SET id = CASE WHEN at IS NOT NULL THEN at * 1000 + id % 1000 ELSE CAST(strftime('%s', date) AS INTEGER) * 1000000 + id % 1000 END WHERE id < 1000000000;
`;
