// Only for `npm run alarm:demo`: one invented medicine, due in five seconds, in a throwaway folder.
function startDemo({ meds, life }) {
  const m = meds.save({ name: 'Demo medicine', strength: '10 mg', active: true, schedule: { kind: 'every_n_hours', hours: 24, first: '00:00', amount: '1 tablet', instructions: 'with food' } });
  const s = meds.current(m.id);
  life.db.prepare('UPDATE med_schedules SET rule_json = ? WHERE id = ?').run(JSON.stringify({ hours: 24, anchor: Date.now() + 5000 }), s.id);
  meds.setSettings({ bellMin: 1 });
  meds.reload();
  console.log('Alarm demo: a soft bell in 5 s, the alarm at 17 s, louder at 29 s, harsh at 53 s, last stage at 77 s. Five times faster than the real one.');
}
module.exports = { startDemo };
