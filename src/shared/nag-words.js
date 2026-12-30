// What a reminder can be answered with: the same words on Windows' notification and in the app.
// done, later (in 30 minutes), no (not today). Medicine is never here: a dose is answered in its own alarm.
const SNOOZE = 'In 30 minutes';
const WORDS = {
  plan: { done: 'Done', later: SNOOZE, no: 'Not today' },
  habit: { done: 'Done', later: SNOOZE, no: 'Not today' },
  water: { done: 'Drank one', later: SNOOZE, no: 'Not today' },
  routine: { done: 'Start', later: SNOOZE, no: 'Not today' },
  bed: { done: 'Good night', later: SNOOZE },
  close: { done: 'Start', later: SNOOZE },
  checkin: { done: 'Start', later: SNOOZE, no: 'Not today' },
  midday: { done: 'Show me', later: SNOOZE },
  date: { done: 'Got it' },
  review: { done: 'Start', no: 'Not this week' },
  talk: { done: 'Show me' }, // an interview
  chase: { done: 'Show me', later: SNOOZE, no: 'Not today' }, // applications waiting for a word from you
};
export const nagWord = (kind) => WORDS[kind]?.done || 'Done';
/** [['done', 'Done'], …] in the order they're shown. */
export const nagButtons = (kind) => Object.entries(WORDS[kind] || {});
