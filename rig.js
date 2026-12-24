// SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The skeleton in the preview, and a few poses for it. The file that leaves the creator always has the T-pose animation programs expect.
import * as THREE from './three.module.min.js';

/** frames and frames per second: used by the preview and by the sprite sheets */
export const POSES = { tpose: { n: 1 }, relax: { n: 1 }, idle: { n: 4, fps: 5 }, walk: { n: 8, fps: 10 }, run: { n: 8, fps: 13 } };
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q = (a, x) => new THREE.Quaternion().setFromAxisAngle(a, x);
export function createRig(list) {
  const bones = list.map((b) => Object.assign(new THREE.Bone(), { name: b.name })), root = new THREE.Group(), by = new Map(bones.map((b) => [b.name, b])); let rest = null;
  list.forEach((b, i) => (b.parent < 0 ? root : bones[b.parent]).add(bones[i])); const skeleton = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4()));
  return { root, skeleton, bones,
    /** the rest place of every bone (no rotations) */
    place(at) { rest = at; bones.forEach((b, i) => { const p = list[i].parent; b.position.set(...at[i].map((v, k) => v - (p < 0 ? 0 : at[p][k]))); skeleton.boneInverses[i].makeTranslation(-at[i][0], -at[i][1], -at[i][2]); }); },
    /** t: 0…1 through the cycle */
    pose(name, t = 0) {
      if (!rest) return; for (const b of bones) b.quaternion.identity(); this.place(rest); if (name !== 'tpose') { const set = (n, ...l) => { const b = by.get('J_Bip_' + n); if (b) b.quaternion.copy(l.reduce((a, c) => a.multiply(c), new THREE.Quaternion())); }, w = t * 2 * Math.PI, run = name === 'run', go = run || name === 'walk', A = run ? 0.92 : 0.43, breath = name === 'idle' ? Math.sin(w) : 0, hips = by.get('J_Bip_C_Hips'), leg = Math.max(0.3, hips.position.y);
        for (const [s, k, o] of [['L', 1, 0], ['R', -1, Math.PI]]) {   // the left arm lies along +x
          const p = w + o, sw = go ? Math.sin(p) * A : 0, bend = go ? Math.max(0, Math.sin(p - 1.9)) * (run ? 1.7 : 0.85) + (run ? 0.35 : 0.08) : 0.03, arm = go ? -Math.sin(p) * (run ? 0.85 : 0.42) : 0;
          set(s + '_UpperLeg', q(X, -sw - (run ? 0.2 : 0)), q(Z, k * 0.03)); set(s + '_LowerLeg', q(X, bend)); set(s + '_Foot', q(X, go ? Math.sin(p) * 0.25 - bend * 0.15 : -0.02));
          const down = name === 'apose' ? 0.72 : go ? 1.22 : 1.2 + breath * 0.02; set(s + '_UpperArm', q(X, -arm), q(Z, -k * down)); set(s + '_LowerArm', q(Y, -k * (run ? 1.45 : go ? 0.35 + Math.max(0, arm) * 0.5 : name === 'apose' ? 0 : 0.18))); set(s + '_Shoulder', q(Z, -k * 0.05));
          if (name !== 'apose') for (const f of ['Index', 'Middle', 'Ring', 'Little']) for (const d of [1, 2, 3]) set(`${s}_${f}${d}`, q(Z, -k * (run ? 0.7 : 0.2))); }
        if (go) { hips.position.y += leg * (run ? 0.045 : 0.014) * Math.cos(2 * w + (run ? 2.6 : 0)) - leg * (run ? 0.035 : 0.012); set('C_Hips', q(Y, Math.sin(w) * 0.10), q(X, run ? 0.10 : 0)); set('C_Chest', q(Y, -Math.sin(w) * 0.20), q(X, run ? 0.12 : 0.02)); set('C_Neck', q(Y, Math.sin(w) * 0.10), q(X, run ? -0.16 : -0.01)); }
        else { set('C_Chest', q(X, breath * 0.018)); set('C_Neck', q(X, -breath * 0.012)); if (name === 'idle') hips.position.y -= leg * 0.004 * (1 - breath); } }
      root.updateMatrixWorld(true); skeleton.update();
    },
    /** where a point of the rest shape is now, if it hangs on this bone */
    carry(i, v) { return v.applyMatrix4(skeleton.boneInverses[i]).applyMatrix4(bones[i].matrixWorld); }, dispose() { skeleton.dispose(); } };
}
