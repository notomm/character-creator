#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
# SPDX-License-Identifier: GPL-3.0-or-later
"""Makes the realistic bodies from MakeHuman's CC0 data: python3 tools/real.py <makehuman/data> <out folder>
b-f.bin, b-m.bin: a body in T-pose with every slider and expression as deltas. All helper points stay in: clothes and hair hang on them."""
import json, sys, os, struct, zlib, re
import numpy as np
SIDE = ('l', 'r')
def lr(*n): return [x.replace('#', s) for x in n for s in SIDE]
M = 'macrodetails/'
# sliders: name -> ([targets towards +1], [targets towards -1]). '#' is the left and right side
BODY = {
  'legLen': (['measure/measure-upperleg-height-incr', 'measure/measure-lowerleg-height-incr'], ['measure/measure-upperleg-height-decr', 'measure/measure-lowerleg-height-decr']),
  'armLen': (['measure/measure-upperarm-length-incr', 'measure/measure-lowerarm-length-incr'], ['measure/measure-upperarm-length-decr', 'measure/measure-lowerarm-length-decr']),
  'shoulders': (['measure/measure-shoulder-dist-incr'], ['measure/measure-shoulder-dist-decr']), 'neckLen': (['measure/measure-neck-height-incr'], ['measure/measure-neck-height-decr']), 'neckTh': (['measure/measure-neck-circ-incr'], ['measure/measure-neck-circ-decr']),
  'chest': (['measure/measure-bust-circ-incr'], ['measure/measure-bust-circ-decr']), 'waist': (['measure/measure-waist-circ-incr'], ['measure/measure-waist-circ-decr']), 'hips': (['measure/measure-hips-circ-incr'], ['measure/measure-hips-circ-decr']),
  'vshape': (['torso/torso-vshape-incr'], ['torso/torso-vshape-decr']), 'belly': (['stomach/stomach-pregnant-incr*0.35', 'stomach/stomach-tone-decr'], ['stomach/stomach-tone-incr']), 'bum': (['buttocks/buttocks-volume-incr'], ['buttocks/buttocks-volume-decr']),
  'bust': (['breast/female-young-averagemuscle-averageweight-maxcup-averagefirmness'], ['breast/female-young-averagemuscle-averageweight-mincup-averagefirmness']),
  'armTh': (lr('armslegs/#-upperarm-fat-incr', 'armslegs/#-lowerarm-fat-incr'), lr('armslegs/#-upperarm-fat-decr', 'armslegs/#-lowerarm-fat-decr')), 'armMus': (lr('armslegs/#-upperarm-muscle-incr', 'armslegs/#-lowerarm-muscle-incr', 'armslegs/#-upperarm-shoulder-muscle-incr'), lr('armslegs/#-upperarm-muscle-decr', 'armslegs/#-lowerarm-muscle-decr', 'armslegs/#-upperarm-shoulder-muscle-decr')),
  'thigh': (['measure/measure-thigh-circ-incr'], ['measure/measure-thigh-circ-decr']), 'calf': (['measure/measure-calf-circ-incr'], ['measure/measure-calf-circ-decr']),
  'hands': (lr('armslegs/#-hand-scale-incr*0.6'), lr('armslegs/#-hand-scale-decr*0.6')), 'feet': (lr('armslegs/#-foot-scale-incr*0.6'), lr('armslegs/#-foot-scale-decr*0.6')),
}
def two(d, n, a='incr', b='decr'): return ([f'{d}/{n}-{a}'], [f'{d}/{n}-{b}'])
def both(d, n, a='incr', b='decr'): return (lr(f'{d}/#-{n}-{a}'), lr(f'{d}/#-{n}-{b}'))
FACE = {
  'faceW': two('head', 'head-scale-horiz'), 'faceH': two('head', 'head-scale-vert'), 'faceFat': two('head', 'head-fat'), 'square': (['head/head-square'], ['head/head-oval']), 'heart': (['head/head-invertedtriangular'], ['head/head-triangular']),
  'foreH': two('forehead', 'forehead-scale-vert'), 'temple': two('forehead', 'forehead-temple'), 'browBone': two('forehead', 'forehead-nubian'),
  'browY': two('eyebrows', 'eyebrows-trans', 'up', 'down'), 'browTilt': two('eyebrows', 'eyebrows-angle', 'up', 'down'),
  'eyeSize': both('eyes', 'eye-scale'), 'eyeH': both('eyes', 'eye-height2'), 'eyeY': both('eyes', 'eye-trans', 'up', 'down'), 'eyeGap': both('eyes', 'eye-trans', 'out', 'in'), 'eyeIn': both('eyes', 'eye-corner1', 'up', 'down'), 'eyeTilt': both('eyes', 'eye-corner2', 'up', 'down'), 'fold': both('eyes', 'eye-epicanthus', 'in', 'out'), 'lid': both('eyes', 'eye-eyefold', 'down', 'up'), 'bags': both('eyes', 'eye-bag'),
  'noseSize': two('nose', 'nose-volume'), 'noseW': two('nose', 'nose-scale-horiz'), 'noseLen': two('nose', 'nose-scale-vert'), 'noseD': two('nose', 'nose-scale-depth'), 'bridge': two('nose', 'nose-width1'), 'hump': two('nose', 'nose-hump'), 'tip': two('nose', 'nose-point', 'up', 'down'), 'tipW': two('nose', 'nose-point-width'), 'nostrils': two('nose', 'nose-flaring'),
  'mouthW': two('mouth', 'mouth-scale-horiz'), 'mouthY': two('mouth', 'mouth-trans', 'up', 'down'), 'lipUp': two('mouth', 'mouth-upperlip-volume'), 'lipLow': two('mouth', 'mouth-lowerlip-volume'), 'bow': two('mouth', 'mouth-cupidsbow'), 'corners': two('mouth', 'mouth-angles', 'up', 'down'),
  'cheekB': both('cheek', 'cheek-bones'), 'cheeks': both('cheek', 'cheek-volume'), 'jaw': two('chin', 'chin-bones'), 'chinW': two('chin', 'chin-width'), 'chinLen': two('chin', 'chin-height'), 'chinOut': two('chin', 'chin-prominent'), 'cleft': two('chin', 'chin-cleft'),
  'earSize': both('ears', 'ear-scale'), 'earOut': both('ears', 'ear-wing'), 'earTip': (lr('ears/#-ear-shape-pointed'), lr('ears/#-ear-shape-round')),
}
# expressions: units of the face, how much of each
U = lambda *n: n
def eyes(k, v): return [(f'eye-left-{k}', v), (f'eye-right-{k}', v)]
def brows(k, v): return [(f'eyebrows-left-{k}', v), (f'eyebrows-right-{k}', v)]
MOOD = {
  'EYE_Close': eyes('closure', 1), 'EYE_Close_L': [('eye-left-closure', 1)], 'EYE_Close_R': [('eye-right-closure', 1)],
  'MTH_A': [('mouth-open', .62), ('mouth-parling', .3)], 'MTH_I': [('mouth-open', .12), ('mouth-parling', .55), ('mouth-retraction', .45)], 'MTH_U': [('mouth-open', .16), ('mouth-pursing', .75), ('mouth-protusion', .35)], 'MTH_E': [('mouth-open', .28), ('mouth-parling', .5), ('mouth-retraction', .25)], 'MTH_O': [('mouth-open', .42), ('mouth-pursing', .6)],
  'ALL_Joy': [('mouth-corner-puller', .9), ('mouth-parling', .5), ('mouth-open', .1), *eyes('slit', .45), *brows('up', .15)], 'ALL_Fun': [('mouth-corner-puller', .6), *eyes('slit', .2)],
  'ALL_Angry': [*brows('down', .95), *eyes('slit', .4), ('mouth-compression', .6), ('mouth-depression', .3), ('nose-left-elevation', .3), ('nose-right-elevation', .3)], 'ALL_Sorrow': [*brows('inner-up', 1), ('mouth-depression', .8), *eyes('closure', .22)], 'ALL_Surprised': [*brows('up', 1), *eyes('opened-up', .9), ('mouth-open', .5)],
}
# our bone: (the MakeHuman joint it starts at, the MakeHuman bones it takes over, its parent)
BONES = [('J_Bip_C_Hips', 'root', r'root|pelvis\..', None), ('J_Bip_C_Spine', 'spine05', 'spine0[45]', 'J_Bip_C_Hips'), ('J_Bip_C_Chest', 'spine03', 'spine03', 'J_Bip_C_Spine'), ('J_Bip_C_UpperChest', 'spine02', r'spine0[12]|breast\..', 'J_Bip_C_Chest'), ('J_Bip_C_Neck', 'neck01', 'neck0.', 'J_Bip_C_UpperChest'), ('J_Bip_C_Head', 'head', None, 'J_Bip_C_Neck')]
for s in 'LR':
  b = f'J_Bip_{s}_'; BONES += [(f'J_Adj_{s}_FaceEye', f'eye.{s}', rf'eye\.{s}', 'J_Bip_C_Head'), (b + 'Shoulder', f'clavicle.{s}', rf'(clavicle|shoulder01)\.{s}', 'J_Bip_C_UpperChest'), (b + 'UpperArm', f'upperarm01.{s}', rf'upperarm0.\.{s}', b + 'Shoulder'), (b + 'LowerArm', f'lowerarm01.{s}', rf'lowerarm0.\.{s}', b + 'UpperArm'), (b + 'Hand', f'wrist.{s}', rf'(wrist|metacarpal.)\.{s}', b + 'LowerArm')]
  for k, f in enumerate(['Thumb', 'Index', 'Middle', 'Ring', 'Little']): BONES += [(b + f'{f}{j}', f'finger{k + 1}-{j}.{s}', rf'finger{k + 1}-{j}\.{s}', b + (f'{f}{j - 1}' if j > 1 else 'Hand')) for j in (1, 2, 3)]
  BONES += [(b + 'UpperLeg', f'upperleg01.{s}', rf'upperleg0.\.{s}', 'J_Bip_C_Hips'), (b + 'LowerLeg', f'lowerleg01.{s}', rf'lowerleg0.\.{s}', b + 'UpperLeg'), (b + 'Foot', f'foot.{s}', rf'foot\.{s}', b + 'LowerLeg'), (b + 'ToeBase', f'toe2-1.{s}', rf'toe.*\.{s}', b + 'Foot')]
NAMES = [b[0] for b in BONES]; UP = [NAMES.index(b[3]) if b[3] else -1 for b in BONES]

class Data:
  def __init__(self, root):
    self.root = root; V, T, F, FT = [], [], [], []; group = None; self.group = {}
    for l in open(f'{root}/3dobjs/base.obj'):
      a = l.split()
      if not a: continue
      if a[0] == 'v': V.append([float(x) for x in a[1:4]])
      elif a[0] == 'vt': T.append([float(a[1]), float(a[2])])
      elif a[0] == 'g': group = a[1]
      elif a[0] == 'f': p = [x.split('/') for x in a[1:]]; self.group.setdefault(group, []).append(len(F)); F.append([int(x[0]) - 1 for x in p]); FT.append([int(x[1]) - 1 for x in p])
    self.V = np.array(V); self.T = np.array(T); self.F = F; self.FT = FT; self.n = len(V); self.cache = {}
    sk = json.load(open(f'{root}/rigs/default.mhskel')); self.joint = {b: sk['joints'][sk['bones'][b]['head']] for b in sk['bones']}; self.tail = {b: sk['joints'][sk['bones'][b]['tail']] for b in sk['bones']}
    W = np.zeros((self.n, len(BONES))); src = json.load(open(f'{root}/rigs/default_weights.mhw'))['weights']; head = NAMES.index('J_Bip_C_Head')
    for b, l in src.items():
      k = next((i for i, x in enumerate(BONES) if x[2] and re.fullmatch(x[2], b)), head); k = head if b.startswith('eye.') else k
      for i, w in l: W[i, k] += w
    s = W.sum(1); W[s == 0, head] = 1; s = W.sum(1); self.W = W / s[:, None]
  def target(self, name):
    m = re.fullmatch(r'(.*?)(?:\*([\d.]+))?', name); n, k = m[1], float(m[2] or 1)
    if n not in self.cache:
      D = np.zeros((self.n, 3))
      for l in open(f'{self.root}/targets/{n}.target'):
        a = l.split()
        if len(a) == 4 and a[0].isdigit(): D[int(a[0])] = [float(x) for x in a[1:]]
      self.cache[n] = D
    return self.cache[n] * k

def body(d, g):
  """the average young adult of one sex, and what every slider adds (metres, MakeHuman's own pose)"""
  sex = {'f': 'female', 'm': 'male'}[g]; uni = lambda age, m, w: d.target(f'{M}universal-{sex}-{age}-{m}muscle-{w}weight'); eth = {e: d.target(f'{M}{e}-{sex}-young') for e in ('african', 'asian', 'caucasian')}; old = {e: d.target(f'{M}{e}-{sex}-old') for e in eth}; mix = sum(eth.values()) / 3 + sum(d.target(f'expression/units/{e}/mouth-corner-puller') * .11 + d.target(f'expression/units/{e}/eyebrows-left-up') * .16 + d.target(f'expression/units/{e}/eyebrows-right-up') * .16 for e in ('african', 'asian', 'caucasian')) / 3; avg = uni('young', 'average', 'average'); V = d.V + mix + avg
  S = {'b:age': (sum(old.values()) / 3 - sum(eth.values()) / 3 + uni('old', 'average', 'average') - avg, None), 'b:muscle': (uni('young', 'max', 'average') - avg, uni('young', 'min', 'average') - avg), 'b:weight': (uni('young', 'average', 'max') - avg, uni('young', 'average', 'min') - avg)}
  for e, n in (('african', 'afr'), ('asian', 'asi'), ('caucasian', 'eur')): S['f:' + n] = (eth[e] - sum(eth.values()) / 3, None)
  P = f'{M}proportions/{sex}-young-averagemuscle-averageweight-'; S['b:prop'] = (d.target(P + 'idealproportions'), d.target(P + 'uncommonproportions'))
  for k, src in (('b', BODY), ('f', FACE)):
    for n, (a, b) in src.items():
      if n == 'bust' and g == 'm': continue
      S[f'{k}:{n}'] = (sum(d.target(x) for x in a), sum(d.target(x) for x in b))
  mood = {k: sum(sum(d.target(f'expression/units/{e}/{u}') for e in eth) / 3 * w for u, w in l) for k, l in MOOD.items()}
  L = calm(d, V); V = L(V); S = {k: tuple(None if x is None else L(x) for x in v) for k, v in S.items()}
  return V / 10, {k: tuple(None if x is None else x / 10 for x in v) for k, v in S.items()}, {k: v / 10 for k, v in mood.items()}

def calm(d, V):
  """smooths two spots on the chest, so that tight clothes lie flat. The same for every slider: it is linear"""
  near = {}
  for f in d.F:
    if max(f) < 13380:
      for a in f: near.setdefault(a, set()).update(x for x in f if x != a)
  ids = []; up = V[d.joint['upperarm01.L']].mean(0)[1]
  for s in (1, -1): c = [i for i in range(13380) if .5 < V[i, 0] * s < 1.25 and up - 1.6 < V[i, 1] < up - .3 and V[i, 2] > 0]; tip = max(c, key=lambda i: V[i, 2]); ids += [i for i in range(13380) if ((V[i] - V[tip]) ** 2).sum() < .24 ** 2]
  def f(X):
    X = X.copy()
    for _ in range(14): X[ids] = np.array([X[i] * .4 + X[list(near[i])].mean(0) * .6 for i in ids])
    return X
  return f

class Pose:
  """takes points from MakeHuman's pose (arms down) to the T-pose. Turned back by the same bones they are exactly where they were.
  Everything is linear, so deltas go through it like points do"""
  def __init__(self, d, V):
    self.d = d; self.A = self.joints(V); self.R = [np.eye(3) for _ in BONES]
    for s, sg in (('L', 1), ('R', -1)):
      i = {k: NAMES.index(f'J_Bip_{s}_{k}') for k in ('UpperArm', 'LowerArm', 'Hand', 'Middle1')}; to = np.array([sg, 0, 0.])
      for a, b in (('UpperArm', 'LowerArm'), ('LowerArm', 'Hand'), ('Hand', 'Middle1')): self.R[i[a]] = turn(self.A[i[b]] - self.A[i[a]], to)
      for k, n in enumerate(NAMES):
        if re.match(rf'J_Bip_{s}_(Thumb|Index|Middle|Ring|Little)', n): self.R[k] = self.R[i['Hand']]
    W = d.W; L = np.einsum('vb,bij->vij', W, np.array([r.T for r in self.R])); self.L = np.linalg.inv(L)
  def joints(self, V): return np.array([V[self.d.joint[b[1]]].mean(0) for b in BONES])
  def bones(self, J):
    out = J.copy()
    for i, p in enumerate(UP):
      if p >= 0: out[i] = out[p] + self.R[p] @ (J[i] - J[p])
    return out
  def at(self, q, W, V):
    """other points that move with weights W, on the body V"""
    J = self.joints(V); T = self.bones(J); t = J - np.einsum('bji,bj->bi', np.array(self.R), T); L = np.linalg.inv(np.einsum('vb,bij->vij', W, np.array([r.T for r in self.R]))); return np.einsum('vij,vj->vi', L, q - W @ t)
  def __call__(self, V):
    J = self.joints(V); T = self.bones(J); t = J - np.einsum('bji,bj->bi', np.array(self.R), T)   # T-pose -> own pose: x = R^T p + t
    return np.einsum('vij,vj->vi', self.L, V - self.d.W @ t), T
def turn(a, b):
  a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)

def split(F, FT, T, keep=None):
  """triangles with one UV per point: (source point, uv, triangles, source face)"""
  key, src, uv, I, fa = {}, [], [], [], []
  for k, (f, t) in enumerate(zip(F, FT)):
    if keep is not None and k not in keep: continue
    ix = []
    for a, b in zip(f, t):
      if (a, b) not in key: key[a, b] = len(src); src.append(a); uv.append([T[b][0], 1 - T[b][1]])
      ix.append(key[a, b])
    I += [[ix[0], ix[j], ix[j + 1]] for j in range(1, len(ix) - 1)]; fa += [k] * (len(ix) - 2)
  return np.array(src), np.array(uv, np.float32), np.array(I), np.array(fa)
def four(W):
  o = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, o, 1); w /= w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); o[q == 0] = 0; return o.astype(np.uint8), q.astype(np.uint8)
def bag(path, meta, arrays):
  """a small container: length, JSON, arrays; deflated"""
  at, body = {}, b''
  for k, a in arrays.items():
    body += b'\0' * (-len(body) % 4); at[k] = [str(a.dtype), len(body), int(a.size)]; body += np.ascontiguousarray(a).tobytes()
  j = json.dumps({**meta, 'arrays': at}, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(path, 'wb').write(zlib.compress(struct.pack('<I', len(j)) + j + body, 9))
def deltas(D, eps=2e-5):
  """sparse, whole numbers: (points, values, size of one step)"""
  i = np.nonzero(np.abs(D).max(1) > eps)[0]; s = max(np.abs(D).max() / 32000, 1e-9); return i.astype(np.uint16), np.round(D[i] / s).astype(np.int16), float(s)

def read_obj(path):
  V, T, F, FT = [], [], [], []
  for l in open(path):
    a = l.split()
    if not a: continue
    if a[0] == 'v': V.append([float(x) for x in a[1:4]])
    elif a[0] == 'vt': T.append([float(a[1]), float(a[2])])
    elif a[0] == 'f': p = [x.split('/') for x in a[1:]]; F.append([int(x[0]) - 1 for x in p]); FT.append([int(x[1]) - 1 for x in p])
  return np.array(V), np.array(T), F, FT
class Item:
  """a piece of MakeHuman's wardrobe: every point hangs on three points of the body"""
  def __init__(self, folder, obj=None):
    m = [f for f in os.listdir(folder) if f.endswith('.mhclo')][0]; self.scale = {}; on, w, off, gone = [], [], [], set(); mode = None
    for l in open(f'{folder}/{m}'):
      a = l.split()
      if not a or a[0][0] == '#': continue
      if a[0] in ('x_scale', 'y_scale', 'z_scale'): self.scale['xyz'.index(a[0][0])] = (int(a[1]), int(a[2]), float(a[3])); continue
      if a[0] == 'obj_file': obj = obj or a[1]; continue
      if a[0] in ('verts', 'delete_verts', 'weights'): mode = a[0]; continue
      if mode is None and not on and len(a) in (1, 9) and a[0].isdigit(): mode = 'verts'
      if not re.match(r'^-?[\d.]', a[0]): mode = mode if a[0] == '-' else None; continue
      if mode == 'verts':
        if len(a) == 1: on.append([int(a[0])] * 3); w.append([1, 0, 0]); off.append([0, 0, 0])
        else: on.append([int(x) for x in a[:3]]); w.append([float(x) for x in a[3:6]]); off.append([float(x) for x in a[6:9]] if len(a) > 6 else [0, 0, 0])
      elif mode == 'delete_verts':
        a = [x for x in a if x == '-' or x.isdigit()]; k = 0
        while k < len(a):
          if k + 2 < len(a) and a[k + 1] == '-': gone |= set(range(int(a[k]), int(a[k + 2]) + 1)); k += 3
          else: gone.add(int(a[k])); k += 1
    self.on = np.array(on); self.w = np.array(w); self.off = np.array(off); self.gone = gone; _, self.T, self.F, self.FT = read_obj(f'{folder}/{obj}')
  def points(self, V):
    """V: the body in metres; the offsets are in decimetres, scaled with the body"""
    s = np.array([abs(V[self.scale[i][0], i] - V[self.scale[i][1], i]) * 10 / self.scale[i][2] if i in self.scale else 1 for i in range(3)]); return np.einsum('vk,vkj->vj', self.w, V[self.on]) + self.off * s / 10
  def pieces(self):
    """faces by connected piece"""
    up = list(range(len(self.on)))
    def f(i):
      while up[i] != i: up[i] = up[up[i]]; i = up[i]
      return i
    for q in self.F:
      for x in q[1:]: up[f(x)] = f(q[0])
    out = {}
    for k, q in enumerate(self.F): out.setdefault(f(q[0]), []).append(k)
    return sorted(out.values(), key=len, reverse=True)

def make(root, out):
  os.makedirs(out, exist_ok=True); d = Data(root); sets = set(d.group['body']); src, uv, I, _ = split(d.F, d.FT, d.T, sets)
  for g in 'fm':
    V, S, mood = body(d, g); pose = Pose(d, V); P, T = pose(V); low = P[:13380, 1].min(); P[:, 1] -= low; T[:, 1] -= low; arrays = {'P': P.astype(np.float32), 'src': src.astype(np.uint16), 'uv': uv, 'I': I.astype(np.uint16)}; J, W = four(d.W[src]); arrays |= {'J': J, 'W': W}; J, W = four(d.W); arrays |= {'allJ': J, 'allW': W}; meta = {'bones': [[n, UP[i], [round(float(x), 5) for x in T[i]]] for i, n in enumerate(NAMES)], 'sliders': {}, 'moods': {}}
    P0, T0 = pose(V)
    for kind, src2 in (('sliders', {f'{k}{s}': x for k, v in S.items() for s, x in zip('+-', v) if x is not None}), ('moods', mood)):
      for k, D in src2.items():
        p, t = pose(V + D); i, v, s = deltas(p - P0); arrays[f'{k}.i'] = i; arrays[f'{k}.v'] = v; meta[kind][k] = [s, [[round(float(x), 5) for x in r] for r in t - T0]] if kind == 'sliders' and np.abs(t - T0).max() > 1e-5 else [s, None]
    body_v = P[:13380]; face = [NAMES.index('J_Bip_C_Head')]; hd = d.W[:13380, face[0]] > 0.5; H = body_v[hd]; eye = [P[d.joint[f'eye.{s}']].mean(0) for s in 'LR']; front = H[np.abs(H[:, 0]) < 0.004]; tipz = front[front[:, 2].argmax()]
    meta['crown'] = float(body_v[:, 1].max()); meta['eye'] = [float(x) for x in eye[0]]; chin = front[(front[:, 1] < tipz[1] - 0.045) & (front[:, 2] > tipz[2] - 0.05)]; meta['chin'] = [0, float(chin[:, 1].min()), float(chin[:, 2].max())]; meta['nose'] = [float(x) for x in tipz]; meta['headTo'] = float(P[d.joint['head']].mean(0)[1])
    bag(f'{out}/b-{g}.bin', meta, arrays); print(g, len(src), len(I), 'height', meta['crown'], 'eye', meta['eye'], 'chin', meta['chin'], os.path.getsize(f'{out}/b-{g}.bin'))
# ---------- wardrobe ----------
# name: (folder, which connected pieces, cut: keep only the part of the picture it uses)
CLOTHES = {'tee': ('female_casualsuit01', [0]), 'crop': ('female_sportsuit01', [0]), 'blouse': ('female_elegantsuit01', [0]), 'mtee': ('male_casualsuit02', [0]), 'shirt': ('male_casualsuit03', [0]), 'tee2': ('male_casualsuit04', [1]), 'vest': ('male_casualsuit05', [0, 2, 3]), 'long': ('male_casualsuit06', [0]), 'jacket': ('male_elegantsuit01', [0]),
  'jeans': ('female_casualsuit01', [1]), 'shorts': ('female_casualsuit02', [0, 2]), 'skirt': ('female_elegantsuit01', [1]), 'sport': ('female_sportsuit01', [1]), 'mjeans': ('male_casualsuit03', [1]), 'trousers': ('male_elegantsuit01', [1]), 'overalls': ('male_worksuit01', [0, 2, 3, 4, 5]),
  'leather': ('shoes01', [0, 1]), 'sneaker': ('shoes02', [0, 1]), 'dress': ('shoes03', [0, 1, *range(4, 12)]), 'black': ('shoes04', [0, 1]), 'fedora': ('fedora01', None), 'fedora2': ('fedora_cocked', None)}
HAIRS = ['afro01', 'bob01', 'bob02', 'braid01', 'long01', 'ponytail01', 'short01', 'short02', 'short03', 'short04']; BROWS = ['001', '002', '003', '004', '005', '008', '009', '010', '011', '012']; LASHES = ['01', '02', '04']; EYES = ['brown', 'brownlight', 'blue', 'deepblue', 'lightblue', 'bluegreen', 'green', 'grey', 'ice']
# printed logos: folder -> [x0, y0, x1, y1, where clean cloth is, as a shift]
LOGO = {'female_casualsuit01': [(.62, .03, .91, .37, -.47, 0)], 'female_casualsuit02': [(.62, .03, .91, .37, -.47, 0)], 'male_casualsuit02': [(.45, .05, .67, .27, -.42, 0)], 'male_casualsuit04': [(.46, .05, .70, .27, -.43, 0)], 'male_casualsuit06': [(.40, .09, .68, .25, 0, .16), (.17, .07, .33, .18, 0, .14)]}
def picture(folder, name, size):
  import cv2
  f = [x for x in os.listdir(folder) if x.endswith('.png') and name in x]
  if not f: return None
  a = cv2.imread(f'{folder}/{f[0]}', cv2.IMREAD_UNCHANGED); a = cv2.cvtColor(a, cv2.COLOR_GRAY2BGR) if a.ndim == 2 else a
  while max(a.shape[:2]) >= size * 2: a = cv2.resize(a, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
  return a
def webp(path, a, q=86):
  import cv2; cv2.imwrite(path, a, [cv2.IMWRITE_WEBP_QUALITY, q])
def bleed(a):
  """colour under the see-through parts, so that edges do not turn dark"""
  import cv2; m = (a[..., 3] > 200).astype(np.float32); c = a[..., :3].astype(np.float32) * m[..., None]; out = a[..., :3].astype(np.float32); fill = np.zeros_like(out); w = np.zeros_like(m); s = 1
  for k in range(8):
    b = cv2.blur(c, (2 * s + 1,) * 2); n = cv2.blur(m, (2 * s + 1,) * 2); new = (w == 0) & (n > 1e-4); fill[new] = (b / np.maximum(n, 1e-4)[..., None])[new]; w[new] = 1; s *= 2
  low = a[..., 3] <= 200; out[low] = fill[low]; return np.dstack([out.clip(0, 255).astype(np.uint8), a[..., 3]])
def item(d, B, it, faces, name, out, meta={}, box=None, hide=None):
  """write one mesh: per point the body points it hangs on, its place on both bodies, bones; per corner the uv"""
  keep = None if faces is None else set(faces); src, uv, I, _ = split(it.F, it.FT, it.T, keep); u, weld = np.unique(src, return_inverse=True); on = it.on[u]; w = it.w[u]; J, W = four(np.einsum('vk,vkb->vb', w, d.W[on]).clip(0)); a = {'weld': weld.astype(np.uint16), 'uv': uv if box is None else ((uv - box[:2]) / (box[2:] - box[:2])).astype(np.float32), 'I': I.astype(np.uint16), 'on': on.astype(np.uint16), 'w': w.astype(np.float32), 'J': J, 'W': W}
  for g, (V, pose, low) in B.items():
    q = it.points(V)[u]; Wv = np.einsum('vk,vkb->vb', w, d.W[on]).clip(0); Wv /= Wv.sum(1, keepdims=True); p = pose.at(q, Wv, V); p[:, 1] -= low; a['P' + g] = np.round(p * 14000).astype(np.int16)
  if hide is not None and len(hide): a['hide'] = np.array(sorted(hide), np.uint16)
  bag(f'{out}/{name}.bin', meta, a); return uv, len(I)
def wardrobe(mh, assets, out):
  import cv2
  d = Data(mh); B = {}; sets = set(d.group['body']); _, _, I, _ = split(d.F, d.FT, d.T, sets); bsrc, _, _, _ = split(d.F, d.FT, d.T, sets); tri = bsrc[I]
  for g in 'fm': V, _, _ = body(d, g); pose = Pose(d, V); p, _ = pose(V); B[g] = (V, pose, p[:13380, 1].min())
  for n, (folder, which) in CLOTHES.items():
    f = f'{assets}/clothes/{folder}'; it = Item(f); ps = it.pieces(); faces = None if which is None else [x for k in which for x in ps[k]]; own = sorted({v for k in (faces if faces is not None else range(len(it.F))) for v in it.F[k]}); g = 'm' if folder.startswith('male') else 'f'; P = it.points(B[g][0]); mine = np.zeros(len(P), bool); mine[own] = True
    gone = np.zeros(d.n, bool)
    for v in it.gone:
      if v < 13380: gone[v] = mine[((P - B[g][0][v]) ** 2).sum(1).argmin()]
    w = d.W[:13380]; share = lambda r: w[:, [k for k, x in enumerate(NAMES) if re.search(r, x)]].sum(1); low_part = n in ('skirt', 'jeans', 'mjeans', 'shorts', 'sport', 'trousers', 'overalls')   # the body between waist and hem, on both bodies: nothing shows through
    if low_part or n in ('tee', 'crop', 'blouse', 'mtee', 'shirt', 'tee2', 'vest', 'long', 'jacket'):
      for h in 'fm':
        Q = B[h][0][:13380]; S = it.points(B[h][0])[own]; S = S[np.abs(S[:, 0]) < .2]; up = B[h][0][d.joint['upperarm01.L']].mean(0)[1]; inn = share('Leg|Hips|Spine') > .5 if low_part else share('Hips|Spine|Chest') > .6; gone[:13380] |= inn & (Q[:, 1] > S[:, 1].min() + (.03 if low_part else .014)) & (Q[:, 1] < (min(S[:, 1].max(), 9 if n != 'overalls' else up - .17) + .003 if low_part else up - .13))
    hide = np.nonzero(gone[tri].all(1))[0]; src, uv, _, _ = split(it.F, it.FT, it.T, None if faces is None else set(faces)); pic = 'fedora01' if folder.startswith('fedora') else folder; f = f'{assets}/clothes/{pic}'; col = picture(f, 'diffuse', 2048); nor = picture(f, 'normal', 2048); ao = picture(f, '_ao', 2048); h = col.shape[0]
    for x0, y0, x1, y1, sx, sy in LOGO.get(folder, []):
      x0, y0, x1, y1 = [int(v * h) for v in (x0, y0, x1, y1)]; bg = col[..., :3].copy(); sx, sy = int(sx * h), int(sy * h); patch = cv2.GaussianBlur(bg[y0 + sy:y1 + sy, x0 + sx:x1 + sx], (0, 0), 1).astype(np.float32); hh, ww = patch.shape[:2]; m = np.zeros((hh, ww), np.uint8); cv2.ellipse(m, (ww // 2, hh // 2), (int(ww * .46), int(hh * .46)), 0, 0, 360, 255, -1); m = cv2.GaussianBlur(m, (0, 0), ww * .02).astype(np.float32)[..., None] / 255; ring = (m[..., 0] < .02); old = bg[y0:y1, x0:x1].astype(np.float32); want = np.median(old[ring], 0); patch += want - np.median(patch.reshape(-1, 3), 0); far = np.abs(patch - want).max(2) > 26; patch[far] = want; col[y0:y1, x0:x1, :3] = (old * (1 - m) + patch * m).clip(0, 255).astype(np.uint8)
    if ao is not None: k = cv2.resize(ao[..., :3], (h, h)).astype(np.float32) / 255; col = col.copy(); col[..., :3] = (col[..., :3] * (.25 + .75 * k)).clip(0, 255).astype(np.uint8)
    uv = uv - np.floor(uv.min(0)); box = np.array([max(0, uv[:, 0].min() - .008), max(0, uv[:, 1].min() - .008), min(1, uv[:, 0].max() + .008), min(1, uv[:, 1].max() + .008)]); cut = [int(round(v * h)) for v in box]; box = np.array(cut) / h; size = 1024
    def crop(a): a = cv2.resize(a, (h, h)) if a.shape[0] != h else a; a = a[cut[1]:cut[3], cut[0]:cut[2]]; k = min(1, size / max(a.shape[:2])); return cv2.resize(a, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k < 1 else a
    c = crop(col); clear = c.shape[2] == 4 and n in ('jacket',) and (c[..., 3] < 128).mean() > .001; webp(f'{out}/i-{n}.webp', c if clear else c[..., :3], 84)
    if nor is not None: webp(f'{out}/n-{n}.webp', crop(nor)[..., :3], 82)
    _, t = item(d, B, it, faces, f'g-{n}', out, {'nor': nor is not None}, box, hide); print(n, t, 'triangles, hides', len(hide), c.shape)
  for n in HAIRS:
    f = f'{assets}/hair/{n}'; it = Item(f); a = bleed(picture(f, 'diffuse', 1024)); webp(f'{out}/i-{n}.webp', a, 85); _, t = item(d, B, it, None, f'h-{n}', out); print(n, t)
  for n in BROWS: f = f'{assets}/eyebrows/eyebrow{n}'; a = picture(f, 'eyebrow', 512); webp(f'{out}/i-brow{n}.webp', bleed(a), 85); item(d, B, Item(f), None, f'brow{n}', out)
  for n in LASHES: f = f'{assets}/eyelashes/eyelashes{n}'; a = picture(f, 'eyelashes', 512); webp(f'{out}/i-lash{n}.webp', bleed(a), 85); item(d, B, Item(f), None, f'lash{n}', out)
  f = f'{assets}/eyes/high-poly'; it = Item(f); ps = it.pieces(); print('eyes', [(len(p), split(it.F, it.FT, it.T, set(p))[1].min(0), split(it.F, it.FT, it.T, set(p))[1].max(0)) for p in ps]); full = [x for p in ps for x in p if split(it.F, it.FT, it.T, {p[0]})[1][0].min() >= 0 and not (np.array(split(it.F, it.FT, it.T, set(p))[1]).min() > .85)]; item(d, B, it, full, 'eyes', out)
  for n in EYES: a = cv2.imread(f'{assets}/eyes/materials/{n}_eye.png'); webp(f'{out}/i-eye-{n}.webp', cv2.resize(a, (512, 512), interpolation=cv2.INTER_AREA), 90)
  f = f'{assets}/teeth/teeth_base'; _, t = item(d, B, Item(f), None, 'teeth', out); webp(f'{out}/i-teeth.webp', picture(f, 'teeth', 512)[..., :3]); print('teeth', t); f = f'{assets}/tongue/tongue01'; item(d, B, Item(f), None, 'tongue', out); webp(f'{out}/i-tongue.webp', picture(f, 'tongue', 256)[..., :3])
  for g, sex in (('f', 'female'), ('m', 'male')):
    tone = {}
    for a in ('young', 'middleage', 'old'):
      for e in ('african', 'asian', 'caucasian'):
        for k in ('', '2'):
          f = f'{assets}/skins/{a}_{e}_{sex}{k}'
          if os.path.isdir(f): c = picture(f, 'diffuse', 2048)[..., :3]; n = f'{a[0]}{e[:2]}{k}'; webp(f'{out}/i-skin-{g}-{n}.webp', c, 80); h = c.shape[0]; tone[n] = [round(float(v) * 1.04) for v in c[int(h * .25):int(h * .45), int(h * .2):int(h * .36)].reshape(-1, 3).mean(0)[::-1]]
    b = zlib.decompress(open(f'{out}/b-{g}.bin', 'rb').read()); n = struct.unpack('<I', b[:4])[0]; m = {**json.loads(b[4:4 + n]), 'tone': tone}; j = json.dumps(m, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(f'{out}/b-{g}.bin', 'wb').write(zlib.compress(struct.pack('<I', len(j)) + j + b[4 + n:], 9))   # the mean colour of each skin, to tint it
# more CC0 hair, from "hair01_cc0.zip" of the MakeHuman community: only files that say CC0 themselves, or say nothing against it
MORE = {'messy01': 'cortu_short_messy_hair', 'fringe01': 'cortu_straight_bangs', 'cloud01': 'cortu_strawberry_cloud_hair', 'chunk01': 'culturalibre_hair_05', 'layer01': 'faydaen_hair_1', 'blunt01': 'toigo_blunt_bob', 'blunt02': 'toigo_blunt_bob_with_bangs', 'under01': 'toigo_curled_under_bob', 'under02': 'toigo_curled_under_bob_with_bangs', 'inv01': 'toigo_inverted_bob', 'inv02': 'toigo_inverted_bob_with_bangs'}
DEEP = {'ponytail01': .012, 'braid01': .012, 'short01': .011, 'short02': .009, 'short03': .009, 'short04': .012, 'bob01': .006, 'blunt01': .007, 'under01': .007, 'inv01': .007, 'cloud01': .008, 'layer01': .008}   # how far the hairline frays, in metres
def fray(a, it, V, deep, name):
  """a hairline of single hairs in place of the cut edge of the mesh: fine teeth in the see-through part of the picture"""
  import cv2
  from scipy.spatial import cKDTree
  q = it.points(V); H = V[:13380]; skin = cKDTree(H); top = H[:, 1].max(); near = skin.query(q)[0]; count = {}
  for f in it.F:
    for i in range(len(f)): e = tuple(sorted((f[i], f[(i + 1) % len(f)]))); count.setdefault(e, []).append(q[f].mean(0))
  S = np.concatenate([np.concatenate([q[[f[0], f[k], f[k + 1]]].T @ b for b in np.random.default_rng(1).dirichlet([1, 1, 1], 24)]).reshape(-1, 3) for f in it.F for k in range(1, len(f) - 1)]); cover = cKDTree(S)
  def free(i, j, c): m = (q[i] + q[j]) / 2; e = q[j] - q[i]; e /= np.linalg.norm(e) + 1e-9; o = m - c; o -= e * (o @ e); o /= np.linalg.norm(o) + 1e-9; return all(cover.query(m + o * r)[0] > r * .72 for r in (.007, .012))   # no other hair beyond this edge
  rim = [np.linspace(q[i], q[j], 12) for (i, j), n in count.items() if len(n) == 1 and near[i] < .016 and near[j] < .016 and min(q[i][1], q[j][1]) > top - (.085 if name in MORE else .15) and max(q[i][2], q[j][2]) > q[:, 2].mean() - .02 and free(i, j, n[0])]
  if not rim: return a
  R = np.concatenate(rim); tree = cKDTree(R); h, w = a.shape[:2]; far = np.full((h, w), -1.); ang = np.zeros((h, w)); c = np.array([0, top - .11])
  for f, t in zip(it.F, it.FT):
    for k in range(1, len(f) - 1):
      P = q[[f[0], f[k], f[k + 1]]]; T = it.T[[t[0], t[k], t[k + 1]]]; T = np.stack([T[:, 0], 1 - T[:, 1]], 1); T = (T - np.floor(T.mean(0))) * [w, h]
      x0, y0 = np.floor(T.min(0)).astype(int) - 1; x1, y1 = np.ceil(T.max(0)).astype(int) + 1; X, Y = np.meshgrid(np.arange(max(0, x0), min(w, x1 + 1)), np.arange(max(0, y0), min(h, y1 + 1))); A = np.array([[T[0, 0], T[1, 0], T[2, 0]], [T[0, 1], T[1, 1], T[2, 1]], [1, 1, 1]])
      if abs(np.linalg.det(A)) < 1e-6 or not X.size: continue
      b = np.einsum('ij,jyx->iyx', np.linalg.inv(A), np.stack([X + .5, Y + .5, np.ones_like(X)])); m = (b > -.05).all(0); 
      if not m.any(): continue
      if tree.query(P)[0].min() > .06: far[Y[m], X[m]] = 1; continue   # the same spot of the picture is hair elsewhere: it stays
      e, i = tree.query(np.einsum('iy,ij->yj', b[:, m], P)); y, x = Y[m], X[m]; new = e > far[y, x]; far[y[new], x[new]] = e[new]; ang[y[new], x[new]] = np.arctan2(R[i[new], 0], R[i[new], 1] - c[1]) * .09
  m = (far >= 0) & (far < deep * 2); d = far[m]; s = ang[m]; rnd = np.random.default_rng(3)
  def noise(step): n = rnd.random(4096); v = s / step + 2048; k = np.floor(v).astype(int); f = v - k; f = f * f * (3 - 2 * f); return n[k % 4096] * (1 - f) + n[(k + 1) % 4096] * f
  keep = np.clip(1.5 * d / deep - .75 * noise(.0007) - .2 * noise(.004) + .1, 0, 1); al = a[..., 3].astype(np.float32); al[m] *= keep; out = a.copy(); out[..., 3] = al.astype(np.uint8); return out
def hair(mh, assets, more, out):
  """the hair alone, into the unpacked files of real.pack"""
  import cv2
  d = Data(mh); B = {}
  for g in 'fm': V, _, _ = body(d, g); pose = Pose(d, V); p, _ = pose(V); B[g] = (V, pose, p[:13380, 1].min())
  for n in [*HAIRS, *MORE]:
    f = f'{assets}/hair/{n}' if n in HAIRS else f'{more}/hair/{MORE[n]}'; it = Item(f); a = picture(f, re.search(r'^diffuseTexture\s+(\S+)', open([f'{f}/{x}' for x in os.listdir(f) if x.endswith('.mhmat')][0]).read(), re.M)[1] if n in MORE else 'diffuse', 1024)
    if a.shape[2] == 3: a = np.dstack([a, np.full(a.shape[:2], 255, np.uint8)])
    if max(a.shape[:2]) > 1024: a = cv2.resize(a, (1024, 1024), interpolation=cv2.INTER_AREA)
    if DEEP.get(n): a = fray(a, it, B['m' if n.startswith('short') else 'f'][0], DEEP[n], n)
    webp(f'{out}/i-{n}.webp', bleed(a), 85); _, t = item(d, B, it, None, f'h-{n}', out); print(n, t, a.shape)
def layers(mh, out, N=1024):
  """clothes painted on the skin: which part of the body each covers, from its shape. Two colours: cloth (dedee2) and hem (4678d2)"""
  import cv2
  d = Data(mh); src, uv, I, _ = split(d.F, d.FT, d.T, set(d.group['body']))
  for g in 'fm':
    V, _, _ = body(d, g); X = np.zeros((N, N, 3), np.float32); W = np.zeros((N, N, len(NAMES)), np.float32); cov = np.zeros((N, N), bool); low = V[:13380, 1].min(); A = np.dstack([V[src]])[..., 0]; Wv = d.W[src]
    for t in I:
      q = uv[t] * N; x0, y0 = np.floor(q.min(0)).astype(int) - 2; x1, y1 = np.ceil(q.max(0)).astype(int) + 2; x0, y0 = max(0, x0), max(0, y0); D = (q[1, 0] - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (q[1, 1] - q[0, 1])
      if abs(D) < 1e-9: continue
      gx, gy = np.meshgrid(np.arange(x0, min(N, x1)) + .5, np.arange(y0, min(N, y1)) + .5); b = ((gx - q[0, 0]) * (q[2, 1] - q[0, 1]) - (q[2, 0] - q[0, 0]) * (gy - q[0, 1])) / D; c = ((q[1, 0] - q[0, 0]) * (gy - q[0, 1]) - (gx - q[0, 0]) * (q[1, 1] - q[0, 1])) / D; a = 1 - b - c; m = np.minimum(np.minimum(a, b), c); inn = m >= -1e-6; near = (m > -.35) & ~cov[y0:y0 + m.shape[0], x0:x0 + m.shape[1]]; use = inn | near
      ys, xs = np.nonzero(use); B = np.stack([a[use], b[use], c[use]], 1); X[ys + y0, xs + x0] = B @ A[t]; W[ys + y0, xs + x0] = B @ Wv[t]; cov[y0:y0 + m.shape[0], x0:x0 + m.shape[1]] |= inn
    J = {n: V[d.joint[b[1]]].mean(0) for n, b in zip(NAMES, BONES)}; k = lambda *n: W[..., [i for i, x in enumerate(NAMES) if re.search('|'.join(n), x)]].sum(-1); x, y, z = X[..., 0], X[..., 1], X[..., 2]; ax = np.abs(x)
    up, lo, wr, hip, knee, foot, toe, neck = (J['J_Bip_L_' + n] for n in ('UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot', 'ToeBase')) and [J['J_Bip_L_UpperArm'], J['J_Bip_L_LowerArm'], J['J_Bip_L_Hand'], J['J_Bip_L_UpperLeg'], J['J_Bip_L_LowerLeg'], J['J_Bip_L_Foot'], J['J_Bip_L_ToeBase'], J['J_Bip_C_Neck']]
    def along(p, q):   # metres past p towards q, on the arm of this side
      e = (q - p) / np.linalg.norm(q - p); return (ax - p[0]) * e[0] + (y - p[1]) * e[1] + (z - p[2]) * e[2]
    arm = k('Arm$', 'Hand$', 'Thumb', 'Index', 'Middle', 'Ring', 'Little') > .5; hand = k('Hand$', 'Thumb', 'Index', 'Middle', 'Ring', 'Little') > .5; waist = J['J_Bip_C_Chest'][1] - .01; crotch = V[:13380][(np.abs(V[:13380, 0]) < .004) & (V[:13380, 1] > knee[1] + .1)][:, 1].min(); chest = up[1]; far = 9.; wide = up[0] / .1536
    # each value: metres inside the edge (above 0: covered)
    collar = neck[1] - .012 - y - .30 * np.clip(z - neck[2], -.1, .08); sleeve = np.where(arm, np.linalg.norm(lo - up) + np.linalg.norm(wr - lo) - .012 - np.where(along(lo, wr) > 0, np.linalg.norm(lo - up) + along(lo, wr), along(up, lo)), far); low_neck = neck[1] - .075 - y + .55 * np.clip(ax - .055, 0, .10) - .35 * np.clip(z - neck[2], -.15, .05); ankle = y - (foot[1] + .035); top_to = lambda h: y - h; band = lambda h: h - y; leg_line = y - (crotch - .004 + .46 * np.clip(ax - .02, 0, 1) - .055 * np.clip((hip[2] - z) / .05, 0, 1))
    noarm = np.where(arm, up[0] * 0 + .035 - along(up, lo), up[0] + .012 - ax + .15 * (y - up[1]) * -1); head = k('Head') > .5; strap = np.where(y > chest - .02, np.minimum(ax - .052, .118 - ax) * 1.0, far); under = up[1] - .172
    M = {'suit': [collar, sleeve, ankle], 'comp': [collar, sleeve, top_to(waist - .11)], 'leggings': [band(waist - .02), ankle], 'tank': [neck[1] - .105 - y + 3.2 * np.clip(ax - .055 * wide, 0, 1), np.where(arm, -far, .122 * wide + 1.2 * np.clip(chest - .02 - y, 0, 1) - ax), top_to(waist - .11)], 'tights': [band(waist - .025)], 'ankle': [band(foot[1] + .055)], 'knee': [band(knee[1] - .045)], 'thigh': [band(hip[1] - .20)], 'gloves': [np.where(arm, along(lo, wr) - np.linalg.norm(wr - lo) + .03, -far)], 'longgloves': [np.where(arm, along(up, lo) - .19 if g == 'f' else along(up, lo) - .2, -far)],
      'under': [band(waist - .085), leg_line] if g == 'm' else [np.maximum(np.minimum(band(waist - .075), leg_line), np.minimum(np.minimum(top_to(under), np.where(arm, -far, up[0] - .006 - ax)), np.where(y > chest - .055, np.minimum(ax - .058, .086 - ax), np.where(y > chest - .085, .10 - ax, far))))]}
    if g == 'm': M['under'][1] = y - (crotch - .035)
    for n, l in M.items():
      s = np.min(np.stack([np.broadcast_to(v, x.shape) for v in l]), 0); s = np.where(head | (arm & (n in ('leggings', 'under', 'tights', 'ankle', 'knee', 'thigh'))), -far, s); s = np.where(cov | (np.abs(W).sum(-1) > 0), s, -far); e = .0011; al = np.clip(s / e + .5, 0, 1); hem = np.clip((.009 if n in ('under', 'gloves', 'ankle') else .012) - s, 0, .001) / .001 if n != 'suit' or True else 0; col = np.array([222, 222, 226.]) * (1 - hem[..., None]) + np.array([70, 120, 210.]) * hem[..., None]; dark = 1 - .28 * np.clip(1 - np.abs(s - .012) / .0016, 0, 1) - .10 * np.clip(1 - s / .003, 0, 1); col = col * dark[..., None]
      if n == 'tights': al = al * .82
      webp(f'{out}/s-{n}.{g}.webp', np.dstack([col[..., ::-1].clip(0, 255).astype(np.uint8), (al * 255).astype(np.uint8)]), 82)
    print(g, 'layers', len(M), 'crotch', crotch - low)
if __name__ == '__main__':
  if len(sys.argv) == 3: make(*sys.argv[1:]); layers(*sys.argv[1:])
  elif len(sys.argv) == 5: hair(*sys.argv[1:])   # makehuman/data, system assets, hair01, unpacked real.pack
  else: wardrobe(sys.argv[1], sys.argv[3], sys.argv[2])
