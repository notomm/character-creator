// SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The styles a character can have, and what can be changed in each. Slider values go from -1 to 1 (0 = the model as it was made).
//   ready: can be chosen · kind: how it is built (nothing: the full model, 'facet', 'voxel', 'pixel') · opt: its own settings { name: [from, to, step, start] } · height: [woman, man] in metres · files: [woman, man] base models · body / face: { section: [slider, …] } · colors: the parts that can be recoloured
const HUMAN = { ready: true, height: [1.6, 1.74], files: ['assets/anime/female.glb', 'assets/anime/male.glb'],
  body: { b_head: ['head', 'neck'], b_torso: ['shoulders', 'chest', 'bust', 'waist', 'hips', 'torso'], b_arms: ['armLen', 'armTh', 'hands'], b_legs: ['legLen', 'legTh', 'feet'] },
  face: { f_shape: ['faceW', 'jaw', 'chinLen', 'chinW', 'cheeks'], f_eyes: ['eyeSize', 'eyeH', 'eyeW', 'eyeY', 'eyeGap', 'eyeTilt'], f_brows: ['browY', 'browTilt'], f_nose: ['noseSize', 'noseY'], f_mouth: ['mouthW', 'mouthY'], f_ears: ['earSize'] },
  only: { bust: 'f' }, expressions: { blink: 'EYE_Close', a: 'MTH_A', i: 'MTH_I', u: 'MTH_U', e: 'MTH_E', o: 'MTH_O', joy: 'ALL_Joy', fun: 'ALL_Fun', angry: 'ALL_Angry', sorrow: 'ALL_Sorrow', surprised: 'ALL_Surprised' } };
const BLOCKY = { f_shape: ['faceW', 'jaw'], f_eyes: ['eyeSize', 'eyeH', 'eyeW', 'eyeY', 'eyeGap'] };
const LIFE = { ready: true, kind: 'real', height: [1.66, 1.79], files: ['real/f', 'real/m'], from0: ['afr', 'asi', 'eur', 'age'], only: { bust: 'f' },
    body: { b_type: ['age', 'muscle', 'weight', 'prop'], b_torso: ['neckLen', 'neckTh', 'shoulders', 'vshape', 'chest', 'bust', 'waist', 'belly', 'hips', 'bum'], b_arms: ['armLen', 'armTh', 'armMus', 'hands'], b_legs: ['legLen', 'thigh', 'calf', 'feet'] },
    face: { f_type: ['afr', 'asi', 'eur'], f_shape: ['faceW', 'faceH', 'faceFat', 'square', 'heart', 'foreH', 'temple'], f_eyes: ['eyeSize', 'eyeH', 'eyeY', 'eyeGap', 'eyeTilt', 'eyeIn', 'fold', 'lid', 'bags'], f_brows: ['browY', 'browTilt', 'browBone'], f_nose: ['noseSize', 'noseW', 'noseLen', 'noseD', 'bridge', 'hump', 'tip', 'tipW', 'nostrils'], f_mouth: ['mouthW', 'mouthY', 'lipUp', 'lipLow', 'bow', 'corners'], f_cheeks: ['cheekB', 'cheeks', 'jaw', 'chinW', 'chinLen', 'chinOut', 'cleft'], f_ears: ['earSize', 'earOut', 'earTip'] },
    expressions: HUMAN.expressions };
export const STYLES = {
  anime: HUMAN,
  lowpoly: { ...HUMAN, kind: 'facet', opt: { chibi: [0, 100, 1, 35], paint: [0, 100, 1, 75], detail: [0, 100, 1, 25], tex: [48, 256, 8, 128] } },
  voxel: { ...HUMAN, kind: 'voxel', face: BLOCKY, opt: { blocks: [32, 88, 1, 56], colors: [8, 64, 1, 40], chibi: [0, 100, 1, 50], limbs: [0, 100, 1, 50] } },
  pixel: { ...HUMAN, kind: 'pixel', face: BLOCKY, expressions: {}, opt: { px: [24, 128, 1, 64], colors: [6, 48, 1, 28], chibi: [0, 100, 1, 70], limbs: [0, 100, 1, 50], tilt: [0, 60, 1, 0] } },
  // its sliders are MakeHuman's shape targets: 0…1 for the ones in from0
  realistic: LIFE,
  // the look of open-world games around 2004: the realistic body with few triangles, small photo-like pictures, light worked out at the corners only
  street: { ...LIFE, kind: 'facet', opt: { limbs: [0, 100, 1, 60], detail: [0, 100, 1, 40], tex: [64, 256, 8, 168] } },
};
/** settings that are a choice from a list; the first is the one a character starts with */
export const PICK = { shade: [0, 1], outline: [1, 0, 2], dirs: [4, 1, 8], eyes: [0, 1, 2, 3], mouth: [1, 0] };
/** the settings of a style as the builders want them */
export const optOf = (c) => ({ ...Object.fromEntries(Object.entries(STYLES[c.style]?.opt || {}).map(([k, d]) => [k, Math.min(d[1], Math.max(d[0], c.opt?.[k] ?? d[3]))])), ...Object.fromEntries(Object.entries(PICK).map(([k, l]) => [k, l.includes(c.opt?.[k]) ? c.opt[k] : l[0]])) });
export const baseHeight = (style, base) => (STYLES[style] || STYLES.anime).height[base === 'm' ? 1 : 0];
/** the sliders of a style, without the ones the other base has */
export const slidersOf = (style, what, base) => Object.entries(STYLES[style]?.[what] || {}).map(([s, l]) => [s, l.filter((k) => fits(style, k, base))]);
export const fits = (style, k, base) => { const o = STYLES[style]?.only?.[k]; return !o || o === base; };
/** styles of one family wear the same things; the realistic one has its own body and wardrobe */
export const family = (style) => (style === 'realistic' || style === 'street' ? 'real' : 'anime');
