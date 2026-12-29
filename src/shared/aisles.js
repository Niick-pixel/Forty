// Where things are in a shop, so a shopping list isn't walked back and forth. Only words; a thing it doesn't know goes last.
export const AISLES = [
  ['Fruit and vegetables', 'apple banana orange lemon lime pear grape berr melon mango avocado tomato potato onion garlic carrot pepper cucumber lettuce salad spinach broccoli cabbage mushroom courgette zucchini aubergine celery ginger herb basil parsley fruit vegetable'],
  ['Bakery', 'bread roll bagel baguette croissant toast tortilla wrap bun cake'],
  ['Dairy and eggs', 'milk cheese yogurt yoghurt butter cream egg quark mozzarella parmesan'],
  ['Meat and fish', 'chicken beef pork ham bacon sausage turkey mince steak fish salmon tuna shrimp prawn tofu'],
  ['Frozen', 'frozen ice pizza'],
  ['Pantry', 'rice pasta noodle flour sugar salt oil vinegar sauce beans lentil chickpea oats cereal honey jam nut spice stock soup can tin peanut chocolate biscuit cookie crisps chips snack'],
  ['Drinks', 'water juice coffee tea beer wine soda cola drink'],
  ['Household', 'soap detergent sponge paper foil bag battery bulb cleaner bleach towel tissue candle toilet'],
  ['Care', 'shampoo toothpaste toothbrush deodorant cream razor plaster cotton sunscreen lotion'],
];
const OTHER = 'Everything else';
const words = AISLES.map(([name, list]) => [name, list.split(' ')]);

/** "2 oat milks" → 'Dairy and eggs'. The last word that's known decides: in "peanut butter" that's butter, so a few pairs are named. */
const PAIRS = [[/peanut butter|almond butter/i, 'Pantry'], [/ice cream/i, 'Frozen'], [/hand cream|sun ?cream|face cream/i, 'Care'], [/toilet paper|kitchen (roll|paper)|paper towel|tea ?light/i, 'Household'], [/orange juice|apple juice|coconut water/i, 'Drinks'], [/tomato sauce|coconut milk|tomato paste|bell pepper(corn)/i, 'Pantry']];
export function aisleOf(text) {
  const t = String(text || '').toLowerCase(); const pair = PAIRS.find(([re]) => re.test(t)); if (pair) return pair[1];
  for (const w of (t.match(/\p{L}+/gu) || []).reverse()) { const hit = words.find(([, list]) => list.some((k) => w === k || w === `${k}s` || w === `${k}es` || (k.length > 3 && w.startsWith(k) && w.length <= k.length + 3))); if (hit) return hit[0]; }
  return OTHER;
}
/** [{ text, … }] in the order you'd walk past them: [[aisle, items]]. */
export function byAisle(items) { const order = [...AISLES.map(([n]) => n), OTHER]; const m = new Map(order.map((n) => [n, []])); for (const x of items) m.get(aisleOf(x.text)).push(x); return [...m].filter(([, xs]) => xs.length); }
