// SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// Room for paint. Hair locks, and left and right shoes, all show the same patch of one picture. This gives every piece a patch of its own in
// a new picture (p.own, p.uv2), used from the first stroke on; without paint a part keeps its small shared picture.

const PAD = 5, DENSE = 2600, DENSE_MIN = 1500, SIZES = [1024, 1536, 2048];   // pixels per metre of hair
/** { N, box: [{ u0, v0, u1, v1, x, y, w, h }], uv2, isle: the lock of each point }. It depends only on the mesh, so paint keeps its place */
export function unwrap(p) {
  const n = p.P.length / 3, I = p.I, tree = () => { const up = Int32Array.from({ length: n }, (_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; return { find, join: (a, b) => { up[find(b)] = find(a); } }; }, piece = tree(), lock = tree(), spot = new Map();
  for (let i = 0; i < n; i++) { const k = `${Math.round(p.P[i * 3] * 2e4)},${Math.round(p.P[i * 3 + 1] * 2e4)},${Math.round(p.P[i * 3 + 2] * 2e4)}`; if (spot.has(k)) lock.join(spot.get(k), i); else spot.set(k, i); } for (let t = 0; t < I.length; t += 3) for (const o of [1, 2]) { piece.join(I[t], I[t + o]); lock.join(I[t], I[t + o]); }
  const all = new Map(), of = (i) => { const k = piece.find(i); let b = all.get(k); if (!b) all.set(k, (b = { u0: 1e9, v0: 1e9, u1: -1e9, v1: -1e9, su: 0, sv: 0, s: 0, cx: 0 })); return b; }; for (let i = 0; i < n; i++) { const b = of(i), u = p.uv[i * 2], v = p.uv[i * 2 + 1]; b.u0 = Math.min(b.u0, u); b.u1 = Math.max(b.u1, u); b.v0 = Math.min(b.v0, v); b.v1 = Math.max(b.v1, v); b.cx += p.P[i * 3]; }
  // how many metres the picture covers along each side, so that a patch has the shape of its piece
  for (let t = 0; t < I.length; t += 3) { const [a, b, c] = [I[t], I[t + 1], I[t + 2]], q = of(a), U = [p.uv[b * 2] - p.uv[a * 2], p.uv[c * 2] - p.uv[a * 2]], V = [p.uv[b * 2 + 1] - p.uv[a * 2 + 1], p.uv[c * 2 + 1] - p.uv[a * 2 + 1]], D = U[0] * V[1] - U[1] * V[0]; if (Math.abs(D) < 1e-9) continue; let du = 0, dv = 0; for (let k = 0; k < 3; k++) { const x = p.P[b * 3 + k] - p.P[a * 3 + k], y = p.P[c * 3 + k] - p.P[a * 3 + k]; du += ((x * V[1] - y * V[0]) / D) ** 2; dv += ((y * U[0] - x * U[1]) / D) ** 2; } const w = Math.abs(D); q.su += Math.sqrt(du) * w; q.sv += Math.sqrt(dv) * w; q.s += w; }
  const box = [...all.values()]; for (const b of box) { b.mw = b.s ? b.su / b.s * (b.u1 - b.u0) : 0; b.mh = b.s ? b.sv / b.s * (b.v1 - b.v0) : 0; if (p.name === 'shoes' && b.s) { b.mw = (b.u1 - b.u0) * 0.3; b.mh = (b.v1 - b.v0) * 0.3; } }   // shoes have another shape on each body: only their picture counts, so paint fits both
  const pack = (N, d) => { const L = box.map((b) => { b.w = Math.max(2, Math.min(N - 2 * PAD, Math.ceil(b.mw * d))); b.h = Math.max(2, Math.min(N - 2 * PAD, Math.ceil(b.mh * d))); return b; }).sort((a, b) => b.h - a.h || b.w - a.w || a.u0 - b.u0 || a.v0 - b.v0 || a.cx - b.cx); let x = 0, y = 0, row = 0; for (const b of L) { if (x + b.w + 2 * PAD > N) { x = 0; y += row; row = 0; } b.x = x + PAD; b.y = y + PAD; x += b.w + 2 * PAD; row = Math.max(row, b.h + 2 * PAD); } return y + row <= N; };
  let N = SIZES[0], d = DENSE; for (N of SIZES) { for (d = DENSE; d >= DENSE_MIN; d *= 0.94) if (pack(N, d)) break; if (d >= DENSE_MIN) break; } while (!pack(N, d)) d *= 0.94;
  const uv2 = new Float32Array(n * 2), isle = new Int32Array(n); for (let i = 0; i < n; i++) { const b = of(i); isle[i] = lock.find(i); uv2[i * 2] = (b.x + (b.u1 > b.u0 ? (p.uv[i * 2] - b.u0) / (b.u1 - b.u0) : 0.5) * b.w) / N; uv2[i * 2 + 1] = (b.y + (b.v1 > b.v0 ? (p.uv[i * 2 + 1] - b.v0) / (b.v1 - b.v0) : 0.5) * b.h) / N; }
  return { N, box, uv2, isle, dense: d };
}
/** the shared picture (or the paint on it) copied into every patch. hard: no smoothing */
export function spread(own, img, hard) {
  const c = Object.assign(document.createElement('canvas'), { width: own.N, height: own.N }), g = c.getContext('2d', { willReadFrequently: true }), W = img.width, H = img.height; g.imageSmoothingEnabled = !hard; g.imageSmoothingQuality = 'high';
  for (const b of own.box) { const kx = b.w / Math.max(b.u1 - b.u0, 1 / W), ky = b.h / Math.max(b.v1 - b.v0, 1 / H), m = PAD - 1; g.save(); g.beginPath(); g.rect(b.x - m, b.y - m, b.w + 2 * m, b.h + 2 * m); g.clip(); for (let v = Math.floor(b.v0 - m / ky); v <= b.v1 + m / ky; v++) for (let u = Math.floor(b.u0 - m / kx); u <= b.u1 + m / kx; u++) g.drawImage(img, b.x + (u - b.u0) * kx, b.y + (v - b.v0) * ky, kx, ky); g.restore(); }
  return c;
}
