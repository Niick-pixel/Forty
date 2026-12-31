// Starting points: projects with their usual tasks, notes with their usual headings. Everything can be changed.
export const PROJECTS = {
  room: { name: 'Paint a room', title: 'Paint a room', tasks: ['Choose the colour', 'Measure the walls', 'Buy paint, tape and rollers', 'Empty the room', 'Tape the edges', 'First coat', 'Second coat', 'Put everything back'] },
  move: { name: 'Move house', title: 'Moving house', tasks: ['Give notice', 'Book a van and people', 'Collect boxes', 'Sort out what to give away', 'Change your address everywhere', 'Electricity, gas and internet', 'Pack room by room', 'A bag for the first night', 'Read the meters', 'Hand over the keys'] },
  trip: { name: 'A trip', title: 'A trip', tasks: ['Pick the dates', 'Book the way there and back', 'Book a place to stay', 'Check passport and papers', 'List what to see', 'Tell someone where you are', 'Get money or a card that works', 'Pack', 'Water the plants, empty the fridge'] },
  exam: { name: 'An exam', title: 'An exam', tasks: ['Date and what it covers', 'Collect old exams', 'Split it into topics', 'One topic a week', 'Make cards for what won’t stick', 'A practice exam against the clock', 'Go over the mistakes', 'Pack the bag the evening before'] },
  make: { name: 'Something to make', title: 'Something to make', tasks: ['Draw it', 'List the material', 'Buy or borrow it', 'Make a rough one', 'Make the real one', 'Finish the surface', 'Show it to someone'] },
  learn: { name: 'Learning', title: 'Learning ', tasks: ['Write down why', 'Find one good course or book', 'Set a fixed time in the week', 'Do the first lesson', 'Practise ten times', 'Make something small with it', 'Show it to someone', 'Decide what comes next'] },
  event: { name: 'A party', title: 'A party', tasks: ['Date, place and how many people', 'Set a budget', 'Write the list of guests', 'Send the invitations', 'Food and drinks', 'Music and seats', 'Who helps with what', 'Buy what’s missing', 'Set up', 'Say thank you'] },
};
const day = () => new Date().toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' });
export const NOTES = {
  journal: { name: 'Journal', title: () => day(), body: '## What happened\n\n\n## How it felt\n\n\n## Good today\n\n- \n\n#journal' },
  meeting: { name: 'Meeting', title: () => `Meeting, ${day()}`, body: '## Who\n\n- \n\n## What was said\n\n- \n\n## Decided\n\n- \n\n## To do\n\n- [ ] \n\n#meeting' },
  recipe: { name: 'Recipe', title: () => '', body: '| For | Time |\n| --- | --- |\n| 2 people | 30 min |\n\n## You need\n\n- [ ] \n\n## How\n\n1. \n\n#recipe' },
  trip: { name: 'Trip', title: () => '', body: '| Day | Where | What |\n| --- | --- | --- |\n| 1 |  |  |\n| 2 |  |  |\n\n## Pack\n\n- [ ] \n\n## To see\n\n- \n\n#trip' },
};

/** Maps to begin with. Every idea can be renamed or removed. */
export const MAPS = {
  week: { name: 'My week', ideas: [['Must happen', []], ['Would be nice', []], ['People to see', []], ['For me', []], ['Let go of', []]] },
  decision: { name: 'A decision', ideas: [['What I could do', []], ['What speaks for it', []], ['What speaks against it', []], ['What I don’t know yet', []], ['Who to ask', []], ['Decide by', []]] },
  trip: { name: 'A trip', ideas: [['Where', []], ['When', []], ['Getting there', []], ['Where to sleep', []], ['To see', []], ['To pack', []]] },
};
