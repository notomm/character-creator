// SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Reading reference pictures from files.
import { S, newId, imageBytes, MAX_IMAGES } from './recipe.js';
export const TYPES = ['image/png', 'image/jpeg', 'image/webp'], SIDE = 1600;   // the longest side that is kept: every undo step of Spatula copies the project
const WORDS = [['back', /(back|rear|retro|dietro)(?![a-z])/i], ['side', /(side|profile|lato|profilo|left|right)(?![a-z])/i], ['front', /fronte?(?![a-z])/i]];
/** the view a file name speaks of, or null */
export const viewOf = (name) => WORDS.find(([, re]) => re.test(name))?.[0] || null;
/** a file -> { name, img, ratio }; throws 'type' | 'read' | 'full' */
export async function readPicture(file) {
  if (!TYPES.includes(file.type) && !/\.(png|jpe?g|webp)$/i.test(file.name)) throw new Error('type'); let b; try { b = await createImageBitmap(file); } catch { throw new Error('read'); }
  const k = Math.min(1, SIDE / Math.max(b.width, b.height)), c = new OffscreenCanvas(Math.max(1, Math.round(b.width * k)), Math.max(1, Math.round(b.height * k))), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); const ratio = b.width / b.height; b.close();
  const url = await new Promise(async (ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(await c.convertToBlob({ type: 'image/webp', quality: 0.88 })); });
  if (imageBytes() + url.length > MAX_IMAGES) throw new Error('full'); const img = newId(); S.images[img] = url; return { name: file.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Picture', img, ratio };
}
