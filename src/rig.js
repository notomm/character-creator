// SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The skeleton in the preview, and a few poses for it. The file that leaves the creator always has the T-pose animation programs expect.
import * as THREE from './three.module.min.js';

/** frames and frames per second: used by the preview and by the sprite sheets */
export const POSES = { tpose: { n: 1 }, relax: { n: 1 }, idle: { n: 4, fps: 5 }, walk: { n: 8, fps: 10 }, run: { n: 8, fps: 13 } };
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q = (a, x) => new THREE.Quaternion().setFromAxisAngle(a, x);
// One leg through a cycle, in degrees: [place in the cycle, hip forward, knee, sole (toes down)]. 0 is the moment the heel lands in
// front. Then the foot stands and travels back under the body; the knee folds only while the foot is in the air, coming forward.
const GAIT = {
  walk: [[0, 25, 4, -16], [0.1, 21, 13, 0], [0.25, 6, 7, 0], [0.4, -10, 6, 4], [0.5, -19, 14, 22], [0.6, -14, 38, 44], [0.72, 10, 60, 36], [0.85, 27, 34, 4], [0.94, 28, 8, -14]],
  run: [[0, 36, 22, -4], [0.12, 22, 40, 0], [0.25, -4, 32, 12], [0.36, -28, 20, 48], [0.5, -22, 72, 88], [0.64, 16, 108, 82], [0.8, 52, 84, 26], [0.92, 48, 38, 0]] };
/** a smooth closed curve through the rows, at place u */
function gait(rows, u) {
  u -= Math.floor(u); const n = rows.length, i = rows.findLastIndex((r) => r[0] <= u), at = (j) => { const w = Math.floor(j / n), r = rows[j - w * n]; return [r[0] + w, ...r.slice(1)]; }, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), l = c[0] - b[0], x = (u - b[0]) / l;
  return [1, 2, 3].map((k) => { const m0 = (c[k] - a[k]) / (c[0] - a[0]) * l, m1 = (d[k] - b[k]) / (d[0] - b[0]) * l, x2 = x * x, x3 = x2 * x; return ((2 * x3 - 3 * x2 + 1) * b[k] + (x3 - 2 * x2 + x) * m0 + (3 * x2 - 2 * x3) * c[k] + (x3 - x2) * m1) * Math.PI / 180; });
}
export function createRig(list) {
  const bones = list.map((b) => Object.assign(new THREE.Bone(), { name: b.name })), root = new THREE.Group(), by = new Map(bones.map((b) => [b.name, b])); let rest = null;
  list.forEach((b, i) => (b.parent < 0 ? root : bones[b.parent]).add(bones[i])); const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  return { root, skeleton, bones,
    /** the rest place of every bone (no rotations) */
    place(at) { rest = at; bones.forEach((b, i) => { const p = list[i].parent; b.position.set(...at[i].map((v, k) => v - (p < 0 ? 0 : at[p][k]))); skeleton.boneInverses[i].makeTranslation(-at[i][0], -at[i][1], -at[i][2]); }); },
    /** how far the hips have to move so that the lower foot stands on the ground again */
    stand() {
      root.updateMatrixWorld(true); const v = new THREE.Vector3(); let low = Infinity;
      for (const s of ['L', 'R']) { const i = list.findIndex((b) => b.name === `J_Bip_${s}_Foot`); if (i < 0) return 0; const j = list.findIndex((b) => b.name === `J_Bip_${s}_ToeBase`), f = rest[i], toe = j < 0 ? f[2] + f[1] : rest[j][2]; for (const z of [f[2] - (toe - f[2]) * 0.3, toe + (toe - f[2]) * 0.3]) low = Math.min(low, this.carry(i, v.set(f[0], 0, z)).y); }
      return -low;
    },
    /** t: 0…1 through the cycle */
    pose(name, t = 0) {
      if (!rest) return; for (const b of bones) b.quaternion.identity(); this.place(rest); if (name !== 'tpose') { const set = (n, ...l) => { const b = by.get('J_Bip_' + n); if (b) b.quaternion.copy(l.reduce((a, c) => a.multiply(c), new THREE.Quaternion())); }, w = t * 2 * Math.PI, run = name === 'run', go = run || name === 'walk', A = run ? 0.92 : 0.43, breath = name === 'idle' ? Math.sin(w) : 0, hips = by.get('J_Bip_C_Hips'), leg = Math.max(0.3, hips.position.y);
        for (const [s, k, o] of [['L', 1, 0], ['R', -1, Math.PI]]) {   // the left arm lies along +x
          const p = w + o, arm = go ? -Math.sin(p) * (run ? 0.85 : 0.42) : 0, [hip, knee, sole] = go ? gait(GAIT[name], p / (2 * Math.PI) - 0.25) : [0, 0.03, 0];
          set(s + '_UpperLeg', q(X, -hip), q(Z, k * 0.03)); set(s + '_LowerLeg', q(X, knee)); set(s + '_Foot', q(X, go ? Math.max(-0.45, Math.min(0.75, sole + hip - knee)) : -0.02));
          const down = name === 'apose' ? 0.72 : go ? 1.22 : 1.2 + breath * 0.02; set(s + '_UpperArm', q(X, -arm), q(Z, -k * down)); set(s + '_LowerArm', q(Y, -k * (run ? 1.45 : go ? 0.35 + Math.max(0, arm) * 0.5 : name === 'apose' ? 0 : 0.18))); set(s + '_Shoulder', q(Z, -k * 0.05));
          if (name !== 'apose') for (const f of ['Index', 'Middle', 'Ring', 'Little']) for (const d of [1, 2, 3]) set(`${s}_${f}${d}`, q(Z, -k * (run ? 0.7 : 0.2))); }
        if (go) {   // the hips and the shoulders turn against each other: each goes along with its own leg or arm
          set('C_Hips', q(Y, -Math.sin(w) * 0.10), q(X, run ? 0.10 : 0)); set('C_Chest', q(Y, Math.sin(w) * 0.20), q(X, run ? 0.12 : 0.02)); set('C_Neck', q(Y, -Math.sin(w) * 0.10), q(X, run ? -0.16 : -0.01));
          const down = this.stand(); hips.position.y += run ? Math.max(down, -leg * (0.03 + 0.045 * Math.cos(4 * Math.PI * (t - 0.38)))) : down; }   // running, there is a moment with both feet in the air
        else { set('C_Chest', q(X, breath * 0.018)); set('C_Neck', q(X, -breath * 0.012)); if (name === 'idle') hips.position.y -= leg * 0.004 * (1 - breath); } }
      root.updateMatrixWorld(true); skeleton.update();
    },
    /** where a point of the rest shape is now, if it hangs on this bone */
    carry(i, v) { return v.applyMatrix4(skeleton.boneInverses[i]).applyMatrix4(bones[i].matrixWorld); }, dispose() { skeleton.dispose(); } };
}
