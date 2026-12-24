// SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The only file that talks to Spatula, through the documented plug-in API and window.kitchenI18n (and openDocs of Spatula's ui.js, for the manual window).
import { load, store, S, KEY } from './recipe.js';
import { T } from './i18n.js';

let api, doc = null, stepped = false, timer = 0;
export const setApi = (a) => { api = a; };
export const toast = (t, kind) => api.toast(t, kind);
/** read the characters of the open project; false when a newer version made them */
export function read() { doc = api.project(); stepped = false; clearTimeout(timer); return !!doc && load(doc, T('new_name')); }
export const hasDoc = () => !!api.project();
/** remember which scene object a stored character became */
export function setSent(id, object) { const c = api.project()?.[KEY]?.characters.find((x) => x.id === id); if (c) { c.sent = object; api.changed('doc'); } }
/** is another project (or an undone one) open now? */
export const moved = () => api.project() !== doc;
/** write them into the project now, if something changed */
export function flush() {
  clearTimeout(timer); timer = 0; if (!S.dirty || !doc || moved()) return; if (!stepped) { api.pushUndo(T('title')); stepped = true; }
  store(doc); api.changed('doc');
}
const objects = () => api.project()?.objects || [];
/** the scene object a character became, if it is still there */
export const inScene = (id) => (id && objects().find((o) => o.id === id && (o.type === 'model' || o.type === 'sprite'))) || null;
/** Give a model to Spatula the way a person would: by dropping the file on its window (the plug-in API has no import yet). With `old`,
 *  the object that is already in the scene gets the new model, so its place, animations and settings stay. Returns the object's id. */
export async function send(bytes, name, old) {
  const flat = /\.png$/.test(name), type = flat ? 'sprite' : 'model';
  const had = new Set(objects().map((o) => o.id)), dt = new DataTransfer(); dt.items.add(new File([bytes], name, { type: flat ? 'image/png' : 'model/gltf-binary' })); document.body.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
  let made; for (let i = 0; i < 150 && !made; i++) { await new Promise((r) => setTimeout(r, 100)); made = objects().find((o) => !had.has(o.id) && o.type === type && api.project().assets[o.asset]?.name === name); } if (!made) throw new Error('import');
  const was = inScene(old); if (!was || was.type !== type) { api.select(made.id); return made.id; }
  const d = api.project(), gone = was.asset; was.asset = made.asset; d.objects.splice(d.objects.indexOf(made), 1); if (!d.objects.some((o) => o.asset === gone)) delete d.assets[gone]; api.select(was.id); api.changed('all'); return was.id;
}
export const later = () => { clearTimeout(timer); timer = setTimeout(flush, 500); };
/** Spatula's own manual window; docs.js puts this plug-in's manual in it */
export const openDocs = (chapter) => import(new URL('js/ui.js', document.baseURI).href).then((m) => m.openDocs(chapter));
