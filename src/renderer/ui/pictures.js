// Pictures from your PC: made small here, kept in Forty's own data, and shown by their id.
import { h } from './dom.js';

const life = window.api.life; const known = new Map();

/** A file or a pasted picture → its id. The long side is 1600 at most, and phone photos stand upright. */
export async function savePicture(file, most = 1600) {
  let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('That isn’t a picture Forty can read.'); }
  const k = Math.min(1, most / Math.max(bmp.width, bmp.height)); const c = h('canvas', { width: Math.max(1, Math.round(bmp.width * k)), height: Math.max(1, Math.round(bmp.height * k)) });
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  const [, data] = c.toDataURL('image/jpeg', 0.84).split(','); return life.addPicture({ mime: 'image/jpeg', data, w: c.width, h: c.height });
}

/** Opens Windows' own file window. Resolves with a file, or null. */
export const chooseFile = (accept = 'image/*') => new Promise((done) => { const i = h('input', { type: 'file', accept }); i.addEventListener('change', () => done(i.files[0] || null)); i.addEventListener('cancel', () => done(null)); i.click(); });

/** The picture with this id. */
export function picture(id, alt = '', attrs = {}) {
  const img = h('img', { alt, draggable: 'false', ...attrs }); if (!known.has(id)) known.set(id, life.picture(id).catch(() => null)); if (known.size > 60) known.delete(known.keys().next().value);
  known.get(id)?.then((p) => { if (p) img.src = `data:${p.mime};base64,${p.data}`; else { known.delete(id); img.dispatchEvent(new Event('gone')); } }); return img;
}
