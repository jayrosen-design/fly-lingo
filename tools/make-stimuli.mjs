// Render every tile the experiment uses, once, so the results do not depend on the fonts of the machine that runs it.
// Writes tools/stimuli.json.gz: { meta, images: { "set|label": base64 of 8-bit luminance } }.
import fs from 'node:fs'; import zlib from 'node:zlib'; import { serve, ROOT } from './serve.mjs'; import { launch } from './browser.mjs';
const FONTS = { sans: '"Liberation Sans"', serif: '"Liberation Serif"', mono: '"DejaVu Sans Mono"' };
const srv = await serve({ extra: { '/stimuli.html': '<!doctype html><meta charset="utf-8"><canvas></canvas>' } }), b = await launch(), p = await b.newPage();
await p.goto(srv.url + '/stimuli.html');
const out = await p.evaluate(async FONTS => {
  const S = await import('/reader/stimuli.js'), cv = document.createElement('canvas'), images = {}, all = Object.values(S.PARTS).flat();
  const probe = cv.getContext('2d'), width = f => { probe.font = `700 44px ${f}`; return probe.measureText('agreeing').width; };
  const fallback = width('"no such font", serif'); const widths = Object.fromEntries(Object.entries(FONTS).map(([k, f]) => [k, width(`${f}, serif`)]));
  const wide = (text, f) => { probe.font = `700 ${S.PRINT[0]}px ${f}`; return probe.measureText(text).width; }, fitted = (text, f, like) => S.PRINT[0] * like / wide(text, f); // the size at which `text` is as wide as `like`
  const put = (set, label, opt, text = label) => { const im = S.tileImage(cv, text, opt); let s = ''; im.data.forEach(v => { s += String.fromCharCode(Math.round(v * 255)); }); images[`${set}|${label}`] = btoa(s); };
  for (const l of all) { for (const f of Object.keys(FONTS)) put(f, l, { family: FONTS[f] }); put('upper', l, { family: FONTS.sans }, l.toUpperCase()); put('bars', l, { family: FONTS.sans, bars: true }); S.PRINT.slice(1).forEach((size, i) => put(`level${i + 2}`, l, { family: FONTS.sans, size })); }
  // the unseen lettering again, resized so that every word is as wide as in the training font; and the training font as wide as the capitals
  for (const l of all) { const like = wide(l, FONTS.sans); for (const f of ['serif', 'mono']) put(`${f}-fit`, l, { family: FONTS[f], size: fitted(l, FONTS[f], like) }); put('upper-fit', l, { family: FONTS.sans, size: fitted(l.toUpperCase(), FONTS.sans, like) }, l.toUpperCase()); put('sans-wide', l, { family: FONTS.sans, size: fitted(l, FONTS.sans, wide(l.toUpperCase(), FONTS.sans)) }); }
  for (const g of S.GOALS) { put('swap', g, { family: FONTS.sans }, S.FOILS[g][0]); put('replace', g, { family: FONTS.sans }, S.FOILS[g][1]); }
  return { images, widths, fallback, tile: S.TILE };
}, FONTS);
await b.close(); srv.close();
for (const [k, w] of Object.entries(out.widths)) if (k !== 'serif' && w === out.fallback) throw new Error(`font for "${k}" is not installed: ${FONTS[k]}`);
fs.writeFileSync(`${ROOT}/tools/stimuli.json.gz`, zlib.gzipSync(JSON.stringify({ meta: { fonts: FONTS, tile: out.tile }, images: out.images }), { level: 9 }));
console.log(Object.keys(out.images).length, 'tiles', out.widths, Math.round(fs.statSync(`${ROOT}/tools/stimuli.json.gz`).size / 1024) + ' KB');
