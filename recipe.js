// SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The characters of a project, as data. They are saved in the project under one key that Spatula itself ignores:
//   project.characterCreator = { v, current, characters: [recipe], images: { id: 'data:image/webp;base64,…' } }
//   recipe = { id, name, style, base: 'f' | 'm', body: { height, slider: -1…1 }, face: { slider: -1…1 }, colors: { skin, hair, hair2, tips, brow, eyes: '#rrggbb' }, wear: { slot: item, front, back, twin, iris }, dye: { slot: ['#rrggbb' | null] }, adj: { slot: { size, up, fwd | front, back, vol } }, opt: { setting of the style: number }, paint: { surface: [{ id, name, img, op, vis, blend, ink | cut }] } (paint.js), bits, touch (drawn on the sprite: port.js), ride (stance.js), sent (the scene object it became), refs: [ref], groups: [group] }
//   ref    = { id, name, img, ratio, view: 'front' | 'side' | 'back', x, y (centre), h (height), rot, op, vis, lock, flip, over, group }   metres, degrees
//   group  = { id, name, y, s, op, vis, lock }   moves, scales and fades its pictures together
// Editing has its own undo; the project gets one undo step per visit, because Spatula copies the whole project for each step.
import { STYLES, PICK, baseHeight, slidersOf, family } from './styles.js';
import { cleanWear, lib, setFor, okFor } from './wardrobe.js';
import { cleanStrands } from './strands.js';
import { cleanItems, forget } from './items.js';
import { cleanRide } from './stance.js';

export const KEY = 'characterCreator', VERSION = 1, MAX_IMAGES = 8e6;
export const VIEWS = ['front', 'side', 'back'];
export const S = { list: [], cur: null, images: {}, meshes: {}, undo: [], redo: [], dirty: false };
export const newId = () => crypto.randomUUID().slice(0, 8);
const num = (v, d, lo, hi) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d), str = (v, d) => (typeof v === 'string' && v.trim() ? v.slice(0, 80) : d), arr = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
export const LIMITS = { height: [0.5, 2.5], x: [-5, 5], y: [-5, 5], h: [0.05, 10], rot: [-180, 180], op: [0, 1], s: [0.1, 10] };

/** the widest range of every style setting: styles share the names */
const STYLES_OPT = {}; for (const s of Object.values(STYLES)) for (const [k, [a, b]] of Object.entries(s.opt || {})) STYLES_OPT[k] = [Math.min(a, STYLES_OPT[k]?.[0] ?? a), Math.max(b, STYLES_OPT[k]?.[1] ?? b)];
/** slider values: numbers from -1 to 1, without the zeros */
const dials = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => k !== 'height' && Number.isFinite(v) && v).map(([k, v]) => [k, Math.min(1, Math.max(-1, v))]));
/** a complete, safe recipe from whatever a file holds; fields this version does not know are kept */
export function clean(c = {}) {
  const style = STYLES[c.style] ? c.style : 'anime', base = c.base === 'm' ? 'm' : 'f', groups = arr(c.groups).map((g) => ({ ...g, id: str(g.id, newId()), name: str(g.name, 'Group'), y: num(g.y, 0, ...LIMITS.y), s: num(g.s, 1, ...LIMITS.s), op: num(g.op, 1, 0, 1), vis: g.vis !== false, lock: !!g.lock }));
  const refs = arr(c.refs).map((r) => ({ ...r, id: str(r.id, newId()), name: str(r.name, 'Picture'), img: str(r.img, ''), ratio: num(r.ratio, 1, 0.01, 100), view: VIEWS.includes(r.view) ? r.view : 'front', x: num(r.x, 0, ...LIMITS.x), y: num(r.y, 0.85, ...LIMITS.y), h: num(r.h, 1.7, ...LIMITS.h),
    rot: num(r.rot, 0, ...LIMITS.rot), op: num(r.op, 0.6, 0, 1), vis: r.vis !== false, lock: !!r.lock, flip: !!r.flip, over: !!r.over, group: groups.some((g) => g.id === r.group) ? r.group : null }));
  return { ...c, id: str(c.id, newId()), name: str(c.name, 'Character'), style, base, body: { ...dials(c.body), height: num(c.body?.height, baseHeight(style, base), ...LIMITS.height) }, face: dials(c.face), ...look(c, base, lib({ style })), paint: strokes(c.paint), bits: blocks(c.bits), touch: touches(c.touch), ride: cleanRide(c.ride), strands: cleanStrands(c.strands), items: cleanItems(c.items), kept: c.kept?.style && STYLES[c.kept.style] && family(c.kept.style) !== family(style) ? looks(clean({ ...c.kept, base, kept: null, refs: [], groups: [] })) : undefined, opt: Object.fromEntries(Object.entries(c.opt || {}).filter(([k, v]) => Number.isFinite(v) && (PICK[k] ? PICK[k].includes(v) : STYLES_OPT[k])).map(([k, v]) => [k, PICK[k] ? v : num(v, 0, ...STYLES_OPT[k])])), sent: str(c.sent, null), refs, groups };
}
/** the part of a recipe that belongs to one family of styles */
const looks = ({ style, body, face, colors, wear, dye, adj, paint, strands }) => ({ style, body, face, colors, wear, dye, adj, paint, strands });
/** another style. The realistic body has its own shape, clothes and paint: those of the other side wait in `kept` */
export function restyle(c, style) { if (family(style) === family(c.style)) { const typical = c.body.height === baseHeight(c.style, c.base); c.style = style; if (typical) c.body.height = baseHeight(style, c.base); return; } const was = looks(c), n = clean({ ...(c.kept || {}), style, base: c.base }); Object.assign(c, looks(n), { kept: was }); }
/** paint layers a file holds */
const strokes = (p) => Object.fromEntries(Object.entries(p && typeof p === 'object' ? p : {}).filter(([k, l]) => /^[\w@-]{1,60}$/.test(k) && Array.isArray(l)).map(([k, l]) => [k, arr(l).slice(0, 12).map((x) => ({ id: str(x.id, newId()), name: str(x.name, 'Layer'), img: str(x.img, null), op: num(x.op, 1, 0, 1), vis: x.vis !== false, blend: /^(normal|multiply|screen|overlay)$/.test(x.blend) ? x.blend : 'normal', ...(x.ink && { ink: true }), ...(x.cut && { cut: true }) }))]).filter(([, l]) => l.length));
/** pixels drawn beside the figure: blocks on a bone, [{ b: bone, q: turn, s: size, d: depth, r: 1 when it is part of something round, p: [x, y, z, '#rrggbb', …] }] */
export const MAX_BITS = 6000;
function blocks(l) { let left = MAX_BITS; const fin = (v, n) => Array.isArray(v) && v.length === n && v.every(Number.isFinite), out = arr(l).filter((g) => typeof g.b === 'string' && fin(g.q, 4) && g.s > 0 && g.s < 1 && g.d > 0 && g.d < 2 && Array.isArray(g.p)).map((g) => { const p = []; for (let i = 0; i + 3 < g.p.length && left > 0; i += 4) if (fin(g.p.slice(i, i + 3), 3) && hex(g.p[i + 3])) { p.push(...g.p.slice(i, i + 4)); left--; } return { b: g.b, q: g.q, s: g.s, d: g.d, ...(g.r && { r: 1 }), p }; }).filter((g) => g.p.length); return out.length ? out : undefined; }
/** pixels changed in one frame only: { 'pose,frame,angle': { f: size of the frame, o: rows below the floor in it, p: { pixel: '#rrggbb' | '' (clear) } } } */
function touches(o) { const out = Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, t]) => /^[a-z]+,\d+,\d+$/.test(k) && t?.f > 0 && t.p && typeof t.p === 'object').map(([k, t]) => [k, { f: t.f, ...(t.o > 0 && { o: t.o }), p: Object.fromEntries(Object.entries(t.p).filter(([i, v]) => /^\d+$/.test(i) && +i < t.f * t.f && (v === '' || hex(v)))) }]).filter(([, t]) => Object.keys(t.p).length)); return Object.keys(out).length ? out : undefined; }
const hex = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v : null);
/** clothes and colours; characters from before version 0.4 had two switches and one colour per part */
function look(c, base, L) {
  const old = !c.wear, colors = Object.fromEntries(Object.entries(c.colors || {}).filter(([, v]) => hex(v))), wear = cleanWear(old ? { ears: c.ears ? 'cat' : 'none', ...(c.tails === false && { twin: false }) } : typeof c.wear === 'object' ? c.wear : {}, base, L), dye = Object.fromEntries(Object.entries(c.dye || {}).filter(([, l]) => Array.isArray(l)).map(([k, l]) => [k, l.slice(0, 3).map(hex)])), adj = Object.fromEntries(Object.entries(c.adj || {}).map(([k, v]) => [k, dials(v)]).filter(([, v]) => Object.keys(v).length));
  if (old) for (const k of ['top', 'bottom', 'shoes']) { if (colors[k]) { dye[k] = [colors[k]]; if (k === 'top' && base === 'f') dye.bottom = [colors[k]]; } delete colors[k]; } return { colors, wear, dye, adj, ears: undefined, tails: undefined };
}
export const cur = () => S.list.find((c) => c.id === S.cur) || S.list[0];
const snap = () => JSON.stringify({ list: S.list, cur: S.cur }), put = (j) => { const o = JSON.parse(j); S.list = o.list; S.cur = o.cur; S.dirty = true; };

export function load(doc, name) {
  const d = doc?.[KEY]; if (d && d.v > VERSION) return false;   // made with a newer version: left alone
  S.images = Object.fromEntries(Object.entries(d?.images || {}).filter(([, v]) => /^data:image\/(webp|png|jpeg);base64,[\w+/=]+$/.test(v))); S.meshes = Object.fromEntries(Object.entries(d?.meshes || {}).filter(([k, m]) => /^\w{1,12}$/.test(k) && Array.isArray(m?.parts))); forget(); S.list = arr(d?.characters).map(clean); S.first = !S.list.length; if (S.first) S.list = [clean({ name })];
  S.cur = S.list.some((c) => c.id === d?.current) ? d.current : S.list[0].id; S.undo = []; S.redo = []; S.dirty = false; return true;
}
/** the pictures in use, so deleted ones leave the file */
const used = () => new Set(S.list.flatMap((c) => [...c.refs.map((r) => r.img), ...[...Object.values(c.paint), ...Object.values(c.kept?.paint || {})].flat().map((l) => l.img).filter(Boolean), ...(c.items || []).flatMap((i) => S.meshes[i.mesh]?.parts.map((p) => p.img).filter(Boolean) || [])]));
const usedMeshes = () => new Set(S.list.flatMap((c) => (c.items || []).map((i) => i.mesh)));
export const imageBytes = () => { let n = 0; for (const k of used()) n += S.images[k]?.length || 0; return n; };
export function store(doc) { S.encode?.(); const u = used(), q = usedMeshes(); doc[KEY] = { v: VERSION, current: S.cur, characters: JSON.parse(JSON.stringify(S.list)), images: Object.fromEntries(Object.entries(S.images).filter(([k]) => u.has(k))), ...(q.size && { meshes: Object.fromEntries(Object.entries(S.meshes).filter(([k]) => q.has(k))) }) }; S.dirty = false; }

/** one undoable change */
export function edit(fn) { begin(); const r = fn(cur()); S.dirty = true; return r; }
export function begin() { S.undo.push(snap()); if (S.undo.length > 100) S.undo.shift(); S.redo.length = 0; }
export function undo() { const j = S.undo.pop(); if (!j) return false; S.redo.push(snap()); put(j); return true; }
export function redo() { const j = S.redo.pop(); if (!j) return false; S.undo.push(snap()); put(j); return true; }

// ---------- reference pictures ----------
export const groupOf = (c, r) => c.groups.find((g) => g.id === r.group);
/** where a picture ends up once its group is applied */
export function world(c, r) { const g = groupOf(c, r); return g ? { x: r.x * g.s, y: g.y + r.y * g.s, h: r.h * g.s, op: r.op * g.op, vis: r.vis && g.vis, lock: r.lock || g.lock } : { x: r.x, y: r.y, h: r.h, op: r.op, vis: r.vis, lock: r.lock }; }
/** put a picture at a place in the world, whatever group it is in */
export function setWorld(c, r, w) { const g = groupOf(c, r) || { y: 0, s: 1 }; if (w.x != null) r.x = w.x / g.s; if (w.y != null) r.y = (w.y - g.y) / g.s; if (w.h != null) r.h = Math.min(LIMITS.h[1], Math.max(LIMITS.h[0], w.h / g.s)); }
/** change group without the picture moving */
export function regroup(c, r, id) { const w = world(c, r); r.group = id || null; setWorld(c, r, w); }

/** the camera of the sprites. From above, a character usually walks in eight directions */
export const ANGLES = { front: 0, iso: 30, high: 50 };
export function seenFrom(c, k) { if (ANGLES[k]) { c.opt.tilt = ANGLES[k]; c.opt.dirs = 8; } else delete c.opt.tilt; }

// ---------- sliders ----------
export const dial = (c, what, k, v) => { v = Math.round(v * 100) / 100; if (v) c[what][k] = v; else delete c[what][k]; };
export const clearDials = (c, what, keys) => { for (const k of keys) delete c[what][k]; };
/** a new look that still looks like someone: small changes, a few bigger ones */
export function shuffle(c, what) { const r = () => (Math.random() + Math.random() + Math.random()) / 1.5 - 1; for (const [, l] of slidersOf(c.style, what, c.base)) for (const k of l) { const f = STYLES[c.style].from0?.includes(k), v = r() * (what === 'face' ? 0.8 : 0.5); dial(c, what, k, f ? (k === 'age' ? 0 : Math.max(0, v)) : STYLES[c.style].from0 ? v * 0.6 : v); } }
// ---------- clothes ----------
/** put something on; it starts with its own colours */
export function wear(c, slot, id) { if (c.wear[slot] === id) return; c.wear[slot] = id; if (lib(c).WEAR[slot]) { delete c.dye[slot]; delete c.adj[slot]; } }
export function wearSet(c, k) { for (const [s, id] of Object.entries(setFor(k, c.base, lib(c)))) wear(c, s, id); }
export function dye(c, slot, i, v) { const l = (c.dye[slot] ||= []); while (l.length < i) l.push(null); l[i] = v || null; if (!l.some(Boolean)) delete c.dye[slot]; }
export function adjust(c, slot, k, v) { const a = (c.adj[slot] ||= {}); v = Math.round(v * 100) / 100; if (v) a[k] = v; else delete a[k]; if (!Object.keys(a).length) delete c.adj[slot]; }
/** the other body: the clothes stay, unless they were the ones it starts with */
export function rebase(c, base) { const L = lib(c), START = L.START, was = START[c.base], same = Object.keys(was).every((k) => c.wear[k] === was[k]) && !Object.keys(c.dye).length; c.base = base; c.wear = cleanWear(same ? {} : { ...c.wear, iris: c.wear.iris === was.iris ? START[base].iris : c.wear.iris }, base, L); if (c.kept) c.kept = looks(clean({ ...c.kept, base })); }
const any = (l) => l[Math.floor(Math.random() * l.length)], hsl = (h, s, l) => { const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
/** surprise: hair, clothes or extras in colours that go together */
export function mix(c, what) {
  const { HAIR, WEAR, CLOTHES, EXTRAS } = lib(c), real = family(c.style) === 'real';
  if (what === 'hair') { c.wear.front = any(Object.keys(HAIR).filter((k) => k !== 'none')); c.wear.back = real || Math.random() < 0.6 ? c.wear.front : any(Object.keys(HAIR)); c.wear.twin = !real && Math.random() < 0.2; delete c.dye.hair; const h = Math.random() * 360; c.colors.hair = any(['#2b2632', '#6b4636', '#b9804a', '#e3c27e', '#b6b3c6', '#a8433f', ...(real ? ['#4a3022', '#8a5a34'] : [hsl(h, 0.45, 0.6), hsl(h, 0.35, 0.75)])]); delete c.colors.hair2; if (!real && Math.random() < 0.35) c.colors.tips = hsl((h + 40) % 360, 0.55, 0.68); else delete c.colors.tips; return; }
  const h = Math.random() * 360, A = hsl(h, 0.32, any([0.3, 0.72, 0.85])), B = hsl((h + any([0, 30, 180])) % 360, 0.25, any([0.22, 0.35, 0.8])), N = any(['#f1eef2', '#2a2b35', '#8a7a68']);
  if (what === 'clothes') { for (const s of CLOTHES) { const ids = Object.keys(WEAR[s]).filter((k) => okFor(s, k, c.base, lib(c)) && !(k === 'none' && /top|bottom|shoes/.test(s)) && !(k === 'vita')); wear(c, s, s === 'hands' && Math.random() < 0.75 ? 'none' : any(ids)); } dye(c, 'top', 0, A); dye(c, 'bottom', 0, B); dye(c, 'shoes', 0, N); }
  else for (const s of EXTRAS) wear(c, s, Math.random() < 0.55 ? 'none' : any(Object.keys(WEAR[s])));
}
