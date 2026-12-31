// SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The Objects tab: things to hold and wear, ready ones and the user's own files. Click a thing on the character to pick it, drag to move it.
import { S, cur, begin } from './recipe.js';
import { READY, readyItem, PLACES, ZONES, MODEL, MAX_ITEMS, importFiles, itemsReady, meshOf, boneOf, fit, otherHand, thumb } from './items.js';
import { btn, seg, slider, select, text, el, esc, ic, clamp } from './ui.js';
import { T } from './i18n.js';

let host = null, id = null, run = null, space = false, over = null; const pics = new Map();
const V = () => host.view.tools, list = () => cur().items || [], sel = () => list().find((i) => i.id === id), pic = (m, dye = []) => { const k = m + dye.join(); if (!pics.has(k)) pics.set(k, thumb(m, dye)); return pics.get(k); };
export function start(h) { host = h; host.view.use(tool); if (!sel()) id = list().at(-1)?.id || null; host.draw(); }
export function stop() { if (!host) return; if (run) tool.up(); host.view.use(null); host = null; space = false; over = null; }
const act = (fn) => { begin(); const r = fn(cur()); S.dirty = true; host.changed(); return r; };
function add(it, look = true) { if (list().length >= MAX_ITEMS) { host.toast(T('it_full', { n: MAX_ITEMS }), 'warn'); return; } id = it.id; act((c) => { (c.items ||= []).push(it); if (it.as === 'hair') (c.strands ||= {}).bald = true; }); if (look) frame(it); }
/** hats are looked at from near, the rest from afar */
const frame = (it) => host.view.look(it.as === 'hair' || (it.as === 'hold' && it.on === 'head') ? 'face' : 'free');
export async function bring(files) {
  const h = host; try { const B = V().body(); if (!B) return; const it = await importFiles(files, B); await itemsReady({ items: [it] }); if (host !== h || !host) return; add(it); host.toast(T(it.as === 'worn' ? 'it_worn' : it.as === 'hair' ? 'it_hair' : 'it_added', { name: it.name })); } catch (e) { console.warn(e); h.toast(T(e.say || 'e_model', { file: e.file || '' }), 'warn'); }
}
const drop = () => { if (!sel()) return; act((c) => { c.items = c.items.filter((i) => i.id !== id); if (!c.items.length) delete c.items; for (const k in c.paint) if (k.startsWith(`it-${id}-`)) delete c.paint[k]; }); id = list().at(-1)?.id || null; host.draw(); };

// ---------- on the character ----------
/** how the thing's bone is turned in the pose that is shown */
function spin(it) { const m = V().hair(); if (!m || it.as === 'worn') return [1, 0, 0, 0, 1, 0, 0, 0, 1]; const e = m.rig.bones[it.as === 'hair' ? m.base.head : boneOf(m.base, it.on)].matrixWorld.elements; return [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10]]; }
const fore = (M, v) => [0, 1, 2].map((r) => M[r * 3] * v[0] + M[r * 3 + 1] * v[1] + M[r * 3 + 2] * v[2]), back = (M, v) => [0, 1, 2].map((r) => M[r] * v[0] + M[3 + r] * v[1] + M[6 + r] * v[2]);
const nameAt = (h) => (h && /^item-/.test(h.name) ? h.name.split('-')[1] : null);
const tool = {
  hair: true, busy: false, away: () => space,
  down(hit, e, x, y) { const n = nameAt(hit); if (!n || !list().some((i) => i.id === n)) return false; if (n !== id) { id = n; host.draw(); } const m = V().hair(), g = m.meshes[hit.name].geometry.attributes, p = V().project([g.position.getX(0), g.position.getY(0), g.position.getZ(0)]); run = { last: [x, y], d: p[2], k: g.grown.getX(0), moved: false, M: spin(sel()) }; return true; },
  move(x, y) { if (!run) return; const dx = x - run.last[0], dy = y - run.last[1]; if (!run.moved) { if (Math.hypot(dx, dy) < 3) return; begin(); run.moved = true; tool.busy = true; } run.last = [x, y]; const a = V().axes(), s = V().metre(run.d) / run.k, w = [0, 1, 2].map((i) => (a.right[i] * dx - a.up[i] * dy) * s), it = sel(), v = back(run.M, w); it.p = it.p.map((q, i) => clamp(q + v[i], -3, 3)); S.dirty = true; host.view.draw(); },
  up() { const r = run; run = null; tool.busy = false; if (r?.moved) host.changed(); }, shown() {},
  hover(x, y) { const h = x < 0 ? null : V().probe(x, y), n = nameAt(h); if (n !== over) { over = n; host.view.over.parentElement.style.cursor = n ? 'grab' : ''; } }, overlay() {},
};

// ---------- panels ----------
const sect = (t) => el(`<div class="cc-sec"><div class="sect sm">${esc(t)}</div></div>`), row = (...b) => { const r = el('<div class="cc-btns"></div>'); r.append(...b); return r; };
export function browse() { const i = el('<input type="file" multiple accept=".glb,.gltf,.vrm,.obj,.mtl,.bin,.png,.jpg,.jpeg,.webp">'); i.onchange = () => i.files.length && bring([...i.files]); i.click(); }
export function left() {
  if (!host) return []; const L = [row(btn('plug', T('it_import'), browse, { tip: T('it_import_tip') })), el(`<p class="hint">${esc(T('it_import_hint'))}</p>`), sect(T('it_ready'))], g = el('<div class="cc-grid"></div>');
  for (const k of Object.keys(READY)) { const b = el(`<button class="cc-item" title="${esc(T('ob_' + k))}"><img alt="" src="${pic('lib:' + k)}"><span>${esc(T('ob_' + k))}</span></button>`); b.onclick = () => { const it = readyItem(k, T('ob_' + k)); if (k === 'backpack' && V().body()?.real) it.s = 1.22; add(it); }; g.append(b); } L.push(g); return L;
}
/** a slider that writes into the picked thing */
const val = (label, o, get, put) => slider(label, get(sel()), o, { start() { begin(); tool.busy = true; }, live(v) { const it = sel(); if (!it) return; put(it, v); S.dirty = true; host.view.draw(); }, done() { tool.busy = false; host.changed(); } });
export function right() {
  if (!host) return []; const L = [sect(T('it_mine'))]; if (!list().length) { L.push(el(`<p class="hint">${esc(T('it_none'))}</p>`)); return L; }
  for (const it of list()) { const r = el(`<div class="cc-row${it.id === id ? ' sel' : ''}${it.off ? ' hid' : ''}"><img alt="" width="30" height="30" src="${pic(it.mesh, it.dye)}"><span class="nm" style="flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">${esc(it.name)}</span></div>`); r.onclick = () => { id = it.id; host.draw(); }; r.append(btn(it.off ? 'off' : 'eye', null, (e) => { e?.stopPropagation?.(); act(() => { it.off = !it.off; }); }, { tip: T('show') })); L.push(r); }
  const it = sel(), m = it && meshOf(it.mesh); if (!m) return L; const mine = !it.mesh.startsWith('lib:'), M = spin(it), hold = it.as === 'hold';
  if (mine) { L.push(sect(T('it_as')), seg([['hold', T('as_hold')], ['worn', T('as_worn')], ['hair', T('as_hair')]], it.as, (v) => { act((c) => { it.as = v; if (v === 'hair') (c.strands ||= {}).bald = true; it.r = [0, 0, 0]; it.arms = 0; if (v === 'hold') { it.on = 'handR'; it.p = [0, 0, 0]; } else if (v === 'worn' && m.bones) Object.assign(it, { p: [0, 0, 0], s: 1, w: 1 }); else fit(it, V().body(), v === 'hair' ? 'hair' : 'top'); }); host.draw(); })); L.push(el(`<p class="hint">${esc(T('as_' + it.as + '_tip'))}</p>`)); }
  if (hold) L.push(select(T('it_on'), PLACES.map((k) => [k, T('on_' + k)]), it.on, (v) => { act(() => { const n = /hand|foot/.test(it.on) && /hand|foot/.test(v) && it.on.slice(0, 4) === v.slice(0, 4) ? otherHand(it) : it; it.p = n === it ? [0, 0, 0] : n.p; it.r = n.r; it.on = v; }); frame(it); }));
  if (it.as === 'worn' && !m.bones) { const g = el('<div class="cc-chips"></div>'); for (const z of ZONES) g.append(btn(null, T('z_' + z), () => act(() => fit(it, V().body(), z)), { tip: T('z_tip') })); L.push(sect(T('it_fit')), g); }
  L.push(sect(T('it_place')), val(T('it_size'), { min: 10, max: Math.max(300, Math.round(it.s0 || 0)), step: 1, unit: '%', tip: T('it_size') }, (q) => Math.round(q.s / base(q) * 100), (q, v) => { q.s = base(q) * v / 100; }));
  if (!hold) L.push(val(T('it_width'), { min: 50, max: 180, step: 1, unit: '%' }, (q) => Math.round(q.w * 100), (q, v) => { q.w = v / 100; }));
  ['it_x', 'it_y', 'it_z'].forEach((k, i) => L.push(val(T(k), { min: -60, max: 60, step: 0.5, unit: 'cm' }, (q) => Math.round(fore(M, q.p)[i] * 200) / 2, (q, v) => { const w = fore(M, q.p); w[i] = v / 100; q.p = back(M, w); })));
  ['it_rx', 'it_ry', 'it_rz'].forEach((k, i) => L.push(val(T(k), { min: -180, max: 180, step: 1, unit: '°' }, (q) => Math.round(q.r[i]), (q, v) => { q.r = q.r.map((o, j) => (j === i ? v : o)); })));
  if (it.as === 'worn' && !m.bones) L.push(val(T('it_arms'), { min: -90, max: 90, step: 1, unit: '°', tip: T('it_arms_tip') }, (q) => q.arms, (q, v) => { q.arms = v; }));
  L.push(sect(T('it_colour'))); m.parts.slice(0, 6).forEach((p, k) => { const r = el(`<div class="cc-col"><input type="color" value="${it.dye[k] || p.color || '#cccccc'}" title="${esc(T('it_colour'))}"></div>`), i = r.firstElementChild; let on = false; i.oninput = () => { if (!on) { begin(); on = true; } it.dye[k] = i.value; S.dirty = true; host.view.draw(); }; i.onchange = () => { on = false; for (let q = 0; q < k; q++) it.dye[q] ||= null; host.changed(); host.draw(); }; if (it.dye[k]) r.append(btn('undo', T('it_orig'), () => { act(() => { it.dye[k] = null; }); host.draw(); })); L.push(r); });
  L.push(row(...(hold && /hand|foot/.test(it.on) ? [btn('copy', T('it_other'), () => add(otherHand(it), false), { tip: T('it_other_tip') })] : []), btn('copy', T('hs_dup'), () => { const n = structuredClone(it); n.id = S.list && crypto.randomUUID().slice(0, 8); n.p[0] += 0.03; add(n, false); }), btn('trash', T('hs_del'), drop))); return L;
}
/** the size that counts as 100 %: what a file had when it came in */
const base = (q) => (bases.has(q.id) ? bases.get(q.id) : (bases.set(q.id, q.mesh.startsWith('lib:') ? 1 : q.s), bases.get(q.id))), bases = new Map();
export function key(e, up) { if (e.key === ' ') { space = !up; e.preventDefault(); return true; } if (up) return false; if ((e.key === 'Delete' || e.key === 'Backspace') && sel()) { drop(); return true; } return false; }
export { MODEL };
