// The tiles the reader looks at: the phone's own tile (171 × 150 px of a 390 px, 64 mm wide screen), as luminance.
export const TILE = { w: 171, h: 150, mmPerPx: 64 / 390, text: '#ffffff', fill: '#002657', page: '#fbfaf8' };
// difficulty levels 1 to 6 are print sizes, in px of the 390 px wide screen; level 1 is the phone's normal lettering
export const PRINT = [44, 34, 26, 20, 16, 12];
export const PARTS = {
  prefix: ['re-', 'un-', 'pre-', 'dis-', 'mis-'],
  root: ['count', 'lock', 'view', 'agree', 'play', 'read', 'walk', 'jump', 'sing'],
  suffix: ['-able', '-ing', '-ment', '-ed', '-ful', '-ness', '-less'],
};
// parts that finish a word in the lesson, so they have a meaning to learn; the other six only ever appear as wrong answers
export const GOALS = ['re-', 'un-', 'pre-', 'dis-', 'mis-', 'count', 'lock', 'view', 'agree', 'play', 'read', '-able', '-ing', '-ment', '-ed'];
export const GLOSS = { 're-': 'again, back', 'un-': 'not, undo', 'pre-': 'before', 'dis-': 'not, opposite', 'mis-': 'wrongly', count: 'to say how many', lock: 'to close with a key', view: 'to look at', agree: 'to think the same',
  play: 'to take part in a game', read: 'to take in words', '-able': 'can be done', '-ing': 'happening now', '-ment': 'the result of', '-ed': 'in the past' };
// for each: two neighbouring letters swapped, and one letter replaced by one of similar height
export const FOILS = { 're-': ['er-', 'ro-'], 'un-': ['nu-', 'on-'], 'pre-': ['per-', 'pra-'], 'dis-': ['dsi-', 'dia-'], 'mis-': ['msi-', 'mia-'], count: ['cuont', 'ceunt'], lock: ['lcok', 'leck'],
  view: ['veiw', 'viaw'], agree: ['agere', 'agnee'], play: ['paly', 'ploy'], read: ['raed', 'reod'], '-able': ['-albe', '-oble'], '-ing': ['-nig', '-iag'], '-ment': ['-mnet', '-mant'], '-ed': ['-de', '-od'] };
export const kindOf = part => part.startsWith('-') ? 'suffix' : part.endsWith('-') ? 'prefix' : 'root';

const linear = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export const luminance = (r, g, b) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

// Draw one tile on `canvas` and return it as a luminance image. `bars` hides the letters behind one solid bar of the word's own length;
// `size` is the print size in px (longer parts are set at 34/44 of it, as on the phone).
export function tileImage(canvas, label, { family = 'sans-serif', bars = false, size = PRINT[0] } = {}) {
  canvas.width = TILE.w; canvas.height = TILE.h; const g = canvas.getContext('2d', { willReadFrequently: true });
  g.fillStyle = TILE.page; g.fillRect(0, 0, TILE.w, TILE.h);
  g.fillStyle = TILE.fill; g.beginPath(); g.roundRect(0, 0, TILE.w, TILE.h, 10); g.fill();
  g.fillStyle = TILE.text; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${label.length > 5 ? size * 34 / 44 : size}px ${family}`;
  if (bars) { const w = g.measureText(label).width; g.fillRect((TILE.w - w) / 2, TILE.h / 2 - 11, w, 22); }
  else g.fillText(label, TILE.w / 2, TILE.h / 2);
  return fromImageData(g.getImageData(0, 0, TILE.w, TILE.h));
}
export function fromImageData({ data, width, height }) {
  const out = new Float32Array(width * height); for (let i = 0; i < out.length; i++) out[i] = luminance(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  return { w: width, h: height, data: out, mmPerPx: TILE.mmPerPx, surround: luminance(251, 250, 248) };
}
