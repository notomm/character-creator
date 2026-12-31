// SPDX-FileCopyrightText: 2026 Tommaso Monaco and the Kitchen Suite contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The 3D view: the figure on its floor, the reference pictures and the cameras. It has its own three.js, so nothing here touches Spatula's viewport.
import * as THREE from './three.module.min.js';
import { cur, S, world, setWorld, begin } from './recipe.js';
import { STYLES } from './styles.js';
import { build, buildKey } from './model.js';
import { POSES } from './rig.js';
import { DIRS } from './pixel.js';
import { clamp } from './ui.js';

const YAW = { front: 0, side: Math.PI / 2, back: Math.PI }, FOV = 28, SVG = 'http://www.w3.org/2000/svg';
export function createView(host, on) {
  const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true }), scene = new THREE.Scene(), persp = new THREE.PerspectiveCamera(FOV, 1, 0.01, 100), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 100), refs = new THREE.Group(), ray = new THREE.Raycaster();
  const over = document.createElementNS(SVG, 'svg'), tex = new Map(), C = { yaw: 0.5, pitch: 0.08, dist: 4.6, at: new THREE.Vector3(0, 0.85, 0), snap: null }; let asked = 0, dead = false, picked = null, W = 1, H = 1, model = null, want = '', mood = null, pose = 'relax', time = 0, last = 0, sprite = null;
  gl.setPixelRatio(Math.min(2, devicePixelRatio)); over.classList.add('cc-over'); host.append(gl.domElement, over);
  /** a theme colour as three.js wants it */
  const theme = (name) => { const g = new OffscreenCanvas(1, 1).getContext('2d'); g.fillStyle = getComputedStyle(host).getPropertyValue(name).trim() || 'gray'; g.fillRect(0, 0, 1, 1); const [r, gg, b] = g.getImageData(0, 0, 1, 1).data; return new THREE.Color().setRGB(r / 255, gg / 255, b / 255, THREE.SRGBColorSpace); };
  const grid = new THREE.GridHelper(4, 16, theme('--muted'), theme('--border2')); grid.material.transparent = true; grid.material.opacity = 0.5;
  // the textures already hold their shading: the light only adds a soft, warm shadow side (the two colours add up to white)
  const amb = new THREE.AmbientLight(0xffffff, Math.PI), key0 = new THREE.DirectionalLight(0xffffff, Math.PI); key0.position.set(0.6, 1.4, 2); scene.add(amb, key0, grid, refs);

  // ---------- the light of the realistic style: a soft studio ----------
  let room = null; const sun = new THREE.DirectionalLight(0xfff1e2, 2.5), rim = new THREE.DirectionalLight(0xcfe0ff, 1.1); sun.position.set(1.1, 2.6, 2.2); rim.position.set(-1.6, 2.2, -2.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.006; sun.shadow.radius = 4; Object.assign(sun.shadow.camera, { left: -1.3, right: 1.3, top: 1.4, bottom: -1.4, near: 0.5, far: 8 }); gl.shadowMap.type = THREE.PCFSoftShadowMap;
  function studio(on) {
    if (on === !!sun.parent) return; amb.visible = key0.visible = !on; gl.shadowMap.enabled = on; if (!on) { scene.remove(sun, sun.target, rim); scene.environment = null; return; } scene.add(sun, sun.target, rim);
    if (!room) { const s = new THREE.Scene(), box = (w, h, x, y, z, v) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v * 0.98, v * 0.95), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }, p = new THREE.PMREMGenerator(gl); s.background = new THREE.Color(0.32, 0.33, 0.36); box(6, 5, 4, 3, 5, 3.2); box(4, 6, -6, 2, 2, 1.3); box(9, 9, 0, 7, 0, 1.1); box(5, 5, -1, 3, -7, 1.2); box(14, 14, 0, -5, 0, 0.16); room = p.fromScene(s, 0.03).texture; p.dispose(); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); } scene.environment = room; scene.environmentIntensity = 0.72;
  }

  // ---------- the character ----------
  function drawFigure(c) {
    const file = STYLES[c.style].files[c.base === 'm' ? 1 : 0], key = buildKey(file, c); if (want !== key) { want = key; on.busy(true); build(file, c).then((m) => { if (dead || want !== key) return m.dispose(); if (model) { scene.remove(model.group); model.dispose(); } model = m; bufKey = ''; if (m.kind === 'voxel') m.onbuilt = () => { bufKey = ''; draw(); }; scene.add(model.group); on.busy(false); draw(); }, (e) => { console.error(e); if (!dead) on.busy(false, true); }); }
    if (model && model.kind === STYLES[c.style].kind && model.base.file === file) { model.apply(c); model.express(STYLES[c.style].expressions[mood] || null); const n = POSES[pose].n; model.pose(pose, n > 1 ? time * POSES[pose].fps / n % 1 : 0); }
    const real = model?.kind === 'real'; studio(real); if (real) { sun.target.position.set(0, c.body.height * 0.5, 0); sun.position.set(1.1, c.body.height * 0.5 + 2, 2.4); }
    // facets and blocks need light that shows their sides; the pictures of the full model hold their own shading
    const solid = model?.kind === 'facet' || model?.kind === 'voxel', a = solid ? [0.62, 0.6, 0.66] : [0.85, 0.77, 0.79]; amb.color.setRGB(...a); key0.color.setRGB(1 - a[0], 1 - a[1], 1 - a[2]);
  }

  // ---------- reference pictures ----------
  const planes = [false, true].map((flip) => { const g = new THREE.PlaneGeometry(1, 1); if (flip) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); } return g; });
  function texture(id) { if (tex.has(id)) return tex.get(id); const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; tex.set(id, t); const im = new Image(); im.onload = () => { if (dead) return; t.image = im; t.needsUpdate = true; draw(); }; im.src = S.images[id]; return t; }
  function drawRefs(c) {
    const keep = new Map(refs.children.map((m) => [m.userData.id, m]));
    for (const r of c.refs) { if (!S.images[r.img]) continue; let m = keep.get(r.id); keep.delete(r.id); if (!m) { m = new THREE.Mesh(planes[0], new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); m.userData.id = r.id; refs.add(m); }
      const w = world(c, r), a = YAW[r.view], d = r.over ? 0.6 : -0.6; if (m.material.map !== texture(r.img)) { m.material.map = texture(r.img); m.material.needsUpdate = true; } m.geometry = planes[+r.flip]; m.visible = w.vis; m.material.opacity = w.op; m.material.depthTest = !r.over; m.renderOrder = r.over ? 2 : 1;
      m.position.set(w.x * Math.cos(a) + d * Math.sin(a), w.y, -w.x * Math.sin(a) + d * Math.cos(a)); m.rotation.set(0, a, r.rot * Math.PI / 180, 'YXZ'); m.scale.set(w.h * r.ratio, w.h, 1); }
    for (const m of keep.values()) { m.material.dispose(); refs.remove(m); }
  }
  /** the selected picture, when it can be moved by hand: only seen straight on */
  const live = () => { const c = cur(), r = c.refs.find((x) => x.id === picked), w = r && world(c, r); return r && w.vis && !w.lock && C.snap === r.view && S.images[r.img] ? r : null; };
  const cam = () => (C.snap ? ortho : persp), half = () => C.dist * Math.tan(FOV * Math.PI / 360);
  function drawHandles() {
    const c = cur(), r = c.refs.find((x) => x.id === picked), m = r && refs.children.find((x) => x.userData.id === r.id); over.replaceChildren(); if (!m?.visible || C.snap !== r.view) return; m.updateMatrixWorld();
    const pts = [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]].map(([x, y]) => { const v = new THREE.Vector3(x, y, 0).applyMatrix4(m.matrixWorld).project(cam()); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; });
    const p = document.createElementNS(SVG, 'polygon'); p.setAttribute('points', pts.map((q) => q.join()).join(' ')); over.append(p); if (live()) for (const q of pts) { const o = document.createElementNS(SVG, 'circle'); o.setAttribute('cx', q[0]); o.setAttribute('cy', q[1]); o.setAttribute('r', 6); over.append(o); }
  }

  // ---------- painting: what is under a screen point ----------
  const VERT = (own) => `#include <common>\n#include <skinning_pars_vertex>\nattribute vec3 base; attribute float grown;${own ? ' attribute vec2 puv; attribute float pid;' : ' attribute vec2 spot; uniform float id;'} varying vec4 vA; varying vec4 vB;\nvoid main(){ #include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 mv = modelViewMatrix * vec4(transformed, 1.0); gl_Position = projectionMatrix * mv; vA = vec4(${own ? 'puv, pid' : 'spot, id'} + 1.0, grown); vB = vec4(base, -mv.z); }`.replace('void main(){ ', 'void main(){\n');
  const FRAG = (v) => `varying vec4 vA; varying vec4 vB; void main(){ gl_FragColor = ${v}; }`, probes = new Map(); let target = null, buf = null, bufKey = '', tool = null, solo = null, fig = null;
  const V3 = new THREE.Vector3(); const probeMat = (own, v) => { const k = own + v; if (!probes.has(k)) probes.set(k, new THREE.ShaderMaterial({ vertexShader: VERT(own), fragmentShader: FRAG(v), side: THREE.DoubleSide, uniforms: { id: { value: 0 } }, blending: THREE.NoBlending })); return probes.get(k); };
  /** the model that is painted: the sprite's own model in the pixel style */
  const painted = () => (tool?.hair ? model?.whole?.() : model?.kind === 'pixel' ? model.src : model);
  /** styled hair is shown on the smooth model while a stroke is made and until the low-poly, voxel or pixel version of it is ready */
  const stands = () => model && tool && (model.kind === 'pixel' || (tool.hair && (model.kind === 'facet' || model.kind === 'voxel') && (tool.busy || want !== model.key)));
  /** draw every pixel's place on the body into two pictures of numbers (only when something moved) */
  function look3() {
    const m = painted(), key = [W, H, C.yaw, C.pitch, C.dist, ...C.at.toArray(), C.snap, m.key || '', m.base.rev || 0, JSON.stringify(cur().body) + JSON.stringify(cur().face) + JSON.stringify(cur().opt) + JSON.stringify(cur().adj), solo, pose].join(); if (key === bufKey) return; bufKey = key;
    if (!target || target.width !== W || target.height !== H) { target?.dispose(); target = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); buf = [new Float32Array(W * H * 4), new Float32Array(W * H * 4)]; }
    const s = new THREE.Scene(), home = m.group.parent, list = Object.entries(m.meshes), own = m.kind === 'voxel' && !tool?.hair, keep = list.map(([, o]) => [o.material, o.visible]), c0 = gl.getClearColor(new THREE.Color()), a0 = gl.getClearAlpha(); s.add(m.group); gl.setRenderTarget(target); gl.setClearColor(0, 0);
    const ends = (on) => list.forEach(([, o]) => o.children.forEach((q) => { if (q.name === 'wisps') q.visible = on; })); ends(false); list.forEach(([n, o]) => { if (/^(glasses-lens|shine|line|lash|brow)$/.test(n) || (own && n === 'face')) o.visible = false; }); ['vA', 'vB'].forEach((v, i) => { list.forEach(([, o], q) => { const mat = probeMat(own, v); o.material = own ? mat : (o.userData['p' + v] ||= Object.assign(mat.clone(), { uniforms: { id: { value: q } } })); }); gl.clear(); gl.render(s, cam()); gl.readRenderTargetPixels(target, 0, 0, W, H, buf[i]); });
    ends(true); list.forEach(([, o], i) => { [o.material, o.visible] = keep[i]; }); gl.setRenderTarget(null); gl.setClearColor(c0, a0); home?.add(m.group);
  }
  /** what is under a point: { name (part), u, v, base: [x, y, z] on the unposed body, rate: metres of that body per screen pixel }; null: nothing */
  function probe(x, y) {
    x = Math.floor(x); y = H - 1 - Math.floor(y); if (x < 0 || y < 0 || x >= W || y >= H) return null; const i = (y * W + x) * 4, [A, B] = buf; if (!A[i + 2]) return null; const m = painted(), id = Math.round(A[i + 2] - 1), name = m.kind === 'voxel' && !tool?.hair ? m.names()[id] : Object.keys(m.meshes)[id];
    return { x, y, id, name, u: A[i] - 1, v: A[i + 1] - 1, base: [B[i], B[i + 1], B[i + 2]], rate: (C.snap ? 2 * half() / H : 2 * B[i + 3] * Math.tan(FOV * Math.PI / 360) / H) / (A[i + 3] || 1), cube: m.cube || 0 };
  }
  /** how the body (and the picture) moves per screen pixel around a hit: { right, up: [x, y, z], J: [du/dx, dv/dx, du/dy, dv/dy] } */
  function slope(h) {
    const k = 2, at = (dx, dy) => { const x = h.x + dx, y = h.y + dy, i = (y * W + x) * 4; return x >= 0 && y >= 0 && x < W && y < H && Math.round(buf[0][i + 2] - 1) === h.id ? i : -1; }, o = (h.y * W + h.x) * 4, d = (dx, dy, b, c) => { const p = at(dx * k, dy * k), n = at(-dx * k, -dy * k), f = p >= 0 ? (buf[b][p + c] - buf[b][o + c]) / k : null, g = n >= 0 ? (buf[b][o + c] - buf[b][n + c]) / k : null; return f === null ? g || 0 : g === null ? f : Math.abs(f) < Math.abs(g) ? f : g; };
    return { right: [0, 1, 2].map((c) => d(1, 0, 1, c)), up: [0, 1, 2].map((c) => d(0, 1, 1, c)), J: [d(1, 0, 0, 0), d(1, 0, 0, 1), -d(0, 1, 0, 0), -d(0, 1, 0, 1)] };
  }
  const tools = { probe: (x, y) => { if (!painted()) return null; look3(); return probe(x, y); }, slope, W: () => W, H: () => H, /** the dressed body */ body: () => (model?.whole?.() || model)?.base, /** the smooth model with the hair, up to date */ hair: () => { const m = painted(); if (m && (m !== model || want === model.key)) m.apply(cur()); return m; },
    /** a point in the scene on the screen: x, y, depth */
    project: (p) => { V3.set(p[0], p[1], p[2]).applyMatrix4(cam().matrixWorldInverse); const d = -V3.z; V3.applyMatrix4(cam().projectionMatrix); return [(V3.x + 1) / 2 * W, (1 - V3.y) / 2 * H, d]; },
    /** metres per pixel at a depth, and the directions of the screen */
    metre: (d) => (C.snap ? 2 * half() / H : 2 * d * Math.tan(FOV * Math.PI / 360) / H), axes: () => { const e = cam().matrixWorld.elements; return { right: [e[0], e[1], e[2]], up: [e[4], e[5], e[6]], back: [e[8], e[9], e[10]] }; },
    /** the scene point under a screen point at a depth */
    at: (x, y, d) => { const a = tools.axes(), s = tools.metre(d), o = cam().position, u = (x - W / 2) * s, v = (H / 2 - y) * s; return [0, 1, 2].map((i) => o.getComponent(i) - a.back[i] * d + a.right[i] * u + a.up[i] * v); } };

  // ---------- drawing ----------
  function render() {
    asked = 0; if (dead) return; const c = cur(), w = host.clientWidth, h = host.clientHeight; if (!c || !w || !h) return; if (w !== W || h !== H) { W = w; H = h; gl.setSize(w, h, false); }
    drawFigure(c); drawRefs(c); showFigure(); const k = cam(), t = half(), cp = Math.cos(C.pitch); if (k === persp) persp.aspect = w / h; else Object.assign(ortho, { left: -t * w / h, right: t * w / h, top: t, bottom: -t });
    k.position.set(C.at.x + C.dist * Math.sin(C.yaw) * cp, C.at.y + C.dist * Math.sin(C.pitch), C.at.z + C.dist * Math.cos(C.yaw) * cp); k.lookAt(C.at); k.updateProjectionMatrix(); k.updateMatrixWorld(); gl.render(scene, k); drawSprite(w, h, t); drawHandles(); tool?.overlay?.(over); if (POSES[pose].n > 1) { const now = performance.now(); time += Math.min(0.1, (now - (last || now)) / 1000); last = now; draw(); } else last = 0;
  }
  /** while painting: the sprite's model stands in for the sprite, and one part can be shown alone */
  function showFigure() {
    const m = painted(), swap = !!stands(); if (model && model.kind !== 'pixel') model.group.visible = !(swap && m !== model); if (swap && m && m !== model) m.apply(cur()); if (fig && (!swap || fig !== m?.group)) { if (fig.parent === scene) scene.remove(fig); fig = null; } if (swap && m) { m.pose(pose === 'tpose' ? 'tpose' : 'relax'); if (m.group.parent !== scene) scene.add(m.group); fig = m.group; }
    if (m && m.kind !== 'voxel') for (const [n, o] of Object.entries(m.meshes)) o.visible = !tool || !solo || solo.includes(n);
  }
  /** the pixel style: the sprite in front of the empty floor, turned to the direction the camera looks from */
  function drawSprite(w, h, t) {
    const on = model?.kind === 'pixel'; if (!on) { sprite?.remove(); sprite = null; return; } if (!sprite) { sprite = document.createElement('canvas'); sprite.className = 'cc-sprite'; host.insertBefore(sprite, over); }
    const r = gl.getPixelRatio(), W1 = Math.round(w * r), H1 = Math.round(h * r); if (sprite.width !== W1 || sprite.height !== H1) { sprite.width = W1; sprite.height = H1; } const n = POSES[pose].n, a = ((C.yaw * 180 / Math.PI) % 360 + 360) % 360, d = Object.values(DIRS).reduce((x, y) => { const e = (v) => Math.min(Math.abs(v - a), 360 - Math.abs(v - a)); return e(y) < e(x) ? y : x; }), s = model.sprite(gl, tool ? 'relax' : pose, !tool && n > 1 ? Math.floor(time * POSES[pose].fps) % n : 0, d), F = s.width, m = model.info.crown / (model.crownPx || 1), z = Math.max(1, Math.round(H1 / (2 * t) * m)), g = sprite.getContext('2d');
    g.clearRect(0, 0, W1, H1); g.imageSmoothingEnabled = false; if (tool) { const z2 = Math.max(1, Math.round(H1 * 0.34 / F)); g.drawImage(s, W1 - F * z2 - 8, H1 - F * z2 - 8, F * z2, F * z2); return; } const y0 = H1 / 2 + C.at.y * H1 / (2 * t); g.drawImage(s, Math.round(W1 / 2 - F * z / 2), Math.round(y0 - (F - model.foot) * z), F * z, F * z);
  }
  const draw = () => { if (!asked && !dead) asked = requestAnimationFrame(render); };
  /** 'front' | 'side' | 'back' | 'face' | 'free' */
  function look(v) { const h = cur().body.height, face = v === 'face', s = face ? 'front' : v, top = model?.info.crown || h, chin = model?.info.chin || h * 0.85; C.snap = v === 'free' ? null : s; C.yaw = YAW[s] ?? 0.5; C.pitch = C.snap ? 0 : 0.08; C.at.set(0, face ? (top + chin) / 2 : h / 2, 0); C.dist = face ? (top - chin) * 3.4 : h * 2.7; C.name = v; on.view(v); draw(); }

  // ---------- mouse: drag orbits, right or middle drag moves the view, wheel zooms; a selected picture is dragged and scaled ----------
  const local = (e) => { const b = host.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, metre = () => 2 * half() / H;
  const hit = (e) => { const [x, y] = local(e); ray.setFromCamera(new THREE.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam()); const c = cur(); return ray.intersectObjects(refs.children.filter((m) => m.visible && !world(c, c.refs.find((r) => r.id === m.userData.id)).lock), false)[0]?.object.userData.id; };
  host.onpointerdown = (e) => {
    if (e.button > 2 || e.target.closest('button')) return; if (tool && paintDown(e)) return; e.preventDefault(); host.closest('.cc')?.focus({ preventScroll: true }); host.setPointerCapture(e.pointerId); const c = cur(), r = live(), under = e.button === 0 ? hit(e) : null, [x0, y0] = local(e), corner = e.target.tagName === 'circle'; let moved = false, last = [x0, y0], act = 'orbit';
    if (e.button) act = tool && e.button === 2 ? 'orbit' : 'pan'; else if (r && corner) act = 'scale'; else if (r && under === r.id) act = 'move'; const w0 = r && { ...world(c, r) }, sx = r && (() => { const m = refs.children.find((q) => q.userData.id === r.id), v = m.position.clone().project(cam()); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; })();
    host.onpointermove = (ev) => { const [x, y] = local(ev), dx = x - last[0], dy = y - last[1]; if (!moved && Math.hypot(x - x0, y - y0) < 4) return; if (!moved && (act === 'move' || act === 'scale')) begin(); moved = true; last = [x, y];
      if (act === 'orbit') { if (C.snap) { C.snap = null; C.name = 'free'; on.view('free'); } C.yaw -= dx * 0.008; C.pitch = clamp(C.pitch + dy * 0.008, -1.45, 1.45); }
      if (act === 'pan') { const s = metre(), cy = Math.cos(C.yaw), sy = Math.sin(C.yaw), sp = Math.sin(C.pitch); C.at.x -= dx * s * cy + dy * s * sp * sy; C.at.z += dx * s * sy - dy * s * sp * cy; C.at.y += dy * s * Math.cos(C.pitch); }
      if (act === 'move') { let mx = (x - x0) * metre(), my = (y0 - y) * metre(); if (ev.shiftKey) Math.abs(mx) > Math.abs(my) ? (my = 0) : (mx = 0); setWorld(c, r, { x: clamp(w0.x + mx, -5, 5), y: clamp(w0.y + my, -5, 5) }); on.drag(); }
      if (act === 'scale') { setWorld(c, r, { h: w0.h * Math.hypot(x - sx[0], y - sx[1]) / Math.max(1, Math.hypot(x0 - sx[0], y0 - sx[1])) }); on.drag(); }
      draw(); };
    host.onpointerup = host.onpointercancel = () => { host.onpointermove = tool ? hover : null; host.onpointerup = host.onpointercancel = null; if (!moved && e.button === 0) on.pick(under || null); else if (moved && (act === 'move' || act === 'scale')) on.done(); };
  };
  /** a press on the character paints; beside it, or with Space held, it turns the view */
  function paintDown(e) {
    if (e.button || tool.away?.()) return false; const [x, y] = local(e), hit = tools.probe(x, y); if ((!hit && !tool.near?.(x, y)) || !tool.down(hit, e, x, y)) return false; e.preventDefault(); host.closest('.cc')?.focus({ preventScroll: true }); host.setPointerCapture(e.pointerId);
    host.onpointermove = (ev) => { for (const q of ev.getCoalescedEvents?.().length ? ev.getCoalescedEvents() : [ev]) tool.move(...local(q), q); tool.shown?.(); }; host.onpointerup = host.onpointercancel = () => { host.onpointermove = hover; host.onpointerup = host.onpointercancel = null; tool.up(); }; return true;
  }
  const hover = (e) => { if (tool) tool.hover(...local(e), e); }; host.addEventListener('pointerleave', () => tool?.hover(-1, -1));
  host.oncontextmenu = (e) => { e.preventDefault(); e.stopPropagation(); }; host.addEventListener('wheel', (e) => { e.preventDefault(); C.dist = clamp(C.dist * Math.exp(e.deltaY * 0.0012), 0.2, 30); draw(); }, { passive: false });
  const size = new ResizeObserver(draw); size.observe(host);
  return { draw, look, tools, /** painting: { down, move, up, hover, away }, or null */ use(t) { tool = t; bufKey = ''; host.onpointermove = t ? hover : null; host.classList.toggle('paint', !!t); draw(); }, /** show only these parts */ alone(l) { solo = l; bufKey = ''; showFigure(); draw(); }, get over() { return over; }, get painted() { return painted(); }, get name() { return C.name; }, select(id) { picked = id; draw(); }, get mood() { return mood; }, /** the character as it is now, once it has loaded */ get model() { render(); return want === model?.key ? model : null; }, get gl() { return gl; }, get pose() { return pose; }, act(p) { pose = p; time = 0; last = 0; draw(); }, express(m) { mood = m; draw(); }, forget() { for (const t of tex.values()) t.dispose(); tex.clear(); draw(); },
    close() { dead = true; cancelAnimationFrame(asked); size.disconnect(); for (const t of tex.values()) t.dispose(); for (const g of [...planes, grid.geometry]) g.dispose(); model?.dispose(); grid.material.dispose(); gl.dispose(); gl.forceContextLoss(); host.replaceChildren(); } };
}
