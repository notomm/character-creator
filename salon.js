// SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The Hair style tab. Artists' hair is shaped like clay (clay.js): grab it anywhere and drag, puff it up, bend all of it with a few sliders, cut it, draw locks on it.
// Hair drawn from nothing grows between guide lines instead (grow.js) and has brushes for them. view.js tells what is under the mouse.
import { S, cur, begin } from './recipe.js';
import { K, UNIT, MAX_OWN, along, lengths, partsOf, keyFor, locksOf, guide, pack, settleHair, ownPart, grownPart, centre, top, skull, comb, mould, ownField, resize, A, Y } from './strands.js';
import { GK, KNOBS, clear, wallOf } from './grow.js';
import { WHOLE, LOOKS, MAX_PULLS, field, pull } from './clay.js';
import { family } from './styles.js';
import { btn, seg, slider, check, el, esc, ic, clamp } from './ui.js';
import { T } from './i18n.js';

export const H = { tool: 'pick', size: 90, force: 60, mirror: true, count: 3, width: 14, reach: 7, join: true, pick: null };
const TOOLS = [['pick', 'g'], ['guide', 'n'], ['comb', 'c'], ['cut', 'x'], ['grow', 'l'], ['lift', 'v'], ['smooth', 's'], ['draw', 'd'], ['one', 'o']], HOLD = /grow|lift|smooth/, MAX_G = 24, MAX_Q = 16;
let settle = 0;   // the shade on the skin follows a moment after the hair
/** grown hair has every tool; ready-made hair only those that keep it whole */
const grown = () => cur().strands?.grow, tools = () => TOOLS.filter(([k]) => (grown() ? k !== 'one' : cur().strands?.bald ? /guide|draw/.test(k) : /pick|lift|cut|draw|one/.test(k)));
let host = null, space = false, set = null, run = null, tick = 0, line = null, mouse = null;
const V = () => host.view.tools, len = (x, y, z) => Math.hypot(x, y, z), lerp = (a, b, t) => a + (b - a) * t;

export function start(h) { host = h; set = null; host.view.use(tool); host.draw(); }
export function stop() { if (!host) return; if (run) tool.up(); host.view.use(null); host = null; set = null; H.pick = null; space = false; line = null; }

// ---------- the hair as guides ----------
/** all locks of the shown hair with their guides, in the space of the resting body, and how to get from there to the scene */
function load() {
  const m = V().hair(), c = cur(); if (!m) return null; const B = m.base, key = [B.rev || 0, JSON.stringify(c.strands || 0)].join(); if (set && set.m === m && set.key === key) return set;
  const list = [], s = c.strands || {}; for (const [n, p] of partsOf(B)) { const L = locksOf(p, top(B)), e = s[keyFor(p)] || {}; p.G ||= L.map((l) => guide(l, e[l.i], s.bald && !p.item)); for (const l of L) if (p.G[l.i] && !l.thin) list.push({ id: `${keyFor(p)}/${l.i}`, n, p, l, g: p.G[l.i], rest: l.nodes }); }
  for (const o of s.own || []) list.push({ id: 'own/' + o.s, n: 'hair-own', o, g: { N: Float32Array.from(o.p, (v) => v / UNIT), w: 1, u: o.u / 100 } });
  (s.grow?.groups || []).forEach((q, gi) => q.g.forEach((l, i) => { const N = Float32Array.from(l, (v) => v / UNIT); N.side = /front|side/.test(q.k) ? 1 : /back/.test(q.k) ? -1 : 0; list.push({ id: `g/${gi}/${i}`, n: 'hair-grown', gr: { gi, i }, g: { N, w: 1, u: 0 } }); }));
  const wall = wallOf(B), f = field(wall, s.clay, B.hairLow ?? 0); for (const q of list) { const g = q.l ? f : q.o && ownField(B, s, q.o); if (g) { const v = [0, 0, 0]; q.V = q.g.N.slice(); for (let i = 0; i < q.V.length; i += 3) { v[0] = q.V[i]; v[1] = q.V[i + 1]; v[2] = q.V[i + 2]; g(v); q.V.set(v, i); } } }
  set = { m, B, key, list, c0: centre(B), wall }; place(); return set;
}
/** per lock: scene = scale * rest + shift. Read from the mesh, so every slider and style is in it */
function place() { const { m, list } = set; let head = null; for (const q of list) { if (q.o || q.gr) { q.map = null; continue; } const g = m.meshes[q.n].geometry.attributes, A = g.position.array, P = q.p.P, G = g.grown.array; let k = 0, o = [0, 0, 0]; const v = q.l.v, st = Math.max(1, Math.floor(v.length / 24)); let n = 0; for (let i = 0; i < v.length; i += st) { k += G[v[i]]; n++; } k /= n; for (let i = 0; i < v.length; i += st) for (let r = 0; r < 3; r++) o[r] += (A[v[i] * 3 + r] - k * P[v[i] * 3 + r]) / n; q.map = { k, o }; }
  { const g = m.meshes.skin.geometry.attributes, P = m.base.parts.skin.P, c0 = set.c0; let k = 0, o = [0, 0, 0], n = 0; for (let i = 0; i < P.length / 3; i += 3) if (P[i * 3 + 1] > c0[1] + 0.01 && Math.abs(P[i * 3]) < 0.12) { const s = g.grown.array[i]; k += s; n++; for (let r = 0; r < 3; r++) o[r] += g.position.array[i * 3 + r] - s * P[i * 3 + r]; } if (n) head = { k: k / n, o: o.map((v) => v / n) }; } set.head = head || set.list.find((q) => q.map)?.map || { k: 1, o: [0, 0, 0] }; for (const q of list) q.map ||= set.head; }
/** where a guide is seen: with the clay shape on it */
const seen = (q) => q.V || q.g.N, out = (q, i, s = 1) => { const N = seen(q); return [N[i * 3] * s * q.map.k + q.map.o[0] * s, N[i * 3 + 1] * q.map.k + q.map.o[1], N[i * 3 + 2] * q.map.k + q.map.o[2]]; };

// ---------- the head and the shoulders keep hair outside ----------
function push(N, w, from = 1, gap = 0.006) {
  if (N.side !== undefined) { const p = [0, 0, 0]; for (let i = from; i < N.length / 3; i++) { for (let r = 0; r < 3; r++) p[r] = N[i * 3 + r]; clear(p, w, gap, N.side); N.set(p, i * 3); } return; }
  for (let i = from; i < K; i++) { const j = i * 3; if (N[j + 1] > w.low - 0.005) { const x = N[j], y = N[j + 1] - w.c[1], z = N[j + 2] - w.c[2], r = len(x, y, z), R = skull(w, x, y, z) + gap; if (R > gap && r < R && r > 1e-4) { const k = R / r; N[j] = x * k; N[j + 1] = w.c[1] + y * k; N[j + 2] = w.c[2] + z * k; } }
    else { const x = N[j], z = N[j + 2], r = Math.hypot(x, z), a = Math.floor((Math.atan2(x, z) / Math.PI + 1) / 2 * A) % A, b = Math.floor(N[j + 1] / Y), R = (w.body[b * A + a] || 0) + gap; if (b >= 0 && b < w.rows && R > gap && r < R && r > 1e-4) { N[j] = x * R / r; N[j + 2] = z * R / r; } } }
}
/** give every stretch of a guide its length back, from the root on */
function tight(N, L, from = 1) { for (let i = from; i < N.length / 3; i++) { const a = (i - 1) * 3, b = i * 3, x = N[b] - N[a], y = N[b + 1] - N[a + 1], z = N[b + 2] - N[a + 2], l = len(x, y, z) || 1e-6, k = L[i] / l; N[b] = N[a] + x * k; N[b + 1] = N[a + 1] + y * k; N[b + 2] = N[a + 2] + z * k; } }
const soften = (N, f) => { const O = N.slice(), n = N.length / 3; for (let i = 1; i < n; i++) for (let r = 0; r < 3; r++) { const m = i < n - 1 ? (O[(i - 1) * 3 + r] + O[(i + 1) * 3 + r]) / 2 : O[(n - 2) * 3 + r] * 2 - O[(n - 3) * 3 + r]; N[i * 3 + r] += (m - O[i * 3 + r]) * f; } };

// ---------- one touch of a brush ----------
/** x, y: the brush on the screen; dx, dy: how it moved; sign -1: the other half of the head */
function dab(x, y, dx, dy, alt) {
  const s = set, v = V(), ax = v.axes(), R = H.size / 2, F = H.force / 100, w = s.wall, hub = v.project([s.c0[0] * s.head.k + s.head.o[0], s.c0[1] * s.head.k + s.head.o[1], s.c0[2] * s.head.k + s.head.o[2]])[2], done = run.done;
  for (const q of s.list) {
    if (!q.o && !q.gr) continue; const N = q.g.N, K = N.length / 3, f = [new Float32Array(K), null]; let hit = 0; for (const [j, sg] of H.mirror ? [[0, 1], [1, -1]] : [[0, 1]]) { const e = new Float32Array(K); let any = 0; for (let i = 0; i < K; i++) { const p = v.project(out(q, i, sg)), d = Math.hypot(p[0] - x, p[1] - y) / R; if (d >= 1 || p[2] > hub + 0.03) continue; e[i] = (1 - d * d) ** 2; any = Math.max(any, e[i]); } if (any) f[j] = e; else f[j] = null; hit = Math.max(hit, any); }
    if (!hit) continue; done.add(q); q.L ||= lengths(N); const tool = H.tool, all = hit * F;
    if (tool === 'comb') { for (const [e, sg] of [[f[0], 1], [f[1], -1]]) if (e) { const k = v.metre(hub) / q.map.k * Math.min(1, F * 1.5); for (let i = 1; i < K; i++) if (e[i]) { const u = e[i] * k * Math.min(1, i / K * 3.2); N[i * 3] += (ax.right[0] * dx - ax.up[0] * dy) * u * sg; N[i * 3 + 1] += (ax.right[1] * dx - ax.up[1] * dy) * u; N[i * 3 + 2] += (ax.right[2] * dx - ax.up[2] * dy) * u; } } soften(N, 0.05 * hit); tight(N, q.L); push(N, w); tight(N, q.L); }
    else if (tool === 'grow') { resize(N, 1 + (alt ? -0.035 : 0.035) * all); push(N, w); q.L = lengths(N); }
    else if (tool === 'lift') { for (let i = 1; i < K; i++) { const e = Math.max(f[0]?.[i] || 0, f[1]?.[i] || 0); if (!e) continue; const X = N[i * 3] - w.c[0], Yy = Math.max(0, N[i * 3 + 1] - w.c[1]), Z = N[i * 3 + 2] - w.c[2], l = len(X, Yy, Z) || 1, u = 0.0035 * e * F * (alt ? -1 : 1); N[i * 3] += X / l * u; N[i * 3 + 1] += Yy / l * u; N[i * 3 + 2] += Z / l * u; } push(N, w); q.L = lengths(N); }
    else if (tool === 'smooth') { soften(N, 0.35 * all); tight(N, q.L); push(N, w); q.g.u = Math.max(0, q.g.u - 0.03 * all); }
  }
}
/** show the locks that changed */
function show(list = run?.done) {
  if (!list || !list.size) return; const by = new Map(); let own = false, gr = false; for (const q of list) { if (q.gr) { gr = true; grown().groups[q.gr.gi].g[q.gr.i] = Array.from(q.g.N, (v) => Math.round(v * UNIT)); continue; } if (q.gone) { if (q.o) own = true; else q.p.G[q.l.i] = null; } if (q.o) { q.o.p = Array.from(q.g.N, (v) => Math.round(v * UNIT)); q.o.u = Math.round(q.g.u * 100); own = true; } else { if (!by.has(q.p)) by.set(q.p, new Set()); by.get(q.p).add(q.l.i); } }
  for (const [p] of by) settleHair(p, false); if (own) set.B.parts['hair-own'] = ownPart(set.B, cur()); if (gr) set.B.parts['hair-grown'] = grownPart(set.B, cur()); if (own || by.size) mould(set.B, cur().strands); set.m.rehair(own || gr ? 'shape' : false); clearTimeout(settle); settle = setTimeout(() => host.view.draw(), 200); set.B.rev++; host.view.draw();
}
/** write the guides into the recipe */
function keep(list = run?.done) {
  const c = cur(), s = (c.strands ||= {}); let less = false; for (const q of list || []) { if (q.gr) continue; less ||= q.gone; if (q.o) { if (q.gone) s.own = s.own.filter((o) => o !== q.o); continue; } const k = keyFor(q.p); (s[k] ||= {})[q.l.i] = q.gone ? 0 : pack(q.l, q.g); } S.dirty = true; if (s.own && !s.own.length) delete s.own; if (!Object.keys(s).length) delete c.strands; set.B.combed = less ? '' : JSON.stringify(c.strands || 0); set.key = less ? '' : [set.B.rev, set.B.combed].join(); host.changed();
}

// ---------- cutting ----------
function snip(a, b) {
  const cl = cur().strands?.clay; if (cl?.len) { const s = cur().strands; for (const q of set.list) if (q.l) (s[keyFor(q.p)] ||= {})[q.l.i] = pack(q.l, q.g); delete cl.len; }   // the length slider becomes part of the cut
  const v = V(), cross = (p, q) => { const d = (b[0] - a[0]) * (q[1] - p[1]) - (b[1] - a[1]) * (q[0] - p[0]); if (Math.abs(d) < 1e-6) return -1; const t = ((p[0] - a[0]) * (q[1] - p[1]) - (p[1] - a[1]) * (q[0] - p[0])) / d, u = ((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / d; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? u : -1; }, done = new Set(), p3 = [0, 0, 0], tip = (sg) => { const t = top(set.B), h = set.head; return v.project([t[0] * h.k * sg + h.o[0] * sg, t[1] * h.k + h.o[1], t[2] * h.k + h.o[2]]); };
  for (const q of set.list) for (const sg of H.mirror ? [1, -1] : [1]) { if (!q.gr && cross(tip(sg), v.project(out(q, 0, sg))) >= 0) { q.gone = true; done.add(q); break; } /* it starts beyond the line */ let last = null; const n = 24; for (let i = 0; i <= n; i++) { along(seen(q), i / n, p3); const p = v.project([(p3[0] * q.map.k + q.map.o[0]) * sg, p3[1] * q.map.k + q.map.o[1], p3[2] * q.map.k + q.map.o[2]]); if (last) { const u = cross(last, p); if (u >= 0) { const t = Math.max(0.12, (i - 1 + u) / n); if (t < 0.985) { resize(q.g.N, t); q.L = null; done.add(q); } break; } } last = p; } }
  return done;
}

// ---------- drawing new locks ----------
const free = (n = 1) => { const u = new Set((cur().strands?.own || []).map((o) => o.s)), l = []; for (let i = 0; i < MAX_OWN && l.length < n; i++) if (!u.has(i)) l.push(i); return l; };
/** add locks from guides in the resting space: [{ N, w (metres) }] */
function plant(list) { const c = cur(), slots = free(list.length); if (slots.length < list.length) host.toast(T('hs_full', { n: MAX_OWN }), 'warn'); const s = (c.strands ||= {}); s.own ||= []; list.slice(0, slots.length).forEach(({ N, w }, i) => s.own.push({ p: Array.from(N, (v) => Math.round(v * UNIT)), w: Math.round(w * UNIT), u: 0, s: slots[i], ...(s.clay?.g?.length && { n: s.clay.g.length }) })); S.dirty = true; H.pick = null; host.changed(); return slots.length; }
const flipped = (N) => { const O = N.slice(); for (let i = 0; i < O.length; i += 3) O[i] = -O[i]; return O; };
/** points drawn by hand become count locks side by side */
function bundle(pts, n, w) {
  const s = set, W = s.wall, D = [0]; for (let i = 1; i < pts.length; i++) D.push(D[i - 1] + len(...pts[i].map((v, r) => v - pts[i - 1][r]))); const L = D.at(-1); if (L < 0.02) return []; const N0 = new Float32Array(K * 3); for (let k = 0, j = 0; k < K; k++) { const d = L * k / (K - 1); while (j < D.length - 2 && D[j + 1] < d) j++; const f = (d - D[j]) / Math.max(1e-6, D[j + 1] - D[j]); for (let r = 0; r < 3; r++) N0[k * 3 + r] = lerp(pts[j][r], pts[j + 1][r], clamp(f, 0, 1)); } soften(N0, 0.5); soften(N0, 0.4);
  const o = [N0[0] - W.c[0], N0[1] - W.c[1], N0[2] - W.c[2]], t = [N0[3] - N0[0], N0[4] - N0[1], N0[5] - N0[2]]; let side = [t[1] * o[2] - t[2] * o[1], t[2] * o[0] - t[0] * o[2], t[0] * o[1] - t[1] * o[0]]; const sl = len(...side) || 1; side = side.map((v) => v / sl); const list = [];
  for (let i = 0; i < n; i++) { const a = i - (n - 1) / 2, N = N0.slice(), j = (Math.sin(i * 12.9 + 1) * 43758.5) % 1; for (let k = 0; k < K; k++) for (let r = 0; r < 3; r++) N[k * 3 + r] += side[r] * a * w * 1.45 * (1 + k * 0.05); root(N, W); resize(N, 1 + j * 0.12 * (n > 1)); push(N, W); list.push({ N, w: w * (1 + j * 0.15 * (n > 1)) }); } return list;
}
/** the first point lies on the scalp */
function root(N, W) { const x = N[0] - W.c[0], y = N[1] - W.c[1], z = N[2] - W.c[2], r = len(x, y, z) || 1, R = Math.max(0.03, skull(W, x, y, z) - 0.003); if (N[1] > W.low) { N[0] = W.c[0] + x / r * R; N[1] = W.c[1] + y / r * R; N[2] = W.c[2] + z / r * R; } }
/** a line drawn by hand becomes a guide. join: it takes its place among its neighbours and the space between is filled; else it is a tuft of its own */
function sow(pts, both) {
  const D = [0]; for (let i = 1; i < pts.length; i++) D.push(D[i - 1] + len(...pts[i].map((v, r) => v - pts[i - 1][r]))); const L = D.at(-1), W = set.wall; if (L < 0.02) return false; const N = new Float32Array(GK * 3); for (let k = 0, j = 0; k < GK; k++) { const d = L * k / (GK - 1); while (j < D.length - 2 && D[j + 1] < d) j++; const f = clamp((d - D[j]) / Math.max(1e-6, D[j + 1] - D[j]), 0, 1); for (let r = 0; r < 3; r++) N[k * 3 + r] = lerp(pts[j][r], pts[j + 1][r], f); } soften(N, 0.5); soften(N, 0.4); root(N, W); N.side = 0; push(N, W, 1, 0.012);
  const s = (cur().strands ||= {}), g = (s.grow ||= { groups: [], ...Object.fromEntries(Object.entries(KNOBS).map(([k, v]) => [k, v[2]])), seed: 1 }); s.bald = true; let done = false; const far = (a, b) => { let d = 0; for (let i = 0; i < GK * 3; i += 3) d += len(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]); return d; };
  for (const M of both && Math.abs(N[0]) + Math.abs(N[GK * 3 - 3]) > 0.02 ? [N, flipped(N)] : [N]) { const l = Array.from(M, (v) => Math.round(v * UNIT)); let best = null; if (H.join) for (const q of g.groups) if (!/^(cap|tail|tuft)/.test(q.k)) for (let i = 0; i <= q.g.length; i++) { const a = q.g[i - 1], b = q.g[i], c = a && b ? far(l, a) + far(l, b) - far(a, b) : far(l, a || b); if (!best || c < best.c) best = { q, i, c }; }
    if (best && best.q.g.length < MAX_G) { best.q.g.splice(best.i, 0, l); done = true; } else if (!best && g.groups.length < MAX_Q) { g.groups.push({ k: H.join ? 'hair' : 'tuft', g: [l] }); done = true; } else host.toast(T('hs_gfull'), 'warn'); }
  S.dirty = true; H.pick = null; host.changed(); return done;
}
/** put on a ready haircut. The colour stays */
export function wear(k) { const c = cur(), l = LOOKS[family(c.style)][k]; begin(); Object.assign(c.wear, { front: l[0], back: l[1], twin: !!l[2] }); c.strands = { plain: true, ...(l[3] && { clay: { ...l[3] } }) }; S.dirty = true; H.pick = null; host.changed(); }
const worn = (c) => { const L = LOOKS[family(c.style)], real = family(c.style) === 'real'; if (c.strands?.bald) return null; const w = c.strands?.clay || {}, same = (a = {}) => ['vol', 'wave', 'flick'].every((k) => (a[k] || 0) === (w[k] || 0)) && (a.len || 100) === (w.len || 100); return Object.keys(L).find((k) => L[k][0] === c.wear.front && (real || (L[k][1] === c.wear.back && !!L[k][2] === !!c.wear.twin)) && same(L[k][3])) || null; };

// ---------- clay ----------
const clay = () => { const s = (cur().strands ||= {}); return (s.clay ||= {}); };
function molded() { mould(set.B, cur().strands); set.m.rehair(cur().strands?.own ? 'shape' : false); set.B.rev++; clearTimeout(settle); settle = setTimeout(() => host.view.draw(), 200); host.view.draw(); }
/** after a drag: the recipe is final */
function molten() { set.B.combed = JSON.stringify(cur().strands || 0); set.key = ''; S.dirty = true; host.changed(); }
/** puff the hair up (or press it down) under the mouse, a little with every beat */
function puff(x, y, alt) { const v = V(), h = v.probe(x, y); if (!h || !/^hair/.test(h.name)) return; const g = (clay().g ||= []), w = set.wall, d = h.base.map((q, i) => q - w.c[i]), z = v.project(h.base.map((q, i) => q * set.head.k + set.head.o[i]))[2], R = clamp(H.size / 2 * v.metre(z) / set.head.k, 0.012, 0.25); d[1] = Math.max(d[1], 0); const l = len(...d) || 1, a = 0.0045 * H.force / 100 * (alt ? -1 : 1) * UNIT; let p = g.slice(run.first).find((q) => len(q[0] / UNIT - h.base[0], q[1] / UNIT - h.base[1], q[2] / UNIT - h.base[2]) < R * 0.45 && len(q[3], q[4], q[5]) / UNIT < R * 0.33); if (!p) { if (g.length >= MAX_PULLS) return; p = [...h.base.map((q) => Math.round(q * UNIT)), 0, 0, 0, Math.round(R * UNIT), +H.mirror]; g.push(p); } for (let i = 0; i < 3; i++) p[i + 3] = Math.round(p[i + 3] + d[i] / l * a); run.moved = true; run.dirty = true; }

// ---------- the mouse ----------
/** the guide (or drawn lock) and the point of it that is nearest to the mouse on the screen, or to a place on the hair */
function grab(hit, x, y) { const v = V(), hub = v.project(set.c0.map((c, r) => c * set.head.k + set.head.o[r]))[2]; let b = null, m = 12; for (const q of set.list) if (q.gr || q.o) for (let i = q.o ? 1 : 0; i < q.g.N.length / 3; i++) { const p = v.project(out(q, i)), d = Math.hypot(p[0] - x, p[1] - y) - (q.id === H.pick ? 4 : 0); if (d < m && p[2] < hub + 0.03) { m = d; b = { q, i }; } } if (b || hit?.name !== 'hair-grown') return b; m = 1e9; for (const q of set.list) if (q.gr) for (let i = 1; i < GK; i++) { const N = q.g.N, d = len(N[i * 3] - hit.base[0], N[i * 3 + 1] - hit.base[1], N[i * 3 + 2] - hit.base[2]); if (d < m) { m = d; b = { q, i }; } } return b; }
/** which guides follow a point that is dragged, and how much: near ones more; also on the other side of the head */
function crowd({ q, i }) { const A = [0, 1, 2].map((r) => q.g.N[i * 3 + r]), all = []; for (const o of set.list) { if (!!o.gr !== !!q.gr || (q.o && o !== q && o !== (H.mirror && twin(q)))) continue; const w = []; for (const sg of H.mirror ? [1, -1] : [1]) { let m = 1e9, at = i; const n = o.g.N.length / 3; if (o === q && sg === 1) m = 0; else if (q.o) m = sg < 0 && o !== q ? 0 : 1e9; else for (let k = i ? 1 : 0; k < (i ? n : 1); k++) { const d = len(o.g.N[k * 3] - A[0] * sg, o.g.N[k * 3 + 1] - A[1], o.g.N[k * 3 + 2] - A[2]); if (d < m) { m = d; at = k; } } const R = Math.max(0.004, H.reach / 100), f = m >= R ? 0 : (1 - (m / R) ** 2) ** 2; if (f > 0.01) w.push({ sg, at, f }); } if (w.length) all.push({ q: o, w, N0: o.g.N.slice() }); } return all; }
/** the lock whose mesh is nearest to a place on the resting body */
function lockAt(hit) { let best = null, m = 1e9; const near = (P, f) => { for (let i = 0; i < P.length; i += 3) { const d = (P[i] - hit.base[0]) ** 2 + (P[i + 1] - hit.base[1]) ** 2 + (P[i + 2] - hit.base[2]) ** 2; if (d < m) { const q = f(i / 3); if (q) { m = d; best = q; } } } }; const p = set.B.parts[hit.name]; if (!p || p.slot !== 'hair') return null; if (hit.name === 'hair-own') { near(p.P, (i) => set.list.find((q) => q.o?.s === p.own.isle[i])); return best; }
  let at = -1; near(p.P, (i) => { at = i; return true; }); let w = -1; for (const q of set.list) if (q.p === p) { const k = q.l.v.indexOf(at); if (k >= 0 && (q.l.w ? q.l.w[k] : 1) > w) { w = q.l.w ? q.l.w[k] : 1; best = q; } } return best; }
const picked = () => H.pick && set?.list.find((q) => q.id === H.pick), rest = (p, map) => p.map((v, i) => (v - map.o[i]) / map.k);
const tool = {
  hair: true, busy: false, away: () => space,
  near(x, y) { if (!load()) return false; if (H.tool === 'cut') return true; if (!grown() && /pick|lift|one/.test(H.tool)) return /^hair/.test(V().probe(x, y)?.name || ''); const v = V(), R = /guide|draw|pick/.test(H.tool) ? 14 : H.size / 2; for (const q of set.list) for (const s of H.mirror ? [1, -1] : [1]) for (let i = 1; i < q.g.N.length / 3; i++) { const p = v.project(out(q, i, s)); if (Math.hypot(p[0] - x, p[1] - y) < R) return !/guide|draw/.test(H.tool); } return false; },
  down(hit, e, x, y) {
    if (!load() || (!set.list.length && !/guide|draw/.test(H.tool))) return false; const t = H.tool; host.view.express(null);
    if ((t === 'pick' || t === 'lift') && !grown()) { const q = hit && /^hair/.test(hit.name); if (!q) return false; begin(); const g = (clay().g ||= []); if (g.length >= MAX_PULLS) host.toast(T('hs_pulls'), 'warn'); run = { clay: t, first: g.length, c: hit.base.slice(), from: [x, y], last: [x, y], alt: e.shiftKey || e.altKey, done: new Set(), depth: V().project(hit.base.map((v, i) => v * set.head.k + set.head.o[i]))[2] }; tool.busy = true; if (t === 'lift') { const beat = () => { if (run?.clay !== 'lift') return; puff(...run.last, run.alt); tick = setTimeout(beat, 40); }; beat(); } return true; }
    if (t === 'one') { const n = hit && lockAt(hit); H.pick = n ? n.id : null; host.draw(); return !!n; }
    if (t === 'pick') { const b = grab(hit, x, y); if (b) { H.pick = b.q.id; const p = V().project(out(b.q, b.i)); begin(); run = { node: b, all: crowd(b), done: new Set(), from: [x, y], depth: p[2] }; tool.busy = true; host.view.draw(); return true; } const n = hit && lockAt(hit); H.pick = n ? n.id : null; host.draw(); return !!n; }
    if (t === 'cut') { line = [[x, y], [x, y]]; run = { cut: true, done: new Set() }; return true; }
    if (t === 'draw' || t === 'guide') { if (!hit) return false; const map = set.head; run = { guide: t === 'guide', pts: [hit.base.slice()], scr: [[x, y]], depth: V().project(hit.base.map((v, i) => v * map.k + map.o[i]))[2], done: new Set() }; root(run.pts[0], set.wall); return true; }
    if (!hit || !/^hair/.test(hit.name)) { if (!this.near(x, y)) return false; } begin(); for (const q of set.list) q.L = null; run = { done: new Set(), last: [x, y], alt: e.shiftKey || e.altKey }; tool.busy = true; if (HOLD.test(t)) { const beat = () => { if (!run) return; dab(...run.last, 0, 0, run.alt); show(); tick = setTimeout(beat, 33); }; beat(); } return true;
  },
  move(x, y, e) {
    mouse = [x, y]; if (!run) return; if (run.cut) { line[1] = [x, y]; host.view.draw(); return; }
    if (run.pts) { const s = run.scr.at(-1); if (Math.hypot(x - s[0], y - s[1]) < 5) return; run.scr.push([x, y]); const v = V(), h = v.probe(x, y), map = set.head; let p; if (h && Math.abs(v.project(h.base.map((q, i) => q * map.k + map.o[i]))[2] - run.depth) < 0.09) { const c = set.wall.c, o = h.base.map((q, i) => q - c[i]), l = len(...o) || 1; p = h.base.map((q, i) => q + o[i] / l * 0.007); run.depth = v.project(p.map((q, i) => q * map.k + map.o[i]))[2]; } else p = rest(v.at(x, y, run.depth), map); run.pts.push(p); host.view.draw(); return; }
    if (run.clay) { run.last = [x, y]; run.alt = e?.shiftKey || e?.altKey; if (run.clay === 'lift') return; const v = V(), a = v.axes(), k = v.metre(run.depth) / set.head.k, dx = x - run.from[0], dy = y - run.from[1]; if (!run.moved && Math.hypot(dx, dy) < 3) return; run.moved = true; const d = [0, 1, 2].map((r) => (a.right[r] * dx - a.up[r] * dy) * k), g = clay().g; g.length = run.first; g.push(...pull(run.c, d, Math.max(0.01, H.reach / 100), H.mirror).slice(0, MAX_PULLS - run.first)); run.dirty = true; return; }
    if (run.node) {
      const v = V(), a = v.axes(), k = v.metre(run.depth) / run.node.q.map.k, dx = x - run.from[0], dy = y - run.from[1]; if (!run.done.size && Math.hypot(dx, dy) < 3) return; const d = [0, 1, 2].map((r) => (a.right[r] * dx - a.up[r] * dy) * k);
      for (const { q, w, N0 } of run.all) { const N = q.g.N, n = N.length / 3, sum = Math.max(1, w.reduce((s, e) => s + e.f, 0)); N.set(N0); for (const { sg, at, f } of w) for (let i = 0; i < n; i++) { const u = f / sum * (at === 0 ? Math.max(0, 1 - i / 5) : i <= at ? (i / at) ** 1.4 : 1); N[i * 3] += d[0] * sg * u; N[i * 3 + 1] += d[1] * u; N[i * 3 + 2] += d[2] * u; } if (w.some((e) => e.at === 0)) root(N, set.wall); push(N, set.wall); run.done.add(q); } run.dirty = true; return;
    }
    const dx = x - run.last[0], dy = y - run.last[1]; run.alt = e?.shiftKey || e?.altKey; if (H.tool === 'comb') { const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.max(4, H.size * 0.12))); for (let i = 1; i <= n; i++) dab(run.last[0] + dx * i / n, run.last[1] + dy * i / n, dx / n, dy / n, false); run.dirty = true; } run.last = [x, y];
  },
  shown() { if (run?.dirty) { run.dirty = false; if (run.clay) molded(); else show(); } },
  up() {
    clearTimeout(tick); const r = run; run = null; tool.busy = false; if (!r) return; if (r.clay) { if (r.moved) { if (r.dirty) molded(); molten(); } else S.undo.pop(); host.draw(); return; } if (r.cut) { const [a, b] = line; line = null; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 8) { begin(); const d = snip(a, b); if (d.size) { show(d); keep(d); } else { S.undo.pop(); host.toast(T('hs_nocut')); } } host.view.draw(); return; }
    if (r.guide) { begin(); if (!sow(r.pts, H.mirror)) S.undo.pop(); host.view.draw(); return; } if (r.pts) { const l = bundle(r.pts, H.count, H.width / 1000); if (l.length) { begin(); plant(H.mirror && Math.abs(l.reduce((s, q) => s + q.N[0], 0) / l.length) > 0.012 ? [...l, ...l.map((q) => ({ N: flipped(q.N), w: q.w }))] : l); } else host.view.draw(); return; }
    if (r.done.size) { show(r.done); keep(r.done); } else S.undo.pop(); host.draw();
  },
  hover(x, y) { mouse = x < 0 ? null : [x, y]; const o = host?.view.over; if (o) tool.overlay(o); },
  /** the brush, the cut, the lock in hand */
  overlay(o) {
    for (const q of o.querySelectorAll('.cc-hs')) q.remove(); const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.classList.add('cc-hs', 'cc-cur'); let h = ''; const path = (pts) => 'M' + pts.map((p) => p.slice(0, 2).map((v) => v.toFixed(1)).join()).join('L');
    if (mouse && !/cut|draw|pick|guide|one/.test(H.tool) && !space) for (const c of ['d', '']) h += `<circle class="${c}" cx="${mouse[0]}" cy="${mouse[1]}" r="${H.size / 2}"/>`; if (line) h += `<path class="cut" d="${path(line)}"/>`; if (run?.scr) h += `<path class="new" style="stroke-width:${Math.max(4, run.guide ? 5 : H.width / 1000 * H.count * 2.4 * set.head.k / V().metre(run.depth)).toFixed(0)}" d="${path(run.scr)}"/>`;
    const q = /pick|one/.test(H.tool) && load() && picked(), v = V(), p3 = [0, 0, 0], curve = (q, n) => [...Array(n + 1).keys()].map((i) => { along(seen(q), i / n, p3); return v.project(p3.map((x, r) => x * q.map.k + q.map.o[r])); });
    if (/pick|guide/.test(H.tool) && grown() && load()) { const hub = v.project(set.c0.map((c, r) => c * set.head.k + set.head.o[r]))[2] + 0.01; for (const o of set.list) if (o.gr && o !== q) { const P = curve(o, 14); let run = []; for (const p of [...P, null]) { if (p && p[2] < hub) run.push(p); else { if (run.length > 1) h += `<path class="g d" d="${path(run)}"/><path class="g" d="${path(run)}"/>`; run = []; } } const e = P.at(-1); if (e[2] < hub) h += `<circle class="t" cx="${e[0]}" cy="${e[1]}" r="3"/>`; } }
    if (q) { const pts = curve(q, 24); h += `<path class="d" d="${path(pts)}"/><path d="${path(pts)}"/>`; for (let i = q.gr ? 0 : 1; i < q.g.N.length / 3; i++) { const p = v.project(out(q, i)); h += `<circle class="n" cx="${p[0]}" cy="${p[1]}" r="6"/>`; } } g.innerHTML = h; o.append(g);
  },
};
/** the lock on the other side that mirrors this one, if there is one */
function twin(q) { let b = null, m = 0.02; for (const o of set.list) { if (o === q || !!o.gr !== !!q.gr) continue; const d = len(o.g.N[0] + q.g.N[0], o.g.N[1] - q.g.N[1], o.g.N[2] - q.g.N[2]) + 0.5 * len(o.g.N[18] + q.g.N[18], o.g.N[19] - q.g.N[19], o.g.N[20] - q.g.N[20]); if (d < m) { m = d; b = o; } } return b; }

// ---------- panels ----------
const live = (k) => ({ start() {}, live(v) { H[k] = v; host.view.draw(); }, done() {} }), put = (k) => (v) => { H[k] = v; host.draw(); }, sect = (t) => el(`<div class="cc-sec"><div class="sect sm">${esc(t)}</div></div>`);
/** a slider over many locks: fn(lock, its guide at the start, value) */
function many(label, val, o, list, fn) { let from = null; return slider(label, val, o, { start() { load(); begin(); from = new Map(list().map((q) => [q, { N: q.g.N.slice(), w: q.o ? q.o.w : q.g.w, u: q.g.u }])); tool.busy = true; }, live(v) { for (const [q, f] of from) fn(q, f, v); show(new Set(from.keys())); }, done() { tool.busy = false; if (from?.size) keep(new Set(from.keys())); from = null; } }); }
const all = () => set.list, one = () => { const q = picked(); return q ? [q, ...(H.mirror && twin(q) ? [twin(q)] : [])] : []; };
const FN = { len: (q, f, v) => { q.g.N.set(f.N); resize(q.g.N, v / 100); push(q.g.N, set.wall); }, wid: (q, f, v) => { if (q.o) q.o.w = clamp(f.w * v / 100, 10, 1200); else q.g.w = clamp(f.w * v / 100, 0.1, 4); }, cur: (q, f, v) => { q.g.u = v / 100; } };
/** a slider of the grown hair: it grows again with every step */
function knob(k) { const [min, max] = KNOBS[k]; return slider(T('hk_' + k), Math.round(grown()[k]), { min, max, step: 1, unit: /n|^w$/.test(k) ? '%' : '', tip: T(`hk_${k}_tip`) }, { start() { load(); begin(); tool.busy = true; }, live(v) { grown()[k] = v; regrow(); }, done() { tool.busy = false; S.dirty = true; set.B.combed = JSON.stringify(cur().strands); set.key = [set.B.rev, set.B.combed].join(); host.changed(); } }); }
/** a slider that shapes all of the ready-made hair */
function shape(k) { const [min, max, d] = k === 'len' ? [20, 160, 100] : WHOLE[k]; return slider(T(k === 'len' ? 'hs_len' : 'hk_' + k), cur().strands?.clay?.[k] ?? d, { min, max, step: 1, unit: '%', tip: T(k === 'len' ? 'hs_whole_tip' : `hk_${k}_tip`) }, { start() { load(); begin(); tool.busy = true; }, live(v) { const c = clay(); if (v === d) delete c[k]; else c[k] = v; if (k === 'len') { comb(set.B, cur()); set.m.rehair(true); host.view.draw(); } else molded(); }, done() { tool.busy = false; molten(); } }); }
function regrow() { set.B.parts['hair-grown'] = grownPart(set.B, cur()); set.m.rehair('shape'); clearTimeout(settle); settle = setTimeout(() => host.view.draw(), 200); set.B.rev++; host.view.draw(); }
export function left() {
  if (!host || !load()) return [el(`<p class="hint">${esc(T('loading'))}</p>`)]; const L = [], g = el('<div class="cc-tools cc-ht"></div>'), can = tools(), G = grown(); if (!can.some(([k]) => k === H.tool)) H.tool = can[0][0]; const name = (k) => (k === 'pick' ? 'ht_move' : 'ht_' + k); for (const [k, key] of can) g.append(btn('h_' + k, T(name(k)), () => put('tool')(k), { on: H.tool === k, tip: `${T(name(k) + '_tip')} (${key.toUpperCase()})` })); L.push(g, el(`<p class="hint">${esc(T(name(H.tool) + '_tip'))}</p>`)); 
  if (H.tool === 'draw') L.push(slider(T('hs_count'), H.count, { min: 1, max: 9, step: 1, tip: T('hs_count_tip') }, live('count')), slider(T('hs_width'), H.width, { min: 3, max: 40, step: 1, unit: 'mm' }, live('width'))); else if (H.tool === 'guide') L.push(seg([['join', T('hs_join'), T('hs_join_tip')], ['tuft', T('hs_tuft'), T('hs_tuft_tip')]], H.join ? 'join' : 'tuft', (v) => put('join')(v === 'join'))); else if (!/cut|pick|one/.test(H.tool)) L.push(slider(T('p_size'), H.size, { min: 16, max: 320, step: 2, unit: 'px' }, live('size')), slider(T('hs_force'), H.force, { min: 5, max: 100, step: 1, unit: '%' }, live('force')));
  if (/pick|one/.test(H.tool)) { if (H.tool === 'pick') L.push(slider(T('hs_reach'), H.reach, { min: G ? 0 : 1, max: 25, step: 1, unit: 'cm', tip: T('hs_reach_tip') }, live('reach'))); const q = picked(); if (q) { const b = el('<div class="cc-btns"></div>'); if (!q.gr) b.append(btn('copy', T('hs_dup'), () => { begin(); const N = q.g.N.slice(); for (let i = 0; i < K; i++) { const a = 0.14, x = N[i * 3], z = N[i * 3 + 2] - set.wall.c[2]; N[i * 3] = x * Math.cos(a) + z * Math.sin(a); N[i * 3 + 2] = set.wall.c[2] - x * Math.sin(a) + z * Math.cos(a); } plant([{ N, w: q.o ? q.o.w / UNIT : clamp((q.l.wide || 0.03) / 2 * q.g.w, 0.004, 0.05) }]); })); b.append(btn('trash', T('hs_del'), del)); L.push(sect(T(q.gr ? 'hs_guide' : 'hs_lock')), many(T('hs_len'), 100, { min: 10, max: q.o || q.gr ? 200 : 100, step: 1, unit: '%' }, one, FN.len), ...(q.o ? [many(T('hs_width'), 100, { min: 20, max: 300, step: 1, unit: '%' }, one, FN.wid), many(T('ht_curl'), Math.round(q.g.u * 100), { min: 0, max: 200, step: 1, unit: '%' }, one, FN.cur)] : []), b); } }
  L.push(check(T('p_mirror'), H.mirror, put('mirror'), T('p_mirror_tip'))); return L;
}
function del() { const l = one(); if (!l.length) return; begin(); const c = cur(), s = (c.strands ||= {}); for (const q of l) { if (q.gr) s.grow.groups[q.gr.gi].g[q.gr.i] = null; else if (q.o) s.own = s.own.filter((o) => o !== q.o); else if (q.l.w) { host.toast(T('hs_shell')); S.undo.pop(); return; } else (s[keyFor(q.p)] ||= {})[q.l.i] = 0; } if (s.grow) { s.grow.groups = s.grow.groups.map((q) => ({ ...q, g: q.g.filter(Boolean) })).filter((q) => q.g.length); if (!s.grow.groups.length) delete s.grow; } if (s.own && !s.own.length) delete s.own; H.pick = null; S.dirty = true; host.changed(); }
export function right() {
  if (!host || !load()) return []; const c = cur(), G = grown(), L = [], g = el('<div class="cc-chips"></div>'), chg = (f) => () => { begin(); f((c.strands ||= {})); if (!Object.keys(c.strands).length) delete c.strands; S.dirty = true; H.pick = null; host.changed(); };
  const now = worn(c), fam = family(c.style); g.className = 'cc-grid'; for (const k of Object.keys(LOOKS[fam])) { const n = T('hc_' + k), b = el(`<button class="cc-item ${k === now ? 'on' : ''}" title="${esc(n)}"><img alt=""><span>${esc(n)}</span></button>`); b.onclick = () => wear(k); host.look(`${fam}-${k}`).then((u) => { b.firstChild.src = u; }, () => {}); g.append(b); } L.push(sect(T('hs_cuts')), g);
  if (G) { const d = el('<div class="cc-btns"></div>'); d.append(btn('dice', T('hk_seed'), chg((s) => { s.grow.seed = (s.grow.seed % 9999) + 1; }), { tip: T('hk_seed_tip') })); L.push(sect(T('hs_whole')), many(T('hs_len'), 100, { min: 20, max: 200, step: 1, unit: '%', tip: T('hs_whole_tip') }, all, FN.len), ...Object.keys(KNOBS).map(knob), d); } else if (!c.strands?.bald) { L.push(sect(T('hs_whole')), ...['len', ...Object.keys(WHOLE)].map(shape)); if (Object.values(set.B.parts).some((p) => p.role === 'hairAcc')) L.push(check(T('hs_acc'), !c.strands?.plain, (v) => chg((s) => { if (v) delete s.plain; else s.plain = true; })(), T('hs_acc_tip'))); }
  const b = el('<div class="cc-btns"></div>'); if (!G) b.append(btn(null, T(c.strands?.bald ? 'hs_unbald' : 'hs_bald'), c.strands?.bald ? chg((s) => { delete s.bald; }) : () => { H.tool = 'draw'; wear('buzz'); }, { tip: T('hs_bald_tip'), on: !!c.strands?.bald }));
  b.append(btn(null, T('reset'), () => { begin(); delete c.strands; S.dirty = true; H.pick = null; host.changed(); }, { off: !c.strands, tip: T('hs_reset_tip') }));
  const cap = c.strands?.bald && !G && set.B.real && check(T('hs_cap'), !!c.strands.cap, (v) => { begin(); c.strands.cap = v; S.dirty = true; host.changed(); }, T('hs_cap_tip'));
  const f = el('<div class="cc-btns"></div>'); f.append(btn('save', T('hs_save'), () => { const a = el('<a></a>'), u = URL.createObjectURL(new Blob([JSON.stringify({ kind: 'character-creator-hair', style: c.style, front: c.wear.front, back: c.wear.back, twin: c.wear.twin, hair: c.colors.hair || null, strands: c.strands || {} })], { type: 'application/json' })); a.href = u; a.download = `${c.name} hair.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }, { tip: T('hs_save_tip') }), btn('image', T('hs_load'), () => { const i = el('<input type="file" accept=".json">'); i.onchange = async () => { try { const d = JSON.parse(await i.files[0].text()); if (d.kind !== 'character-creator-hair') throw 0; host.wear(d); } catch { host.toast(T('e_read', { name: i.files[0]?.name || '' }), 'warn'); } }; i.click(); }, { tip: T('hs_load_tip') })); L.push(sect(T('hs_start')), b, ...(cap ? [cap] : []), sect(T('p_files')), f, el(`<p class="hint">${esc(T(G ? 'hs_ng' : 'hs_n', { n: set.list.filter((q) => !G || q.gr).length, m: MAX_OWN - (c.strands?.own?.length || 0) }))}</p>`)); return L;
}
/** a key in this tab; true when it was used */
export function key(e, up) { if (e.key === ' ') { space = !up; e.preventDefault(); return true; } if (up) return false; const k = e.key.toLowerCase(), t = tools().find(([, q]) => q === k); if (t) { put('tool')(t[0]); return true; } if (k === '[' || k === ']') { put('size')(clamp(Math.round(H.size * (k === ']' ? 1.18 : 0.85)), 16, 320)); return true; } if (k === 'm') { put('mirror')(!H.mirror); return true; } if ((k === 'delete' || k === 'backspace') && H.pick) { del(); return true; } return false; }
