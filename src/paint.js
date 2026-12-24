// SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Painting: what the paint is, where it goes on a texture, and how it is laid over the finished pictures. No panels here (studio.js).
//   recipe.paint = { surface: [layer, …] }, bottom first · layer = { id, name, img, op, vis, blend }
//   A surface is a picture, not a body part: paint belongs to a garment and comes back when it is worn again, in every style.
//   Painting on the model works in 3D: every pixel of a picture knows its place on the body, so a stroke does not see texture seams.
//   Where one picture serves many places (hair locks, left and right shoes), unwrap.js gives every piece a patch of its own to paint.
import { S, newId } from './recipe.js';
import { spread } from './unwrap.js';

export const BLENDS = { normal: 'source-over', multiply: 'multiply', screen: 'screen', overlay: 'overlay' }, MAX_LAYERS = 12;
const art = new Map(), waiting = new Set(); let told = () => {};   // image id -> canvas
export const onArt = (fn) => { told = fn; };
export const sizeOf = (key) => (/hair|iris|boots|loafers|sandals|ribbon|tie|cat-ears/.test(key) ? 512 : 1024);
const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h }), ctx = (c) => c.getContext('2d', { willReadFrequently: true });
/** the surface a part shows; null: it cannot be painted */
export const keyOf = (p) => (p.role === 'face' || p.role === 'skin' || p.role === 'iris' ? p.role : /^(hair|top|bottom|shoes|neck|ears|item)$/.test(p.slot || '') && !/^(cap|lens|acc)$/.test(p.role) ? (p.own ? `${p.imgKey}@${p.half || p.slot}` : p.imgKey) : null);
/** paint made before every lock had its own patch: it goes on each of them, as it looked */
export async function adopt(B, c) { for (const p of Object.values(B.parts)) { const k = p.own && keyOf(p), old = k && c.paint?.[p.imgKey]; if (!old || c.paint[k]) continue; await ready(c); c.paint[k] = old.map((l) => { const n = { ...l, id: newId(), img: null }, im = picture(l); if (im) setPicture(n, spread(p.own, im)); return n; }); } for (const p of Object.values(B.parts)) if (p.own && keyOf(p) && c.paint?.[p.imgKey]) delete c.paint[p.imgKey]; }
/** skin-tight clothes are pictures on the skin, with their own paint */
export const tight = (l) => (/^(scalp|brief|tuck)\b/.test(l.name) ? null : 's-' + l.name.replace(/\.[fm]$/, ''));
const out = (B, s) => s.N || surfaces(B).find((x) => x.key === s.key)?.N;
/** every layer of a character, also of the looks that wait while another style is shown */
export const paints = (c) => [...Object.values(c.paint || {}), ...Object.values(c.kept?.paint || {})];
/** everything that can be painted on a dressed body: [{ key, slot, parts, layer }] */
export function surfaces(B) {
  const P = B.full || B.parts, out = new Map(); for (const [n, p] of Object.entries(P)) { const k = keyOf(p); if (!k) continue; if (!out.has(k)) out.set(k, { key: k, slot: p.slot || p.role, half: p.half, role: p.role, own: p.own, N: B.real ? (p.role === 'skin' ? 2048 : p.role === 'iris' ? 512 : 1024) : 0, parts: [] }); out.get(k).parts.push(n); }
  for (const l of P.skin.layers || []) { const k = tight(l); if (k) out.set(k, { key: k, slot: l.slot, role: 'skin', N: B.real ? 2048 : 0, parts: ['skin'], layer: l }); } return [...out.values()];
}

// ---------- pictures ----------
/** a layer's canvas; null while it is still being read */
export function picture(l) {
  if (!l.img) return null; const c = art.get(l.img); if (c) return c; const src = S.images[l.img]; if (!src || waiting.has(l.img)) return null; waiting.add(l.img); const im = new Image(), id = l.img;
  im.onload = () => { waiting.delete(id); const k = canvas(im.width, im.height); ctx(k).drawImage(im, 0, 0); art.set(id, k); told(); }; im.onerror = () => { waiting.delete(id); art.set(id, canvas(8)); told(); }; im.src = src; return null;
}
/** wait until every layer of a character can be drawn */
export async function ready(c) { for (let i = 0; i < 200; i++) { const l = Object.values(c.paint || {}).flat().filter((x) => x.img && !picture(x) && S.images[x.img]); if (!l.length) return; await new Promise((r) => setTimeout(r, 25)); } }
/** a new picture for a layer. The one before stays only as data, for undo */
export function setPicture(l, c) { const old = l.img; l.img = newId(); art.set(l.img, c); if (old) shelve(old); }
function shelve(id) { const c = art.get(id); if (!c || S.images[id]) { if (c) setTimeout(() => { if (!inUse(id)) art.delete(id); }, 0); return; } c.toBlob((b) => { const f = new FileReader(); f.onload = () => { S.images[id] = f.result; if (!inUse(id)) art.delete(id); }; f.readAsDataURL(b); }, 'image/webp', 1); }
const inUse = (id) => S.list.some((c) => paints(c).some((l) => l.some((x) => x.img === id)));
/** before saving: every picture in use as text (webp, lossless) */
S.encode = () => { for (const c of S.list) for (const l of paints(c).flat()) if (l.img && !S.images[l.img] && art.has(l.img)) S.images[l.img] = art.get(l.img).toDataURL('image/webp', 1); };
/** what the paint of a part depends on */
/** what was cut out of a garment, the hair or the body on the sprite */
export const cuts = (c, k) => (c.paint?.[k] || []).filter((l) => l.cut && l.vis && picture(l));
/** pixels drawn on the sprite: the pixel style reads them one by one (pixel.js, c.noInk), everywhere else they are paint like any other */
const skip = (l, c) => l.ink && c.noInk;
export const sign = (p, c) => { const k = keyOf(p); if (!k || !c.paint) return ''; if (p.own && c.paint[k]?.length && !c.paint[k].some((l) => l.img)) return ''; const keys = p.role === 'skin' ? [k, ...(p.layers || []).map(tight)] : [k]; return JSON.stringify(keys.map((q) => (c.paint[q] || []).filter((l) => !skip(l, c)).map((l) => [l.img, l.op, l.vis, l.blend, !!picture(l)]))); };
const shown = (c, k) => (c.paint?.[k] || []).filter((l) => l.vis && l.op > 0 && !l.cut && !skip(l, c) && picture(l));
/** does a part show its own, larger picture? */
export const owns = (p, c) => !!p.own && !!c.paint?.[keyOf(p)]?.some((l) => l.img);
/** the finished picture with its paint on it. `into`: reuse this canvas; R: only this part of it [x, y, w, h] */
export function finish(p, plain, c, into, R) {
  const w = plain.width, h = plain.height, jobs = [], k = keyOf(p); if (!k) return plain; const garments = p.role === 'skin' ? (p.layers || []).map((l) => ({ l, key: tight(l) })) : [];
  jobs.push({ key: k, not: garments.filter((g) => g.key).map((g) => g.l.img) }); garments.forEach((g, i) => { if (g.key) jobs.push({ key: g.key, only: g.l.img, i, not: garments.slice(i + 1).filter((q) => q.key).map((q) => q.l.img) }); });
  const todo = jobs.filter((j) => shown(c, j.key).length), holes = jobs.filter((j) => cuts(c, j.key).length && (j.only ? p.nude : !p.facet)).reverse(); if (!todo.length && !holes.length && !into) return plain; const again = into && into.width === w && into.height === h, out = again ? into : canvas(w, h), g = ctx(out), [rx, ry, rw, rh] = again && R ? R : [0, 0, w, h]; g.clearRect(rx, ry, rw, rh); g.drawImage(plain, rx, ry, rw, rh, rx, ry, rw, rh);
  for (const j of todo) { const t = canvas(rw, rh), q = ctx(t); q.translate(-rx, -ry); q.imageSmoothingQuality = 'high'; q.drawImage(out, 0, 0); for (const l of shown(c, j.key)) { q.globalAlpha = l.op; q.globalCompositeOperation = BLENDS[l.blend] || 'source-over'; q.drawImage(picture(l), 0, 0, w, h); } q.globalAlpha = 1; q.globalCompositeOperation = 'destination-in'; q.drawImage(j.only || plain, 0, 0, w, h); q.globalCompositeOperation = 'destination-out'; for (const m of j.not) q.drawImage(m, 0, 0, w, h); g.drawImage(t, rx, ry); }
  // cut-out places: a hole in a garment or, last of all, in the body; under skin-tight clothes the skin comes back. Facets lost those triangles already
  for (const j of holes) for (const l of cuts(c, j.key)) { if (!j.only) { g.save(); g.beginPath(); g.rect(rx, ry, rw, rh); g.clip(); g.globalCompositeOperation = 'destination-out'; g.drawImage(picture(l), 0, 0, w, h); g.restore(); continue; } const t = canvas(rw, rh), q = ctx(t); q.translate(-rx, -ry); q.drawImage(picture(l), 0, 0, w, h); q.globalCompositeOperation = 'source-in'; q.drawImage(p.nude(j.i), 0, 0, w, h); q.globalCompositeOperation = 'destination-in'; q.drawImage(j.only, 0, 0, w, h); g.drawImage(t, rx, ry); }
  return out;
}

// ---------- where each pixel is on the body ----------
const CELL = 0.016, GX = 140, GY = 130, GZ = 60, cellOf = (x, y, z) => { const a = Math.floor(x / CELL) + GX / 2, b = Math.floor(y / CELL) + 2, c = Math.floor(z / CELL) + GZ / 2; return a < 0 || b < 0 || c < 0 || a >= GX || b >= GY || c >= GZ ? -1 : (b * GZ + c) * GX + a; };
/** the map of a surface (kept with the body): pos, nor per pixel; isle: the piece of cloth it is in; shared: one picture for many places */
export function mapOf(B, s) {
  const maps = (B.maps ||= new Map()), id = s.layer ? 'skin' : s.key; if (maps.has(id)) return maps.get(id); const P = B.full || B.parts, N = s.own?.N || (B.real ? out(B, s) : 0) || sizeOf(id), n = N * N, pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), isle = new Int32Array(n).fill(-1), edges = []; let once = 0, twice = 0, base = 0;
  for (const name of s.parts) { const p = { ...P[name], ...(s.own && { uv: P[name].uv2 }) }, I = p.all || p.I, up = new Int32Array(p.P.length / 3).map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let t = 0; t < I.length; t += 3) { const a = find(I[t]); up[find(I[t + 1])] = a; up[find(I[t + 2])] = a; }
    for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], ou = Math.floor((p.uv[v[0] * 2] + p.uv[v[1] * 2] + p.uv[v[2] * 2]) / 3), ov = Math.floor((p.uv[v[0] * 2 + 1] + p.uv[v[1] * 2 + 1] + p.uv[v[2] * 2 + 1]) / 3), X = v.map((i) => (p.uv[i * 2] - ou) * N), Y = v.map((i) => (p.uv[i * 2 + 1] - ov) * N), D = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]), g = base + (s.own ? s.own.isle[v[0]] : find(v[0])); edges.push([X, Y]); if (Math.abs(D) < 1e-6) continue;
      const x0 = Math.max(0, Math.floor(Math.min(...X) - 0.5)), x1 = Math.min(N - 1, Math.ceil(Math.max(...X))), y0 = Math.max(0, Math.floor(Math.min(...Y) - 0.5)), y1 = Math.min(N - 1, Math.ceil(Math.max(...Y)));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, b = ((px - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (py - Y[0])) / D, c = ((X[1] - X[0]) * (py - Y[0]) - (px - X[0]) * (Y[1] - Y[0])) / D, a = 1 - b - c; if (a < -0.001 || b < -0.001 || c < -0.001) continue; const q = y * N + x, w = [a, b, c], at = [0, 1, 2].map((r) => p.P[v[0] * 3 + r] * a + p.P[v[1] * 3 + r] * b + p.P[v[2] * 3 + r] * c); once++; if (isle[q] >= 0 && Math.hypot(at[0] - pos[q * 3], at[1] - pos[q * 3 + 1], at[2] - pos[q * 3 + 2]) > 0.02) twice++; isle[q] = g; for (let r = 0; r < 3; r++) { pos[q * 3 + r] = at[r]; nor[q * 3 + r] = 127 * (p.N[v[0] * 3 + r] * w[0] + p.N[v[1] * 3 + r] * w[1] + p.N[v[2] * 3 + r] * w[2]); } } }
    base += p.P.length / 3; }
  const cover = Uint8Array.from(isle, (v) => +(v >= 0)); for (let r = 0; r < 4; r++) { const add = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = y * N + x; if (isle[q] >= 0) continue; const w = x && isle[q - 1] >= 0 ? q - 1 : x < N - 1 && isle[q + 1] >= 0 ? q + 1 : y && isle[q - N] >= 0 ? q - N : y < N - 1 && isle[q + N] >= 0 ? q + N : -1; if (w >= 0) add.push(q, w); } for (let i = 0; i < add.length; i += 2) { const q = add[i], w = add[i + 1]; isle[q] = isle[w]; for (let k = 0; k < 3; k++) { pos[q * 3 + k] = pos[w * 3 + k]; nor[q * 3 + k] = nor[w * 3 + k]; } } }   // a rim around every piece, so that no seam shows
  const shared = twice > once * 0.2, start = new Int32Array(GX * GY * GZ + 1); let list = null; if (!shared) { const cell = new Int32Array(n).fill(-1); for (let q = 0; q < n; q++) if (isle[q] >= 0) { const c = cellOf(pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]); cell[q] = c; if (c >= 0) start[c + 1]++; } for (let i = 1; i < start.length; i++) start[i] += start[i - 1]; list = new Int32Array(start[start.length - 1]); const fill = start.slice(); for (let q = 0; q < n; q++) if (cell[q] >= 0) list[fill[cell[q]]++] = q; }
  const m = { own: !!s.own, N, pos, nor, isle, cover, shared, start, list, edges }; maps.set(id, m); return m;
}
/** every pixel within r of a point, on the side of the body that faces the same way: fn(pixel, distance, dx, dy, dz) */
export function around(m, c, n, r, fn) {
  const lo = c.map((v) => v - r), hi = c.map((v) => v + r); for (let y = lo[1]; y < hi[1] + CELL; y += CELL) for (let z = lo[2]; z < hi[2] + CELL; z += CELL) for (let x = lo[0]; x < hi[0] + CELL; x += CELL) { const q = cellOf(Math.min(x, hi[0]), Math.min(y, hi[1]), Math.min(z, hi[2])); if (q < 0 || seen.has(q)) continue; seen.add(q); for (let i = m.start[q]; i < m.start[q + 1]; i++) { const t = m.list[i], a = m.pos[t * 3] - c[0], b = m.pos[t * 3 + 1] - c[1], d = m.pos[t * 3 + 2] - c[2], s = a * a + b * b + d * d; if (s < r * r && (!n || m.nor[t * 3] * n[0] + m.nor[t * 3 + 1] * n[1] + m.nor[t * 3 + 2] * n[2] > 12)) fn(t, Math.sqrt(s), a, b, d); } } seen.clear();
}
const seen = new Set();
/** the pixel nearest to a point, or -1 */
export function nearest(m, c, reach = 0.06, n = null) { for (const r of [0.006, 0.02, reach]) { let best = Infinity, at = -1; around(m, c, n, r, (t, d) => { if (d < best) { best = d; at = t; } }); if (at >= 0) return at; } return -1; }
/** a pixel close to a point, looking at a few in each cell only: quick over long distances. [pixel, distance], or null */
export function nearish(m, c, reach) {
  const X = Math.floor(c[0] / CELL), Y = Math.floor(c[1] / CELL), Z = Math.floor(c[2] / CELL), top = Math.ceil(reach / CELL); let best = reach, at = -1;
  for (let r = 0; r <= top && (r - 1) * CELL <= best; r++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) for (let x = -r, e = Math.abs(y) === r || Math.abs(z) === r; x <= r; x += e || x === r ? 1 : 2 * r) { const q = cellOf((X + x + 0.5) * CELL, (Y + y + 0.5) * CELL, (Z + z + 0.5) * CELL); if (q < 0) continue; const a = m.start[q], n = m.start[q + 1] - a, k = Math.max(1, Math.floor(n / 9)); for (let i = 0; i < n; i += k) { const t = m.list[a + i], d = Math.hypot(m.pos[t * 3] - c[0], m.pos[t * 3 + 1] - c[1], m.pos[t * 3 + 2] - c[2]); if (d < best) { best = d; at = t; } } }
  return at < 0 ? null : [at, best];
}
export const placeOf = (m, t) => ({ c: [m.pos[t * 3], m.pos[t * 3 + 1], m.pos[t * 3 + 2]], n: [m.nor[t * 3] / 127, m.nor[t * 3 + 1] / 127, m.nor[t * 3 + 2] / 127] });

// ---------- a stroke ----------
/** colours a layer pixel by pixel. mode: 'paint' | 'erase' | 'soften'. Within one stroke a pixel is never covered twice */
export function stroke(m, from, { mode, color, op }) {
  const N = m.N, out = canvas(N), g = ctx(out); if (from) g.drawImage(from, 0, 0, N, N); const was = g.getImageData(0, 0, N, N), im = g.getImageData(0, 0, N, N), A = was.data, D = im.data, mask = new Uint8Array(N * N); let x0 = N, y0 = N, x1 = -1, y1 = -1, any = false;
  return { canvas: out, /** a: 0…1; rgb: another colour than the brush's, with its own alpha */ dab(t, a, rgb) {
      const v = Math.round(a * 255); if (v < 1 || (!rgb && mode !== 'soften' && v <= mask[t])) return; mask[t] = Math.max(mask[t], v); any = true; const x = t % N, y = (t / N) | 0, i = t * 4; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (mode === 'soften') { let r = 0, gg = 0, b = 0, s = 0, n = 0; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const X = x + p, Y = y + q; if (X < 0 || Y < 0 || X >= N || Y >= N || m.isle[Y * N + X] < 0) continue; const j = (Y * N + X) * 4, w = D[j + 3]; r += D[j] * w; gg += D[j + 1] * w; b += D[j + 2] * w; s += w; n++; } if (!n) return; const k = a * op * 0.5, na = s / n; if (s) { D[i] += (r / s - D[i]) * k; D[i + 1] += (gg / s - D[i + 1]) * k; D[i + 2] += (b / s - D[i + 2]) * k; } D[i + 3] += (na - D[i + 3]) * k; return; }
      const sa = a * op, src = rgb ? D : A; if (mode === 'erase') { D[i + 3] = src[i + 3] * (1 - sa); return; } const c = rgb || color, ba = src[i + 3] / 255 * (1 - sa), oa = sa + ba; for (let k = 0; k < 3; k++) D[i + k] = (c[k] * sa + src[i + k] * ba) / oa; D[i + 3] = oa * 255; },
    /** show what changed and tell where [x, y, w, h]; null when nothing did */ flush() { if (x1 < 0) return null; const R = [x0, y0, x1 - x0 + 1, y1 - y0 + 1]; g.putImageData(im, 0, 0, ...R); x0 = y0 = N; x1 = y1 = -1; return R; }, get any() { return any; } };
}
/** soft: 0 hard edge … 1 all falloff */
export const falloff = (d, r, soft, edge) => { const inner = r * (1 - soft) - edge * (1 - soft); if (d <= inner) return 1; const t = (r - d) / Math.max(1e-9, r - inner); return t <= 0 ? 0 : t * t * (3 - 2 * t); };
/** a round dab in the picture itself. J: how the picture moves per screen pixel [du/dx, dv/dx, du/dy, dv/dy]; fn(pixel, distance 0…1, x, y) */
export function inPicture(m, u, v, r, J, fn) {
  const N = m.N, det = J[0] * J[3] - J[1] * J[2]; if (Math.abs(det) < 1e-14) return; const ru = Math.min(0.5, r * Math.hypot(J[0], J[2])), rv = Math.min(0.5, r * Math.hypot(J[1], J[3])), wrap = (a) => ((a % N) + N) % N;
  for (let y = Math.floor((v - rv) * N); y <= (v + rv) * N; y++) for (let x = Math.floor((u - ru) * N); x <= (u + ru) * N; x++) { const du = (x + 0.5) / N - u, dv = (y + 0.5) / N - v, a = (du * J[3] - dv * J[2]) / det / r, b = (dv * J[0] - du * J[1]) / det / r, d = Math.hypot(a, b); if (d < 1.42) fn(wrap(y) * N + wrap(x), d, a, b); }
}
/** the pixels a fill reaches: 'all' the surface, 'piece' the piece of cloth, 'colour' what looks alike around a pixel (seen: the finished picture) */
export function region(m, t, how, picture) {
  const n = m.N * m.N, out = []; if (how !== 'colour') { for (let q = 0; q < n; q++) if (m.isle[q] >= 0 && (how === 'all' || m.isle[q] === m.isle[t])) out.push(q); return out; }
  const k = canvas(m.N), g = ctx(k); g.drawImage(picture, 0, 0, m.N, m.N); const d = g.getImageData(0, 0, m.N, m.N).data, N = m.N, done = new Uint8Array(n), todo = [t], c = [d[t * 4], d[t * 4 + 1], d[t * 4 + 2]]; done[t] = 1;
  while (todo.length) { const q = todo.pop(); out.push(q); const x = q % N; for (const w of [x ? q - 1 : -1, x < N - 1 ? q + 1 : -1, q - N, q + N]) if (w >= 0 && w < n && !done[w] && m.isle[w] >= 0) { done[w] = 1; const i = w * 4; if (Math.abs(d[i] - c[0]) + Math.abs(d[i + 1] - c[1]) + Math.abs(d[i + 2] - c[2]) < 54) todo.push(w); } } return out;
}
/** repeating patterns that run around the body without a break: kind(place, size) -> 0…1 */
export const PATTERNS = { stripes: (x, y, s) => +(((y / s) % 1 + 1) % 1 < 0.5), pin: (x, y, s) => +(((x / s) % 1 + 1) % 1 < 0.16), checks: (x, y, s) => (+(((x / s) % 1 + 1) % 1 < 0.5) + +(((y / s) % 1 + 1) % 1 < 0.5)) / 2, dots: (x, y, s) => { const r = Math.floor(y / s), a = ((x / s + (r & 1) * 0.5) % 1 + 1) % 1 - 0.5, b = ((y / s) % 1 + 1) % 1 - 0.5; return +(a * a + b * b < 0.062); }, fade: null };
export function pattern(m, kind, size, put) {
  let lo = Infinity, hi = -Infinity; if (kind === 'fade') for (let q = 0; q < m.isle.length; q++) if (m.isle[q] >= 0) { const y = m.shared ? (q / m.N | 0) / m.N : -m.pos[q * 3 + 1]; lo = Math.min(lo, y); hi = Math.max(hi, y); }
  for (let q = 0; q < m.isle.length; q++) { if (m.isle[q] < 0) continue; let x, y; if (m.shared) { x = (q % m.N) / m.N * 0.3; y = (q / m.N | 0) / m.N * 0.3; } else { const [a, b, c] = [m.pos[q * 3], m.pos[q * 3 + 1], m.pos[q * 3 + 2]], arm = Math.abs(a) > 0.2 && b > 1.1; x = arm ? Math.atan2(c, b - 1.28) * 0.05 : Math.atan2(a, c + 0.01) * 0.115; y = arm ? Math.abs(a) : b; } const v = kind === 'fade' ? Math.max(0, Math.min(1, ((m.shared ? (q / m.N | 0) / m.N : -m.pos[q * 3 + 1]) - lo) / Math.max(1e-6, hi - lo) * 1.6 - 0.6)) : PATTERNS[kind](x, y, size); if (v) put(q, v); }
}
