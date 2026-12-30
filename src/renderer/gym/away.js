// Putting a game away, and bringing it back. Nothing is deleted: only the list of games on offer changes.
import { toast } from '../ui/dom.js';
import { state } from '../state.js';
import { byId, choose } from './games/registry.js';
import { RETIRED } from '../../shared/retired.js';

export async function putAway(id, away) {
  const { gamesBack: back, gamesAway: gone } = state.settings; const { name } = byId(id).meta; const without = (l) => l.filter((x) => x !== id);
  try { state.settings = await window.api.setSettings(id in RETIRED ? { gamesBack: away ? without(back) : [...without(back), id] } : { gamesAway: away ? [...without(gone), id] : without(gone) }); } catch (err) { toast(`Couldn’t save that: ${err.message}`); return false; }
  choose(state.settings); toast(away ? `${name} is put away. Its rounds stay, and Games, Put away brings it back.` : `${name} is back in the list.`, 5000); return true;
}
