// Starting points: projects with their usual tasks, notes with their usual headings. Everything can be changed.
export const PROJECTS = {
  move: { name: 'A move', title: 'Moving house', tasks: ['Give notice', 'Book a van and people', 'Collect boxes', 'Sort out what to give away', 'Change your address everywhere', 'Electricity, gas and internet', 'Pack room by room', 'A bag for the first night', 'Read the meters', 'Hand over the keys'] },
  trip: { name: 'A trip', title: 'A trip', tasks: ['Pick the dates', 'Book the way there and back', 'Book a place to stay', 'Check passport and papers', 'List what to see', 'Tell someone where you are', 'Get money or a card that works', 'Pack', 'Water the plants, empty the fridge'] },
  learn: { name: 'Learning', title: 'Learning ', tasks: ['Write down why', 'Find one good course or book', 'Set a fixed time in the week', 'Do the first lesson', 'Practise ten times', 'Make something small with it', 'Show it to someone', 'Decide what comes next'] },
  event: { name: 'An event', title: 'An event', tasks: ['Date, place and how many people', 'Set a budget', 'Write the list of guests', 'Send the invitations', 'Food and drinks', 'Music and seats', 'Who helps with what', 'Buy what’s missing', 'Set up', 'Say thank you'] },
};
const day = () => new Date().toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' });
export const NOTES = {
  journal: { name: 'Journal', title: () => day(), body: '## What happened\n\n\n## How it felt\n\n\n## Good today\n\n- \n\n#journal' },
  meeting: { name: 'Meeting', title: () => `Meeting, ${day()}`, body: '## Who\n\n- \n\n## What was said\n\n- \n\n## Decided\n\n- \n\n## To do\n\n- [ ] \n\n#meeting' },
  recipe: { name: 'Recipe', title: () => '', body: '| For | Time |\n| --- | --- |\n| 2 people | 30 min |\n\n## You need\n\n- [ ] \n\n## How\n\n1. \n\n#recipe' },
  trip: { name: 'Trip', title: () => '', body: '| Day | Where | What |\n| --- | --- | --- |\n| 1 |  |  |\n| 2 |  |  |\n\n## Pack\n\n- [ ] \n\n## To see\n\n- \n\n#trip' },
};
