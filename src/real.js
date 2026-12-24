// SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The realistic style: MakeHuman's CC0 body, clothes and hair (tools/real.py). Its sliders are MakeHuman's own shape targets, stored as
// what they add to every point; clothes, hair, brows and teeth hang on three points of the body each, so they follow every shape.
import { stored } from './model.js';
import { normals } from './strands.js';

const cache = new Map(), keep = (k, f) => { if (!cache.has(k)) cache.set(k, f().catch((e) => { cache.delete(k); throw e; })); return cache.get(k); };
const TYPE = { float32: Float32Array, uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, int16: Int16Array, uint32: Uint32Array };
/** a deflated container of tools/real.py: { ...meta, a: arrays } */
export const bag = (name) => keep(name, async () => { const buf = await new Response(new Blob([await stored(name + '.bin', true)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(), n = new DataView(buf).getUint32(0, true), { arrays, ...m } = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); m.a = Object.fromEntries(Object.entries(arrays).map(([k, [t, at, len]]) => [k, new TYPE[t](buf, 4 + n + at, len)])); return m; });

/** how far every point of the body moves: the sliders added up. Returns { D: x, y, z of each point; J: the same for the bones } */
export function shape(M, c) {
  const { a } = M, D = new Float32Array(a.P.length), J = M.bones.map(() => [0, 0, 0]);
  for (const what of ['body', 'face']) for (const [k, v0] of Object.entries(c[what] || {})) { const name = `${what[0]}:${k}${v0 > 0 ? '+' : '-'}`, s = M.sliders[name], v = Math.abs(v0); if (!s || !v) continue; const ix = a[name + '.i'], d = a[name + '.v'], q = s[0] * v; for (let i = 0; i < ix.length; i++) { const p = ix[i] * 3; D[p] += d[i * 3] * q; D[p + 1] += d[i * 3 + 1] * q; D[p + 2] += d[i * 3 + 2] * q; } s[1]?.forEach((t, b) => { for (let r = 0; r < 3; r++) J[b][r] += t[r] * v; }); }
  return { D, J };
}
/** an expression as movements of all points */
export const moods = (M) => (M.moodD ||= Object.entries(M.moods).map(([name, [s]]) => { const D = new Float32Array(M.a.P.length), ix = M.a[name + '.i'], v = M.a[name + '.v']; for (let i = 0; i < ix.length; i++) for (let r = 0; r < 3; r++) D[ix[i] * 3 + r] = v[i * 3 + r] * s; return { name, D }; }));
/** the movement of a part's points, from the points it hangs on. on, w: three points and their shares; or src: one point */
export function follow(p, D, out = new Float32Array(p.P.length)) {
  if (p.src) { for (let i = 0; i < p.src.length; i++) for (let r = 0; r < 3; r++) out[i * 3 + r] = D[p.src[i] * 3 + r]; return out; }
  const { on, w } = p; for (let i = 0; i < on.length; i += 3) for (let r = 0; r < 3; r++) out[i + r] = w[i] * D[on[i] * 3 + r] + w[i + 1] * D[on[i + 1] * 3 + r] + w[i + 2] * D[on[i + 2] * 3 + r]; return out;
}

// ---------- getting dressed ----------
const image = (name) => keep('i:' + name, async () => createImageBitmap(new Blob([await stored(name + '.webp', true)], { type: 'image/webp' })));
const LOOK = { hair: { rough: 0.8, clip: 0.38 }, shoes: { rough: 0.5 }, top: { rough: 0.88 }, bottom: { rough: 0.85 }, head: { rough: 0.9 } };
/** a mesh of the wardrobe on one body: its points spread out over the corners of its picture */
async function piece(name, g, o) {
  const M = await bag(name), { weld, uv, I, on, w, J, W, hide } = M.a, Q = M.a['P' + g], n = weld.length, P = new Float32Array(n * 3), On = new Uint16Array(n * 3), Wt = new Float32Array(n * 3), J2 = new Uint16Array(n * 4), W2 = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const q = weld[i]; for (let r = 0; r < 3; r++) { P[i * 3 + r] = Q[q * 3 + r] / 14000; On[i * 3 + r] = on[q * 3 + r]; Wt[i * 3 + r] = w[q * 3 + r]; } for (let r = 0; r < 4; r++) { J2[i * 4 + r] = J[q * 4 + r]; W2[i * 4 + r] = W[q * 4 + r] / 255; } }
  return { P, N: normals(P, I, weld, new Float32Array(n * 3)), uv, I, weld, on: On, w: Wt, J: J2, W: W2, hide, targets: [], mat: { alphaMode: 'OPAQUE', doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1] } }, ...o };
}
/** the body with everything the character wears, as model.js builds it. list: what wardrobe.js pieces() found */
export async function dressReal(file, c, { files, layers }) {
  const g = file.at(-1), wear = c.wear, M = await bag('b-' + g), { a } = M, n = a.src.length, tone = 'i-skin-' + g + '-' + wear.skin, at = (name) => image('i-' + name);
  const bones = M.bones.map(([name, parent, p]) => ({ name, parent, at: p })), head = bones.findIndex((b) => b.name === 'J_Bip_C_Head'), P = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) P[i * 3 + r] = a.P[a.src[i] * 3 + r];
  const small = (name, img, o) => Promise.all([piece(name, g, o), at(img)]).then(([p, im]) => ({ ...p, img: im, imgKey: img, node: 'Body', face: true })), see = (p) => ({ ...p, mat: { ...p.mat, alphaMode: 'BLEND' } });
  const [skin, eyes, teeth, tongue, brow, lash, hair, L, ...F] = await Promise.all([image(tone), small('eyes', 'eye-' + wear.iris, { role: 'iris', rough: 0.12, rings: [[0.7065, 0.302, 0.122], [0.294, 0.705, 0.122]] }), small('teeth', 'teeth', { role: 'teeth', rough: 0.3 }), small('tongue', 'tongue', { role: 'tongue', rough: 0.4 }), small('brow' + wear.brow, 'brow' + wear.brow, { role: 'brow', rough: 0.8 }).then(see), wear.lash === 'none' ? null : small('lash' + wear.lash, 'lash' + wear.lash, { role: 'lash', rough: 0.8 }).then(see),
    wear.front === 'none' ? null : Promise.all([piece('h-' + wear.front, g, { slot: 'hair', role: 'hair', style: wear.front, node: 'Hair', ...LOOK.hair, ...(wear.front === 'afro01' && { clip: 0.12, rough: 0.8 }) }), at(wear.front)]).then(([p, im]) => ({ ...p, img: im, imgKey: wear.front + '-hair', mat: { ...p.mat, alphaMode: 'MASK' }, ...(wear.front === 'afro01' && { vn: ball(p.P) }) })), Promise.all(layers.map((l) => image('s-' + l.name))),
    ...files.map(async (f) => { const G = await bag('g-' + f.geo), [p, im, nor] = await Promise.all([piece('g-' + f.geo, g, { slot: f.slot, role: f.slot, zones: f.zones, node: { top: 'Top', bottom: 'Bottom', shoes: 'Shoes', head: 'Headwear' }[f.slot], ...LOOK[f.slot] }), at(f.geo), G.nor ? image('n-' + f.geo) : null]); return { ...p, img: im, nor, imgKey: 'r-' + f.geo, mat: { ...p.mat, alphaMode: f.clear ? 'MASK' : 'OPAQUE' } }; })]);
  const off = new Uint8Array(a.I.length / 3); for (const p of F) for (const t of p.hide || []) off[t] = 1; const I = []; for (let t = 0; t < off.length; t++) if (!off[t]) I.push(a.I[t * 3], a.I[t * 3 + 1], a.I[t * 3 + 2]);
  const parts = { skin: { P, src: a.src, weld: a.src, uv: a.uv, I: Uint16Array.from(I), all: a.I, N: normals(P, a.I, a.src, new Float32Array(n * 3)), J: Uint16Array.from(a.J), W: Float32Array.from(a.W, (v) => v / 255), role: 'skin', rough: 0.52, imgKey: tone, img: skin, node: 'Body', face: true, tone: M.tone?.[wear.skin], layers: layers.map((l, i) => ({ ...l, img: L[i] })), mat: { alphaMode: 'OPAQUE', doubleSided: false, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1] } } }, iris: eyes, teeth, tongue, brow, ...(lash && { lash }), ...(hair && { 'hair-hair': hair }), ...Object.fromEntries(F.map((p) => [`${p.slot}-${p.slot}`, p])) };
  for (const p of Object.values(parts)) { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < p.P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], p.P[i]); hi[i % 3] = Math.max(hi[i % 3], p.P[i]); } p.mid = lo.map((v, i) => (v + hi[i]) / 2); if (p.face) p.targets = moods(M).map((m) => ({ name: m.name, D: follow(p, m.D) })); }
  const hat = parts['head-head']; if (hair && hat) hair.I = under(hair, hat);
  if (hair) round(hair.N, hair.P, [0, M.eye[1] + 0.02, M.nose[2] - 0.1]);
  return { file, real: M, credit: 'MakeHuman assets (CC0)', bones, head, parts, L: { crown: M.crown, chin: M.chin, eye: M.eye, nose: M.nose } };
}
/** the hair that a hat covers is left out: everything above the inner edge of its brim */
function under(hair, hat) {
  const A = 24, edge = new Float32Array(A).fill(9), o = hat.mid, ang = (x, z) => Math.floor((Math.atan2(x - o[0], z - o[2]) / Math.PI + 1) / 2 * A) % A, R = new Float32Array(A).fill(9), Q = hat.P; for (let i = 0; i < Q.length; i += 3) { const a = ang(Q[i], Q[i + 2]), r = Math.hypot(Q[i] - o[0], Q[i + 2] - o[2]); if (Q[i + 1] < o[1]) R[a] = Math.min(R[a], r); }
  for (let i = 0; i < Q.length; i += 3) { const a = ang(Q[i], Q[i + 2]); if (Math.hypot(Q[i] - o[0], Q[i + 2] - o[2]) < R[a] + 0.012) edge[a] = Math.min(edge[a], Q[i + 1]); } const P = hair.P, up = (i) => { const a = ang(P[i * 3], P[i * 3 + 2]); return P[i * 3 + 1] > Math.min(edge[a], edge[(a + 1) % A], edge[(a + A - 1) % A]) + 0.006; }, I = []; for (let t = 0; t < hair.I.length; t += 3) if (up(hair.I[t]) + up(hair.I[t + 1]) + up(hair.I[t + 2]) < 2) I.push(hair.I[t], hair.I[t + 1], hair.I[t + 2]); for (const i of new Set(I)) if (up(i)) P[i * 3 + 1] = edge[ang(P[i * 3], P[i * 3 + 2])]; return Uint16Array.from(I);
}
/** hair cards catch light like one soft volume */
function round(N, P, o) { for (let i = 0; i < P.length; i += 3) { const x = P[i] - o[0], y = Math.max(-0.06, P[i + 1] - o[1]), z = P[i + 2] - o[2], l = Math.hypot(x, y, z) || 1, s = N[i] * x + N[i + 1] * y + N[i + 2] * z < 0 ? -1 : 1, v = [N[i] * s * 0.45 + x / l, N[i + 1] * s * 0.45 + y / l, N[i + 2] * s * 0.45 + z / l], m = Math.hypot(...v) || 1; N[i] = v[0] / m; N[i + 1] = v[1] / m; N[i + 2] = v[2] / m; } }
/** in a simplified part: corners at the same place share one normal */
const low1 = (p) => (p.low1 ||= (() => { const m = new Map(); return Uint32Array.from(p.weld, (w, i) => { if (!m.has(w)) m.set(w, i); return m.get(w); }); })());
/** put the sliders and the height into the meshes. place(p): how an accessory was moved, or null */
export function reshapeReal(B, c, meshes, rig, info, place) {
  const M = B.real, { D, J } = shape(M, c), S = M.a.P, y = (i) => S[i * 3 + 1] + D[i * 3 + 1]; let low = Infinity, top = -Infinity, chin = 0; for (let i = 0; i < 13380; i++) { const v = y(i); if (v < low) low = v; if (v > top) top = v; } const P = {}; for (const [n, p] of Object.entries(B.parts)) { const p0 = p.of || p, Q0 = follow(p0, D); for (let i = 0; i < Q0.length; i++) Q0[i] += p0.P[i]; let Q = Q0; if (p.from) { Q = new Float32Array(p.from.length * 3); p.from.forEach((a, i) => { Q[i * 3] = Q0[a * 3]; Q[i * 3 + 1] = Q0[a * 3 + 1]; Q[i * 3 + 2] = Q0[a * 3 + 2]; }); } const mv = place(p); if (mv) { const v = [0, 0, 0]; for (let i = 0; i < Q.length; i += 3) { v[0] = Q[i]; v[1] = Q[i + 1]; v[2] = Q[i + 2]; mv(v); Q.set(v, i); } } if (p.slot === 'shoes') for (let i = 1; i < Q.length; i += 3) if (Q[i] < low) low = Q[i]; P[n] = Q; }
  const k = c.body.height / (top - low); info.crown = c.body.height; info.bones = M.bones.map((b, i) => { const p = b[2].map((v, r) => v + J[i][r]); return [p[0] * k, (p[1] - low) * k, p[2] * k]; }); { let m = Infinity, at = 0; for (let i = 0; i < 13380; i++) { const e = (S[i * 3] - M.chin[0]) ** 2 + (S[i * 3 + 1] - M.chin[1]) ** 2 + (S[i * 3 + 2] - M.chin[2]) ** 2; if (e < m) { m = e; at = i; } } chin = y(at); } info.chin = (chin - low) * k; rig.place(info.bones);
  for (const [n, p] of Object.entries(B.parts)) { const g = meshes[n].geometry, A = g.attributes, Q = P[n], O = A.position.array; for (let i = 0; i < Q.length; i += 3) { O[i] = Q[i] * k; O[i + 1] = (Q[i + 1] - low) * k; O[i + 2] = Q[i + 2] * k; } normals(O, p.from ? p.I : p.all || p.I, p.facet === 'flat' ? p.I : p.from ? low1(p) : p.weld, A.normal.array); if (p.puff) { const N = A.normal.array; for (let i = 0; i < O.length; i++) O[i] += N[i] * p.puff * k; } if (p.vn) { const N = A.normal.array, V = p.vn; for (let i = 0; i < N.length; i += 3) { const x = N[i] * 0.4 + V[i], y = N[i + 1] * 0.4 + V[i + 1], z = N[i + 2] * 0.4 + V[i + 2], l = Math.hypot(x, y, z) || 1; N[i] = x / l; N[i + 1] = y / l; N[i + 2] = z / l; } } else if (p.slot === 'hair') round(A.normal.array, O, [0, info.chin + (info.crown - info.chin) * 0.5, info.bones[B.head][2] + 0.02 * k]); A.grown.array.fill(k); for (const s of ['position', 'normal', 'grown']) A[s].needsUpdate = true;
    if (p.targets.length) { p.targets.forEach((t, i) => { const T = g.morphAttributes.position[i].array; for (let j = 0; j < T.length; j++) T[j] = t.D[j] * k; g.morphAttributes.position[i].needsUpdate = true; }); g.dispose(); } }
}
/** curls lit as one ball: a card lit on its own looks like a chip */
function ball(P) { const c = [0, 0, 0], n = P.length, V = new Float32Array(n); let lo = 9, hi = -9; for (let i = 0; i < n; i += 3) { c[2] += P[i + 2] * 3 / n; lo = Math.min(lo, P[i + 1]); hi = Math.max(hi, P[i + 1]); } c[1] = lo + (hi - lo) * 0.45; for (let i = 0; i < n; i += 3) { const x = P[i], y = P[i + 1] - c[1], z = P[i + 2] - c[2], l = Math.hypot(x, y, z) || 1; V[i] = 2 * x / l; V[i + 1] = 2 * y / l; V[i + 2] = 2 * z / l; } return V; }
