// SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Ready-made hair is shaped like clay: one smooth field moves all of it, so locks that lie side by side go together and nothing tears.
// c.strands.clay = { vol, wave, flick, len: whole hair; g: pulls [x, y, z, dx, dy, dz, reach, mirror], in 0.1 mm, one after the other }
import { skull } from './strands.js';
const U = 1e4, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
/** ready haircuts: [front, back, pigtails, whole-hair sliders]. All of it is artists' hair, mixed and shaped */
export const LOOKS = {
  anime: { straight: ['shino', 'shino'], hime: ['rubin', 'shino'], wavy: ['messy', 'shino', 0, { wave: 80, vol: 15 }], curls: ['bob', 'shino', 0, { wave: 100, vol: 45, len: 80 }], pigtails: ['bob', 'bob', 1], longpig: ['shino', 'shino', 1], sidetail: ['rubin', 'rubin'], sidewave: ['shibu', 'rubin', 0, { wave: 100, vol: 50 }], bob: ['shibu', 'shibu'], flip: ['vita', 'shibu', 0, { flick: 80 }], wavybob: ['bob', 'shibu', 0, { wave: 70, vol: 20 }], round: ['vita', 'vita'], swept: ['bob', 'messy'], messy: ['messy', 'messy'], tousled: ['fumi', 'fumi'], wild: ['messy', 'messy', 0, { vol: 60, flick: 60 }], buzz: ['fumi', 'fumi', 0, { len: 20, vol: -60 }] },
  real: { straight: ['long01', 'long01'], wavy: ['long01', 'long01', 0, { wave: 70, vol: 20 }], curls: ['cloud01', 'cloud01'], layers: ['layer01', 'layer01'], hime: ['fringe01', 'fringe01'], blunt: ['blunt01', 'blunt01'], bluntb: ['blunt02', 'blunt02'], under: ['under01', 'under01'], underb: ['under02', 'under02'], inv: ['inv01', 'inv01'], invb: ['inv02', 'inv02'], bob: ['bob02', 'bob02'], swept: ['bob01', 'bob01'], pony: ['ponytail01', 'ponytail01'], wavypony: ['ponytail01', 'ponytail01', 0, { wave: 80 }], braid: ['braid01', 'braid01'], messy: ['messy01', 'messy01'], choppy: ['chunk01', 'chunk01'], crop: ['short01', 'short01'], textured: ['short02', 'short02'], sidepart: ['short03', 'short03'], slick: ['short04', 'short04'], afro: ['afro01', 'afro01'], bigafro: ['afro01', 'afro01', 0, { vol: 90 }], buzz: ['short01', 'short01', 0, { vol: -60 }] } };
/** the sliders: from, to, start */
export const WHOLE = { vol: [-60, 100, 0], wave: [0, 100, 0], flick: [-100, 100, 0] }, MAX_PULLS = 400;
export function cleanClay(s) {
  if (!s || typeof s !== 'object') return null; const o = {}; for (const [k, [a, b, d]] of Object.entries({ ...WHOLE, len: [20, 160, 100] })) { const v = Math.round(clamp(+s[k] || (k in s ? 0 : d), a, b)); if (v !== d) o[k] = v; }
  if (Array.isArray(s.g)) { o.g = s.g.slice(0, MAX_PULLS).filter((p) => Array.isArray(p) && p.length === 8 && p.every(Number.isFinite)).map((p) => p.map((v, i) => (i === 7 ? +!!v : i === 6 ? clamp(Math.round(v), 30, 4000) : clamp(Math.round(v), -30000, 30000)))); if (!o.g.length) delete o.g; } return Object.keys(o).length ? o : null;
}
/** a drag as pulls: long ones go in short steps, or the hair in front of the hand would fold */
export function pull(c, d, reach, mirror) { const l = Math.hypot(...d), n = Math.max(1, Math.ceil(l / (reach * 0.35))), q = (v) => Math.round(v * U); return Array.from({ length: n }, (_, k) => [...c.map((v, i) => q(v + d[i] * k / n)), ...d.map((v) => q(v / n)), q(reach), +mirror]); }
/** the field as a function that moves [x, y, z] in place, or null. low: where the longest hair ends */
export function field(w, s, low) {
  if (!s || !(s.vol || s.wave || s.flick || s.g?.length)) return null; const [, cy, cz] = w.c, vol = (s.vol || 0) / 100, wave = (s.wave || 0) / 100, fl = (s.flick || 0) / 100, from = cy + 0.02, end = Math.max(low, w.low - 0.55), G = (s.g || []).map((p) => p.map((v, i) => (i < 7 ? v / U : v)));
  return (p) => {
    let [x, y, z] = p; const ox = x, oy = y - cy, oz = z - cz, r0 = Math.hypot(ox, oy, oz) || 1e-6, S0 = y > w.low - 0.01 ? skull(w, ox, oy, oz) : 0, free = S0 ? sm(0.001, 0.028, r0 - S0) : 1;
    if (vol) { const k = 1 + vol * 0.20 * (0.35 + 0.65 * free); x *= k; z = cz + (z - cz) * k; if (y > cy) y = cy + (y - cy) * (1 + vol * 0.16); }
    if (wave) { const a = Math.atan2(x, z - cz), t = sm(from, from - 0.16, y), f = 1.9 * Math.sin(2 * a + 0.6) + 1.3 * Math.sin(5 * a) + 0.7 * Math.sin(11 * a + 2), A = 0.017 * wave * t * free, ph = y * 2 * Math.PI / 0.105 + f, u = Math.sin(ph) * A, o = (0.6 + 0.6 * Math.cos(ph)) * A * 0.8, ca = Math.cos(a), sa = Math.sin(a); x += ca * u + sa * o; z += -sa * u + ca * o; }
    if (fl) { const h = Math.hypot(x, z - cz) || 1e-6, t = clamp((from - 0.03 - y) / Math.max(0.05, from - 0.03 - end), 0, 1.1), d = fl * 0.055 * t ** 3 * (fl > 0 ? 1 : 0.7) * Math.min(1.6, (from - end) / 0.2); x += x / h * d; z += (z - cz) / h * d; if (fl > 0) y += d * 0.35; }
    for (const g of G) { const R2 = g[6] * g[6]; for (let m = 0; m <= g[7]; m++) { const sg = m ? -1 : 1, dx = x - g[0] * sg, dy = y - g[1], dz = z - g[2], q = (dx * dx + dy * dy + dz * dz) / R2; if (q >= 1) continue; const f = (1 - q) * (1 - q) * (0.12 + 0.88 * free) * (g[7] && Math.abs(g[0]) < g[6] ? 1 / (1 + Math.max(0, 1 - Math.abs(2 * g[0]) / g[6]) * 0.9) : 1); x += g[3] * f * sg; y += g[4] * f; z += g[5] * f; } }
    if (y > w.low - 0.01) { const a = x, b = y - cy, c = z - cz, r = Math.hypot(a, b, c), R = skull(w, a, b, c) + clamp(r0 - S0, -0.02, 0.004); if (r < R && r > 0.02) { const k = R / r; x = a * k; y = cy + b * k; z = cz + c * k; } }
    p[0] = x; p[1] = y; p[2] = z;
  };
}
