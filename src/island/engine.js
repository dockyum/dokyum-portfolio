// The island landing: the WebGL world and its UI, ported from the approved prototype (hall2 C2, third round).
// Client only. island-landing.tsx imports this module inside an effect and calls mount(root, data); the element ids and
// class names below are the ones that component renders.
// The body keeps the prototype's flat, top-to-bottom order. mount() wraps it so that window listeners, timers, the frame
// loop and every GPU resource are released by dispose(): the listener and timer functions are shadowed for that.
// The body runs as stages: each `await stage(...)` hands the main thread back, moves the loading bar the shell renders
// (#load) and stops for good once the island has been disposed. The first frame waits for no file: surface textures,
// site screens and the sign's web font are fetched in the order they matter and fitted in as they arrive.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { Sky } from 'three/addons/objects/Sky.js';

export function mount(root, data) {
  let dead = false, dirty = true;
  const AC = new AbortController(), undo = [];
  const teardown = () => { if (dead) return; dead = true; AC.abort(); for (const f of undo.splice(0).reverse()) { try { f(); } catch { /* keep releasing the rest */ } } };
  const addEventListener = (type, fn, opts) => window.addEventListener(type, fn, { ...(typeof opts === 'object' ? opts : { capture: !!opts }), signal: AC.signal });
  const requestAnimationFrame = fn => window.requestAnimationFrame(t => { if (!dead) fn(t); });
  const setTimeout = (fn, ms) => window.setTimeout(() => { if (!dead) fn(); }, ms);
  const setInterval = (fn, ms) => { const id = window.setInterval(() => fn(), ms); undo.push(() => window.clearInterval(id)); return id; };
  const fail = m => { if (!root.dataset.error) root.dataset.error = String(m); };   // checks read data-error; the page title is not touched
  addEventListener('error', e => fail(e.message));
  addEventListener('unhandledrejection', e => fail(String(e.reason && e.reason.message || e.reason)));
  const invalidate = () => { dirty = true; };
  const STOP = {};   // thrown at a stage boundary once the island is disposed
  // A message task, not scheduler.yield(): Chrome runs a yield continuation ahead of image load events and of the frame that
  // repaints the loading bar, so with it neither got a turn until the whole build was over (measured: bar and files frozen for 2.4 s).
  const yieldMain = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  const pause = async () => { await yieldMain(); if (dead) throw STOP; };
  // stages in build order: [key, what the loading line says while it runs, share of the build (measured ms on a desktop)]
  const STAGES = [['terrain', '지형을 올리는 중', 120], ['forest', '나무 자리를 잡는 중', 65], ['ground', '땅을 칠하는 중', 225], ['land', '길을 놓는 중', 50], ['sites', '현장을 짓는 중', 60], ['sea', '바다와 하늘을 펴는 중', 50], ['life', '배와 차, 사람을 놓는 중', 30], ['view', '화면을 맞추는 중', 30], ['shaders', '첫 장면을 그리는 중', 400]];
  const STAGE_SUM = STAGES.reduce((s, x) => s + x[2], 0), LOAD0 = 0.4;   // the bar is at LOAD0 when the engine starts: the shell and the engine download filled the part before it
  const loadEl = root.querySelector('#load'), loadStep = loadEl && loadEl.querySelector('.load-step'), loadFiles = loadEl && loadEl.querySelector('.load-files');
  const ASSET = { total: 0, got: 0, done: false }, stageLog = [];
  let stageAt = 0, stageT = performance.now();
  const report = () => { if (!loadEl || dead) return; const done = STAGES.slice(0, stageAt).reduce((s, x) => s + x[2], 0), v = LOAD0 + (1 - LOAD0) * done / STAGE_SUM;
    loadEl.style.setProperty('--load', v.toFixed(3)); loadEl.setAttribute('aria-valuenow', String(Math.round(v * 100)));
    if (loadStep && STAGES[stageAt]) loadStep.textContent = STAGES[stageAt][1]; if (loadFiles && ASSET.total) loadFiles.textContent = `파일 ${ASSET.got}/${ASSET.total}`; };
  // the end of the stage `key`: note how long it took, show the next one, give the main thread back
  const stage = async key => { const t = performance.now(); stageLog.push([key, +(t - stageT).toFixed(1)]); stageAt = STAGES.findIndex(s => s[0] === key) + 1; root.dataset.stage = STAGES[stageAt] ? STAGES[stageAt][0] : 'frame'; report(); await pause(); stageT = performance.now(); };
  undo.push(() => { for (const k of ['stage', 'assets', 'firstFrameMs']) delete root.dataset[k]; });
  root.dataset.assets = 'loading'; root.dataset.stage = STAGES[0][0]; report();
  const build = async () => {


const QS = new URLSearchParams(location.search);
const VIEW = QS.get('view');
const numQ = k => { if (!QS.has(k)) return null; const v = parseFloat(QS.get(k)); return Number.isFinite(v) ? v : null; };
const HOURQ = numQ('hour') === null ? null : Math.min(24, Math.max(0, numQ('hour')));
const INTROQ = numQ('intro') === null ? null : Math.max(0, numQ('intro'));
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const STATIC = !!VIEW || INTROQ !== null;
// quality: ?q=high|low forces a stage; otherwise coarse pointers and small screens start low, and a slow first three seconds drops high to low
const QP = QS.get('q'), QFORCED = QP === 'high' || QP === 'low';
let quality = QFORCED ? QP : (matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 700) ? 'low' : 'high';

/* ---------------------------------------------------------------- utils */
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry(20261216);
const rr = (a, b) => a + (b - a) * rnd();
const pick = a => a[Math.floor(rnd() * a.length)];
function h2(ix, iz) { let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, z) { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = h2(ix, iz), b = h2(ix + 1, iz), c = h2(ix, iz + 1), d = h2(ix + 1, iz + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function fbm(x, z, o) { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x + i * 17.13, z - i * 9.71); n += a; a *= .5; x *= 2.03; z *= 2.03; } return s / n; }

/* ---------------------------------------------------------------- world layout (west -> east = oldest -> newest) */
const EXT = 600, SEG = 384, NV = SEG + 1, CELL = EXT / SEG, ICX = -4;
const CAMPUS = { x: 62, z: -36, rot: 0.04, h: 4.6 };   // Coffeeting + Matching Admin share one campus
const campusAt = (lx, lz) => { const c = Math.cos(CAMPUS.rot), s = Math.sin(CAMPUS.rot); return { x: CAMPUS.x + lx * c + lz * s, z: CAMPUS.z - lx * s + lz * c }; };
const SITES = {
  'sigonggan':         { x: -107,  z: -19,   rot: -0.03, w: 17,   d: 15,   h: 6.6, az: -0.42, top: 7,  dist: 50,  gate: [0, 8, 0, 1], small: 1 },   // two earlier jobs: small sites by the road out of the harbour
  'acloset':           { x: -88,   z: -20,   rot: 0.04,  w: 17,   d: 15,   h: 6.4, az: -0.42, top: 9,  dist: 50,  gate: [0, 8, 0, 1], small: 1 },
  'butlerlee':         { x: -42,   z: 38,    rot: -0.08, w: 40,   d: 32,   h: 4.6, az: -0.50, top: 13, dist: 90,  gate: [0, 16.8, 0, 1], via: [[14, 26.5], [27, 16], [27, -6]] },   // the gate faces the sea; the drive goes round the east wall to the road
  'moum':              { ...campusAt(-68, -2), rot: CAMPUS.rot, w: 42, d: 32, h: CAMPUS.h, az: -0.52, top: 13, dist: 90,  gate: [22, 22.6, 0, 1], lane: 1 },   // Moum became Coffeeting: next door, gates facing across the lane, one way in from the road
  'coffeeting':        { ...campusAt(-23, 2), rot: CAMPUS.rot, w: 44, d: 30, h: CAMPUS.h, az: -0.40, top: 13, dist: 98,  gate: [-23, 18.6, 0, 1] },
  'matching-admin':    { ...campusAt(24, 0),  rot: CAMPUS.rot, w: 46, d: 34, h: CAMPUS.h, az: -0.58, top: 29, dist: 106, gate: [5, 17.8, 0, 1] },
  'snode':             { x: 140,   z: 37,    rot: 0.08,  w: 44,   d: 34,   h: 4.8, az: -0.62, top: 31, dist: 120, gate: [22.8, 4, 1, 0] },
  'aim':               { x: 149,   z: -16,   rot: 0.02,  w: 17,   d: 15,   h: 4.6, az: -0.42, top: 10, dist: 50,  gate: [0, 8, 0, 1], small: 1 },   // the current job: a small site across the road from Snode
  'touchpoint':        { x: 184,   z: -18,   rot: 0.03,  w: 21,   d: 17.5, h: 4.4, az: -0.42, top: 12, dist: 58,  gate: [0, 9.4, 0, 1], lab: 1 },
  'hidden-local':      { x: 196.5, z: 10.5,  rot: -0.04, w: 20,   d: 17,   h: 4.4, az: -0.42, top: 8,  dist: 56,  gate: [0, -9.1, 0, -1], lab: 1 },
  'drone-gesture-dss': { x: 209,   z: -17.5, rot: -0.03, w: 20.5, d: 17,   h: 4.4, az: -0.42, top: 9,  dist: 56,  gate: [0, 9.1, 0, 1], lab: 1 },
  'regression-dss':    { x: 221.5, z: 10,    rot: 0.05,  w: 20,   d: 17,   h: 4.4, az: -0.42, top: 9,  dist: 56,  gate: [0, -9.1, 0, -1], lab: 1 },
};
const ORDER = Object.keys(SITES);
const siteList = Object.values(SITES);
const LABC = { x: 203, z: -4, h: 4.4 };
const QUAY = { x: -186, z: 9.5, rot: 0, w: 100, d: 17, h: 1.9, blend: 12 };
const QY = QUAY.h + 0.35, QZ1 = QUAY.z + QUAY.d / 2;               // quay deck height, south edge
const SIGNX = -185;                                                 // centre of the harbour hill
const BILL = { x: -186, z: -4.2, ry: 0.15, w: 36, h: 11.4, lift: 10.6 };   // highway billboard behind the quay, facing the harbour mouth
const HPAD = { x: -116, z: 23, rot: 0, r: 7.5, w: 17.4, d: 17.4, h: 6.2, blend: 9 };   // helipad on the level ground just inland of the quay, south of the road (w, d: the square of ground levelled for it)
const PADY = HPAD.h + 0.3;                                          // top of the pad
const HILLS = [[-18, -64, 11, 25], [-50, -72, 6, 19], [132, -52, 12, 27], [168, -62, 6, 19], [62, 78, 5, 20], [-104, 46, 8, 21], [240, 24, 4, 15], [10, 66, 5, 18]];
const FIELDS = [[-90, -46, 22, 13, -0.05], [18, 36, 27, 17, 0.1], [100, 56, 20, 13, -0.3], [-97, 21, 13, 11, 0.3]];
function fieldAt(x, z) { for (let k = 0; k < FIELDS.length; k++) { const f = FIELDS[k], dx = x - f[0], dz = z - f[1], c = Math.cos(f[4]), sn = Math.sin(f[4]), lx = dx * c - dz * sn, lz = dx * sn + dz * c; if (Math.abs(lx) < f[2] / 2 && Math.abs(lz) < f[3] / 2) return [k, lx, lz, Math.min(f[2] / 2 - Math.abs(lx), f[3] / 2 - Math.abs(lz))]; } return null; }
const siteLocal = (s, x, z) => { const dx = x - s.x, dz = z - s.z, c = Math.cos(s.rot), sn = Math.sin(s.rot); return [dx * c - dz * sn, dx * sn + dz * c]; };
const siteWorld = (s, lx, lz) => { const c = Math.cos(s.rot), sn = Math.sin(s.rot); return [s.x + lx * c + lz * sn, s.z - lx * sn + lz * c]; };

/* ---------------------------------------------------------------- terrain fields */
const H = new Float32Array(NV * NV), Q = new Float32Array(NV * NV).fill(99), RD = new Float32Array(NV * NV).fill(99), RY = new Float32Array(NV * NV),
  SD = new Float32Array(NV * NV).fill(99), FF = new Float32Array(NV * NV), N1 = new Float32Array(NV * NV), N3 = new Float32Array(NV * NV), SL = new Float32Array(NV * NV);
const gx = i => (i / SEG - 0.5) * EXT;
function samp(F, x, z) { let fx = (x / EXT + 0.5) * SEG, fz = (z / EXT + 0.5) * SEG; fx = clamp(fx, 0, SEG - 0.001); fz = clamp(fz, 0, SEG - 0.001);
  const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, a = j * NV + i; return (F[a] * (1 - tx) + F[a + 1] * tx) * (1 - tz) + (F[a + NV] * (1 - tx) + F[a + NV + 1] * tx) * tz; }
const sampleH = (x, z) => samp(H, x, z);
function stamp(px, pz, R, fn) { const i0 = Math.max(0, Math.floor((px - R) / CELL + SEG / 2)), i1 = Math.min(SEG, Math.ceil((px + R) / CELL + SEG / 2)),
  j0 = Math.max(0, Math.floor((pz - R) / CELL + SEG / 2)), j1 = Math.min(SEG, Math.ceil((pz + R) / CELL + SEG / 2));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(gx(i) - px, gx(j) - pz); if (d <= R) fn(j * NV + i, d); } }
function baseHeight(x, z) {
  // a long capsule with a gently bending centreline
  const zc = 9 * Math.sin((x + 20) * 0.0115), R = 88 + 9 * Math.sin(x * 0.019 + 1.3);
  let e = Math.hypot(Math.max(Math.abs(x - ICX) - 160, 0) / 92, (z - zc) / R);
  e += (fbm(x * 0.0105 + 3.1, z * 0.0105 + 7.7, 4) - 0.5) * 0.44;
  for (const s of siteList) { const dx = x - s.x, dz = z - s.z; e -= (s.lab || s.small ? 0.09 : 0.22) * Math.exp(-(dx * dx + dz * dz) / 2600); }
  e -= 0.36 * Math.exp(-(((x - SIGNX) / 64) ** 2 + ((z + 34) / 36) ** 2));      // keep the west end broad for the title hill
  e += 1.25 * Math.exp(-(((x + 188) / 50) ** 2 + ((z - 66) / 38) ** 2));        // the harbour bay bites into the south-west shore
  const t = 1 - e; let h;
  if (t > 0) { const k = 5 + 8 * vnoise(x * 0.02 + 9, z * 0.02 + 4); h = 4.8 * (1 - Math.exp(-t * k)); } else h = -14 * (1 - Math.exp(t * 3.2));
  const land = sstep(0, 0.14, t), land2 = sstep(-0.03, 0.22, t);
  h += land * ((fbm(x * 0.021 + 1.7, z * 0.021 + 8.2, 4) - 0.5) * 7 + (fbm(x * 0.075, z * 0.075, 2) - 0.5) * 1.2);
  let hill = 0; for (const [hx, hz, A, sg] of HILLS) { const dx = x - hx, dz = z - hz; hill += A * Math.exp(-(dx * dx + dz * dz) / (sg * sg)); }
  h += land2 * hill * (0.6 + 0.6 * fbm(x * 0.03 + 20, z * 0.03 + 31, 3));
  h += land2 * 17 * Math.exp(-(((z + 45) / 27) ** 2)) * sstep(-272, -246, x) * sstep(-104, -130, x) * (0.72 + 0.56 * fbm(x * 0.022 + 5, z * 0.022 + 2, 3));   // wooded ridge behind the harbour
  return h;
}
// river (north shore -> south shore between Butlerlee and Moum) and a pond with its outlet
const curve = (pts, closed) => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])), closed, 'centripetal');
const riverPts = [[-34, -150], [-38, -112], [-45, -84], [-48, -58], [-54, -32], [-61, -12], [-66, 1], [-72, 18], [-80, 36], [-84, 56], [-80, 80], [-86, 110], [-84, 150]];
const POND = [62, 50];
{ const rs = curve(riverPts, false).getSpacedPoints(320);
  rs.forEach((p, k) => { const s = k / 320, w = 3.4 + 0.9 * Math.sin(s * 31) + 7 * sstep(.8, 1, s) + 7 * sstep(.2, 0, s);
    stamp(p.x, p.z, w + 16, (a, d) => { if (d - w < Q[a]) Q[a] = d - w; }); });
  curve([POND, [67, 70], [63, 92], [68, 118], [66, 150]], false).getSpacedPoints(120).forEach((p, k) => { const w = 2.0 + 5 * sstep(.6, 1, k / 120);
    stamp(p.x, p.z, w + 16, (a, d) => { if (d - w < Q[a]) Q[a] = d - w; }); });
  stamp(POND[0], POND[1], 30, (a, d) => { const i = a % NV, j = (a / NV) | 0, ang = Math.atan2(gx(j) - POND[1], gx(i) - POND[0]); const w = 10.5 + 2.2 * Math.sin(ang * 3 + 1) + 1.2 * Math.sin(ang * 5); if (d - w < Q[a]) Q[a] = d - w; });
}
const FLATS = [...siteList, QUAY, HPAD];
for (let j = 0; j < NV; j++) { if (j && j % 64 === 0) await pause(); for (let i = 0; i < NV; i++) {
  const a = j * NV + i, x = gx(i), z = gx(j); let h = baseHeight(x, z), sd = 99;
  for (const s of FLATS) { const [lx, lz] = siteLocal(s, x, z); const d = Math.hypot(Math.max(Math.abs(lx) - s.w / 2, 0), Math.max(Math.abs(lz) - s.d / 2, 0)); if (d < sd) sd = d; h = lerp(h, s.h, sstep(s.blend || 18, 3, d)); }
  SD[a] = sd;
  const basin = sstep(QZ1 + 0.2, QZ1 + 2.6, z) * sstep(-240, -236, x) * sstep(-132, -136, x) * sstep(84, 66, z);   // dredged harbour basin
  if (basin > 0) h = lerp(h, Math.min(h, -5.4), basin);
  const carve = sstep(13, 0.5, Q[a]); h = Math.min(h, lerp(h, -2.6, carve));
  H[a] = h;
  FF[a] = fbm(x * 0.0165 + 11, z * 0.0165 + 5, 3) + 0.13 * sstep(8, 17, h);
  N1[a] = fbm(x * 0.012 + 40, z * 0.012 + 3, 3); N3[a] = fbm(x * 0.024 + 50, z * 0.024 + 80, 2);
} }
// breakwaters: a rubble mound just under the surface (the rocks themselves are built later)
const BW1 = curve([[-239, 17], [-245, 40], [-242, 62], [-228, 79], [-205, 86]], false).getSpacedPoints(66);
const BW2 = curve([[-133, 19], [-130, 38], [-135, 55], [-146, 66]], false).getSpacedPoints(32);
for (const p of [...BW1, ...BW2]) stamp(p.x, p.z, 9, (a, d) => { H[a] = Math.max(H[a], lerp(-0.45, -6, sstep(2.5, 9, d))); });
const LH = [BW1[66].x + 1.5, BW1[66].z + 0.5];
// roads: one spine from the quay to the lab village, short feeders to every gate
const spinePts = [[-136.5, 9.5], [-120, 6], [-102, -2], [-88, -5], [-66, -2], [-44, 4], [-18, 5], [10, 1], [40, -5], [72, -7], [100, -6], [124, -1], [148, 3], [166, 0], [178, -3.6], [200, -3.6], [228, -3.6]];
const roads = [];
function addRoad(pts, closed, width) { const c = curve(pts, closed), len = c.getLength(), n = Math.max(2, Math.ceil(len)); let s = c.getSpacedPoints(n).map(p => ({ x: p.x, z: p.z, y: 0 })); if (closed) s.pop();
  const r = { s, closed, width }; roads.push(r); return r; }
const spine = addRoad(spinePts, false, 3.5);
const nearestSpine = (x, z) => { let b = null, bd = 1e9; for (const p of spine.s) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = p; } } return b; };
for (const s of siteList) { const [glx, glz, nx, nz] = s.gate; const g0 = siteWorld(s, glx - nx * 1.2, glz - nz * 1.2), g1 = siteWorld(s, glx + nx * 5, glz + nz * 5);
  if (s.lab || s.small) { const rp = nearestSpine(g0[0], g0[1]); addRoad([g0, [rp.x, rp.z]], false, 2.2); continue; }
  if (s.lane) continue;   // shares its neighbour's way in
  const via = (s.via || []).map(([lx, lz]) => siteWorld(s, lx, lz)), e = via.length ? via[via.length - 1] : g1;
  const rp = nearestSpine(e[0], e[1]), mid = [lerp(e[0], rp.x, 0.5) + (rp.z - e[1]) * 0.12, lerp(e[1], rp.z, 0.5) - (rp.x - e[0]) * 0.12];
  addRoad(Math.hypot(rp.x - e[0], rp.z - e[1]) > 8 ? [g0, g1, ...via, mid, [rp.x, rp.z]] : [g0, g1, ...via, [rp.x, rp.z]], false, 2.7); }
{ const rp = nearestSpine(HPAD.x, HPAD.z), l = Math.hypot(rp.x - HPAD.x, rp.z - HPAD.z), k = (HPAD.r + 0.6) / l; addRoad([[lerp(HPAD.x, rp.x, k), lerp(HPAD.z, rp.z, k)], [rp.x, rp.z]], false, 2.2); }   // access track to the helipad
const EXCL = [[229, -3.6, 7], [166.5, -6.5, 10.5], [63, -10.5, 10]];
const FARMS = [];
for (const f of FIELDS) { for (const [ox, oz] of [[f[2] / 2 + 5, 0], [-f[2] / 2 - 5, 0], [0, f[3] / 2 + 5], [0, -f[3] / 2 - 5]]) { const c = Math.cos(f[4]), sn = Math.sin(f[4]), x = f[0] + ox * c + oz * sn, z = f[1] - ox * sn + oz * c;
    if (samp(H, x, z) > 2.6 && samp(Q, x, z) > 9 && samp(SD, x, z) > 13 && !fieldAt(x, z) && roads.every(r => r.s.every(p => Math.hypot(p.x - x, p.z - z) > 8))) { let flat = true; for (const [a, b] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) if (Math.abs(samp(H, x + a, z + b) - samp(H, x, z)) > 1.1) flat = false; if (flat) { FARMS.push([x, z, f[4] + (ox ? Math.PI / 2 : 0)]); EXCL.push([x, z, 7.5]); break; } } } }
for (const r of roads) { const n = r.s.length;
  let ys = r.s.map(p => { const q = samp(Q, p.x, p.z), h = samp(H, p.x, p.z); return Math.max(q < 4 ? 3.1 : 1.7, h); });
  for (let pass = 0; pass < 3; pass++) { const o = ys.slice(); for (let i = 0; i < n; i++) { let a = 0, c = 0; for (let k = -9; k <= 9; k++) { let m = i + k; if (r.closed) m = (m + n) % n; else m = clamp(m, 0, n - 1); a += o[m]; c++; } ys[i] = a / c; } }
  r.s.forEach((p, i) => { p.y = ys[i]; stamp(p.x, p.z, 10, (a, d) => { if (d < RD[a]) { RD[a] = d; RY[a] = p.y; } }); }); }
for (let a = 0; a < NV * NV; a++) { if (RD[a] < 10) { const w = sstep(10, 3.4, RD[a]) * sstep(0.5, 4.5, Q[a]) * (SD[a] <= 0 ? 0 : 1); H[a] = lerp(H[a], RY[a], w); } }
for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) { const a = j * NV + i, i0 = Math.max(0, i - 1), i1 = Math.min(SEG, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(SEG, j + 1);
  SL[a] = Math.hypot((H[j * NV + i1] - H[j * NV + i0]) / ((i1 - i0) * CELL), (H[j1 * NV + i] - H[j0 * NV + i]) / ((j1 - j0) * CELL)); }
await stage('terrain');

/* ---------------------------------------------------------------- renderer / scene */
const canvas = root.querySelector('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
undo.push(() => { renderer.dispose(); renderer.forceContextLoss(); });   // registered first, so it runs last
const pixelRatio = () => Math.min(devicePixelRatio || 1, quality === 'low' ? 1.5 : 2);
renderer.setPixelRatio(pixelRatio());
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.info.autoReset = false;   // one frame = shadow pass + scene + every post pass

// haze: the fog colour is the sky itself (a small cube capture of the sky shader), applied in linear light before tone mapping,
// with an exponential height term on top of the distance term
const v3 = () => ({ value: new THREE.Vector3() });
const HZ = { hzCube: { value: null }, hzDens: { value: 0.0012 }, hzSun: { value: new THREE.Vector3(0, 1, 0) }, hzCool: v3(), hzWarm: v3(), hzGlow: v3(), skyLow: v3(), skyZen: v3(), hzDisc: v3() };
const HAZE = /* glsl */`
uniform samplerCube hzCube; uniform float hzDens;
vec3 hazeCol(vec3 d){ return textureCube(hzCube, normalize(vec3(d.x, 0.05 + 0.35*max(d.y, 0.0), d.z)), 1.5).rgb; }`;
{ const keep = {}; for (const k of ['fog_pars_vertex', 'fog_vertex', 'fog_pars_fragment', 'fog_fragment', 'tonemapping_fragment']) keep[k] = THREE.ShaderChunk[k]; undo.push(() => Object.assign(THREE.ShaderChunk, keep)); }   // the chunks are shared by every renderer on the page: put them back on dispose
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogDir;\n#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vFogDir = mvPosition.xyz * mat3(viewMatrix);\n#endif`;
THREE.ShaderChunk.fog_pars_fragment = HAZE + `\n#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying float vFogDepth; varying vec3 vFogDir;\n#endif`;
THREE.ShaderChunk.fog_fragment = '';
THREE.ShaderChunk.tonemapping_fragment = `#ifdef USE_FOG
 { float fgD = length(vFogDir); vec3 fgDir = vFogDir / max(fgD, 1e-4);
   float fg1 = exp(-max(vFogDepth - fogNear, 0.0) / (fogFar * 2.2));
   float fgO = fgDir.y * fgD * 0.022;
   float fgH = exp(-max(cameraPosition.y, 0.0) * 0.022) * fgD * (abs(fgO) > 1e-3 ? (1.0 - exp(-fgO)) / fgO : 1.0);
   gl_FragColor.rgb = mix(hazeCol(fgDir) * 0.8, gl_FragColor.rgb, fg1 * exp(-hzDens * fgH)); }
#endif
` + THREE.ShaderChunk.tonemapping_fragment;
// every material gets the haze uniforms; a material with its own shader edits also needs its own program key
const hook = (m, key, fn) => { m.userData.hz = 1; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, HZ); if (fn) fn(sh); }; m.customProgramCacheKey = () => key; return m; };
const must = (s, a, b) => { if (!s.includes(a)) throw new Error('shader patch missed: ' + a.slice(0, 40)); return s.replace(a, b); };

const scene = new THREE.Scene();
undo.push(() => { const seen = new Set(), drop = t => { if (t && t.isTexture && !seen.has(t)) { seen.add(t); t.dispose(); } };
  scene.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { for (const k in m) drop(m[k]); if (m.uniforms) for (const k in m.uniforms) drop(m.uniforms[k].value); m.dispose(); } }); });
scene.fog = new THREE.Fog(0xedcfb4, 200, 1200);
const FOV = 35;
const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 4, 24000);
const hemi = new THREE.HemisphereLight(0xb6c9f0, 0x9a8460, 1.3); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffbe82, 4.7); sun.castShadow = true; sun.shadow.mapSize.setScalar(quality === 'high' ? 4096 : 2048);
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.45; sun.shadow.camera.near = 1; sun.shadow.camera.far = 1500; scene.add(sun, sun.target);
const LDIR = new THREE.Vector3(-0.86, 0.37, -0.36).normalize();   // direction towards the light that casts shadows (sun, or moon at night)

/* ---------------------------------------------------------------- time of day */
const hx = s => [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];
const KEY = (h, o) => { const r = { h }; for (const k in o) r[k] = typeof o[k] === 'string' ? hx(o[k]) : o[k]; return r; };
const NIGHT = { sun: '#a9c0ee', sunI: 1.75, hs: '#6a7fbc', hg: '#2b3350', hI: 1.0, cool: '#141c36', warm: '#1b2646', glow: '#2b3962', low: '#17223f', zen: '#060a1a', disc: '#5f76b0', cA: '#1a2340', cB: '#2c3860', sea: [0.17, 0.24, 0.40], seaW: 0, glint: '#bcd0ff', glintK: 0.34, night: 1, win: [1.8, 1.62, 1.32] };
const DAYA = { sun: '#fff0dc', sunI: 4.3, hs: '#bcd4f6', hg: '#8f8c72', hI: 1.38, cool: '#cddbea', warm: '#e2e7ea', glow: '#f4efe4', low: '#b6d2ee', zen: '#4583d2', disc: '#fff0d0', cA: '#f1f4f7', cB: '#ffffff', sea: [1, 1, 1], seaW: 0.1, glint: '#fff6e4', glintK: 0.8, night: 0, win: [0.5, 0.62, 0.9] };
const ENVK = [
  KEY(0, NIGHT), KEY(4.3, NIGHT),
  KEY(5.3, { sun: '#ff9a7a', sunI: 0, hs: '#7c7aaa', hg: '#3a3440', hI: 0.82, cool: '#4a5080', warm: '#c8808c', glow: '#f09a70', low: '#8a7fa8', zen: '#1a2752', disc: '#ff8a60', cA: '#6a6088', cB: '#e89090', sea: [0.5, 0.5, 0.62], seaW: 0.3, glint: '#ffb0a0', glintK: 0.4, night: 0.45, win: [1.6, 1.5, 1.3] }),
  KEY(6.3, { sun: '#ffac84', sunI: 3.3, hs: '#c8b8dc', hg: '#8c7868', hI: 1.15, cool: '#c8bcd6', warm: '#f4bcae', glow: '#ffae78', low: '#e6c4cc', zen: '#6a8ccc', disc: '#ff9a66', cA: '#eab8c4', cB: '#ffc6a0', sea: [1.0, 0.93, 0.98], seaW: 0.7, glint: '#ffb894', glintK: 1, night: 0, win: [1.3, 1.25, 1.15] }),
  KEY(8, DAYA),
  KEY(12.5, { sun: '#fffaf2', sunI: 4.5, hs: '#c0d9ff', hg: '#92917c', hI: 1.45, cool: '#cfe0ee', warm: '#dbe7f0', glow: '#eef2f4', low: '#a9cdf0', zen: '#3a7ad0', disc: '#fff8e8', cA: '#f4f6f8', cB: '#ffffff', sea: [1, 1.02, 1.04], seaW: 0, glint: '#ffffff', glintK: 0.7, night: 0, win: [0.46, 0.6, 0.92] }),
  KEY(16, { ...DAYA, sun: '#ffeed2', cool: '#cfd9e4', warm: '#eae6de', glow: '#f8ecd6', seaW: 0.2 }),
  KEY(17.6, { sun: '#ffbe82', sunI: 4.7, hs: '#b6c9f0', hg: '#9a8460', hI: 1.3, cool: [0.800, 0.796, 0.820], warm: [0.930, 0.812, 0.706], glow: [1.0, 0.800, 0.560], low: [0.815, 0.830, 0.862], zen: [0.405, 0.560, 0.770], disc: [1.0, 0.56, 0.24], cA: [0.965, 0.840, 0.760], cB: [1.0, 0.860, 0.660], sea: [1, 1, 1], seaW: 0.75, glint: [1.0, 0.70, 0.41], glintK: 1, night: 0, win: [1.35, 1.35, 1.35] }),
  KEY(18.5, { sun: '#ff9c62', sunI: 3.7, hs: '#aca8d8', hg: '#8a6a54', hI: 1.1, cool: '#b4a6c4', warm: '#f2a67c', glow: '#ff8c4c', low: '#d4a6aa', zen: '#40589a', disc: '#ff7838', cA: '#d89090', cB: '#ffae74', sea: [0.95, 0.88, 0.92], seaW: 0.95, glint: '#ff9a5a', glintK: 1.1, night: 0.05, win: [1.5, 1.45, 1.3] }),
  KEY(19.3, { sun: '#ff8a5a', sunI: 0, hs: '#6c6ea0', hg: '#30303e', hI: 0.8, cool: '#3c446e', warm: '#a8687a', glow: '#d87a54', low: '#565a8c', zen: '#101a3c', disc: '#e06a40', cA: '#4a4a70', cB: '#b87078', sea: [0.42, 0.44, 0.58], seaW: 0.35, glint: '#ff9a7a', glintK: 0.4, night: 0.6, win: [1.7, 1.55, 1.3] }),
  KEY(20, NIGHT), KEY(24, NIGHT)];
function envAt(h) { let i = 0; while (i < ENVK.length - 2 && h >= ENVK[i + 1].h) i++; const a = ENVK[i], b = ENVK[i + 1], t = sstep(a.h, b.h, h), o = {};
  for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, n) => lerp(v, b[k][n], t)) : lerp(a[k], b[k], t); return o; }
const DAY0 = 5.4, DAY1 = 19.2;
function bodyDirs(h) {   // sun rises in the east-north-east (+x), passes the south (+z) and sets west-north-west; the moon stays in the northern sky
  const a = Math.PI * (h - DAY0) / (DAY1 - DAY0), sa = Math.sin(a), el = THREE.MathUtils.degToRad(58) * Math.sign(sa) * Math.pow(Math.abs(sa), 0.8);
  const hl = Math.hypot(Math.cos(a), 0.9 * sa - 0.42) || 1, hxx = Math.cos(a) / hl, hzz = (0.9 * sa - 0.42) / hl;
  const sunD = new THREE.Vector3(hxx * Math.cos(el), Math.sin(el), hzz * Math.cos(el));
  const nt = (((h - 19.3) % 24) + 24) % 24 / 10, ma = lerp(0.62, -0.62, clamp(nt, 0, 1)), me = THREE.MathUtils.degToRad(34);
  const moonD = new THREE.Vector3(Math.sin(ma) * Math.cos(me), Math.sin(me), -Math.cos(ma) * Math.cos(me));
  return { sunD, moonD, isNight: h < 5.3 || h >= 19.3 };
}

/* ---------------------------------------------------------------- terrain mesh + baked ground */
const trees = [];   // {x,z,r}
async function bakeGround(TS) {
  const data = new Uint8Array(TS * TS * 4), sc = SEG / (TS - 1);
  const FCOL = [[[150, 168, 84], [176, 150, 104], [196, 184, 110]], [[206, 184, 112], [170, 146, 100], [150, 168, 84]], [[120, 150, 74], [172, 148, 102], [200, 180, 108]]];
  const LIGHT = [178, 181, 100], MID = [133, 152, 80], DARK = [86, 108, 60], DRY = [198, 177, 110], EARTH = [170, 141, 100], ROCK = [134, 140, 108], SAND = [226, 206, 163], WET = [180, 160, 122], SEAB = [112, 158, 150], SHLD = [190, 164, 122];
  for (let py = 0; py < TS; py++) {
    if (py && py % 256 === 0) await pause();
    const fz = py * sc, j0 = Math.min(SEG - 1, fz | 0), tz = fz - j0, r0 = j0 * NV;
    for (let px = 0; px < TS; px++) {
      const fx = px * sc, i0 = Math.min(SEG - 1, fx | 0), tx = fx - i0, a = r0 + i0, b = a + 1, c = a + NV, d = c + 1;
      const w0 = (1 - tx) * (1 - tz), w1 = tx * (1 - tz), w2 = (1 - tx) * tz, w3 = tx * tz;
      const h = H[a] * w0 + H[b] * w1 + H[c] * w2 + H[d] * w3, sl = SL[a] * w0 + SL[b] * w1 + SL[c] * w2 + SL[d] * w3,
        rd = RD[a] * w0 + RD[b] * w1 + RD[c] * w2 + RD[d] * w3, q = Q[a] * w0 + Q[b] * w1 + Q[c] * w2 + Q[d] * w3, sd = SD[a] * w0 + SD[b] * w1 + SD[c] * w2 + SD[d] * w3,
        ff = FF[a] * w0 + FF[b] * w1 + FF[c] * w2 + FF[d] * w3, n1 = N1[a] * w0 + N1[b] * w1 + N1[c] * w2 + N1[d] * w3, n3 = N3[a] * w0 + N3[b] * w1 + N3[c] * w2 + N3[d] * w3;
      const n2 = vnoise(px * 0.043, py * 0.043) * 0.6 + vnoise(px * 0.19 + 7, py * 0.19 + 3) * 0.4, gr = h2(px, py);
      let t = sstep(0.38, 0.62, n1 + (n2 - 0.5) * 0.12), r = lerp(MID[0], LIGHT[0], t), g = lerp(MID[1], LIGHT[1], t), bl = lerp(MID[2], LIGHT[2], t);
      const forest = sstep(0.45, 0.58, ff);
      t = sstep(0.5, 0.7, n3) * 0.6 * (1 - forest); r = lerp(r, DRY[0], t); g = lerp(g, DRY[1], t); bl = lerp(bl, DRY[2], t);
      t = forest * 0.72; r = lerp(r, DARK[0], t); g = lerp(g, DARK[1], t); bl = lerp(bl, DARK[2], t);
      t = sstep(7, 20, h) * 0.16 * (1 - forest); r = lerp(r, DRY[0], t); g = lerp(g, DRY[1], t); bl = lerp(bl, DRY[2], t);
      t = sstep(0.86, 1.3, sl + n2 * 0.34) * (h > 1.5 ? 1 : 0); r = lerp(r, ROCK[0], t); g = lerp(g, ROCK[1], t); bl = lerp(bl, ROCK[2], t);
      if (h > 2.3 && rd > 4.6 && sd > 7 && q > 5 && sl < 0.35) { const wx = (px / (TS - 1) - 0.5) * EXT, wz = (py / (TS - 1) - 0.5) * EXT, fd = fieldAt(wx, wz);
        if (fd) { const pal = FCOL[fd[0] % FCOL.length], per = 2.3, ph = ((fd[2] / per) % 1 + 1) % 1, row = Math.floor(fd[2] / per), st = sstep(0.0, 0.16, ph) * sstep(0.62, 0.46, ph), cA = pal[row % 5 === 4 ? 2 : 0], cB = pal[1];
          const e = sstep(0, 1.2, fd[3]) * 0.92; r = lerp(r, lerp(cB[0], cA[0], st), e); g = lerp(g, lerp(cB[1], cA[1], st), e); bl = lerp(bl, lerp(cB[2], cA[2], st), e); } }
      t = sstep(3.8, 1.5, rd) * 0.6; r = lerp(r, SHLD[0], t); g = lerp(g, SHLD[1], t); bl = lerp(bl, SHLD[2], t);
      t = sstep(5, 0.5, sd) * 0.7; r = lerp(r, EARTH[0], t); g = lerp(g, EARTH[1], t); bl = lerp(bl, EARTH[2], t);
      t = sstep(2.0, 1.0, h + (n2 - 0.5) * 1.1); r = lerp(r, SAND[0], t); g = lerp(g, SAND[1], t); bl = lerp(bl, SAND[2], t);
      t = sstep(0.5, -0.1, h); r = lerp(r, WET[0], t); g = lerp(g, WET[1], t); bl = lerp(bl, WET[2], t);
      t = sstep(-0.3, -4, h) * 0.85; r = lerp(r, SEAB[0], t); g = lerp(g, SEAB[1], t); bl = lerp(bl, SEAB[2], t);
      const k = 0.9 + 0.2 * n2 + (gr - 0.5) * 0.06, o = (py * TS + px) * 4;
      data[o] = clamp(r * k, 0, 255); data[o + 1] = clamp(g * k, 0, 255); data[o + 2] = clamp(bl * k, 0, 255); data[o + 3] = 255;
    }
  }
  // soft contact shade under every tree
  const u = (TS - 1) / EXT;
  for (const tr of trees) { const cx = (tr.x + EXT / 2) * u, cy = (tr.z + EXT / 2) * u, R = tr.r * 1.25 * u, x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(TS - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(TS - 1, Math.ceil(cy + R));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const dd = Math.hypot(x - cx, y - cy) / R; if (dd < 1) { const k = 1 - 0.3 * (1 - dd * dd), o = (y * TS + x) * 4; data[o] *= k; data[o + 1] *= k; data[o + 2] *= k * 1.03; } } }
  const tex = new THREE.DataTexture(data, TS, TS, THREE.RGBAFormat); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); tex.needsUpdate = true; return tex;
}
function detailTexture() { const S = 256, d = new Uint8Array(S * S * 4), P = 64, tn = (x, y, p) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = (a, b) => h2(((a % p) + p) % p, ((b % p) + p) % p + 911);
    return lerp(lerp(w(ix, iy), w(ix + 1, iy), u), lerp(w(ix, iy + 1), w(ix + 1, iy + 1), u), v); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const v = tn(x / 4, y / 4, P) * 0.45 + tn(x / 1.6, y / 1.6, 160) * 0.35 + h2(x, y + 77) * 0.2, o = (y * S + x) * 4; d[o] = d[o + 1] = d[o + 2] = v * 255; d[o + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }

/* ---------------------------------------------------------------- vegetation */
function shadeGeo(g, fn) { const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = fn(p.getX(i), p.getY(i), p.getZ(i)); c[i * 3] = v[0]; c[i * 3 + 1] = v[1]; c[i * 3 + 2] = v[2]; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
function rockGeo() { const g = new THREE.IcosahedronGeometry(0.6, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.3 * Math.sin(x * 7 + y * 5 + z * 3); p.setXYZ(i, x * k, y * k * 0.62, z * k); } g.computeVertexNormals(); return shadeGeo(g, (x, y) => { const k = 0.8 + 0.3 * clamp(y + 0.4, 0, 1); return [k, k, k]; }); }

function plantable(x, z, hmin) { const h = samp(H, x, z); if (h < hmin || h > 60) return -1; if (samp(SL, x, z) > 0.8) return -1; if (samp(Q, x, z) < 3.2) return -1; if (samp(RD, x, z) < 4.5) return -1; if (samp(SD, x, z) < 4.8) return -1;
  if (Math.hypot(x - BILL.x, z - BILL.z - 4) < 9) return -1;   // nothing grows in front of the billboard
  for (const e of EXCL) if (Math.hypot(x - e[0], z - e[1]) < e[2]) return -1; if (fieldAt(x, z)) return -1; return h; }
function scatter() {
  const bl = [], ov = [], cf = [], bu = [], rk = [], grid = new Map(), key = (x, z) => ((x / 2.5) | 0) * 4096 + ((z / 2.5) | 0);
  const free = (x, z, md) => { const cx = (x / 2.5) | 0, cz = (z / 2.5) | 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = grid.get((cx + a) * 4096 + cz + b); if (l) for (const p of l) if (Math.hypot(p[0] - x, p[1] - z) < md) return false; } return true; };
  const put = (x, z) => { const k = key(x, z); (grid.get(k) || grid.set(k, []).get(k)).push([x, z]); };
  for (let it = 0; it < 320000 && bl.length + ov.length + cf.length < 3500; it++) {
    const x = rr(-266, 266), z = rr(-150, 150), h = plantable(x, z, 2.0); if (h < 0) continue;
    const f = samp(FF, x, z), p = sstep(0.462, 0.552, f) * 0.97 + 0.024; if (rnd() > p) continue;
    if (!free(x, z, 2.3)) continue; put(x, z);
    const con = rnd() < sstep(9, 22, h) * 0.75 + (vnoise(x * 0.03 + 60, z * 0.03) > 0.62 ? 0.45 : 0.04), s = rr(0.78, 1.32) * (0.9 + 0.25 * sstep(0.45, 0.65, f));
    const oval = !con && (vnoise(x * 0.05 + 7, z * 0.05 + 90) > 0.6 ? rnd() < 0.7 : rnd() < 0.12);
    (con ? cf : oval ? ov : bl).push({ x, z, h, s }); trees.push({ x, z, r: (con ? 1.25 : oval ? 1.3 : 1.9) * s });
  }
  for (let it = 0; it < 40000 && bu.length < 1500; it++) { const x = rr(-266, 266), z = rr(-150, 150), h = plantable(x, z, 1.7); if (h < 0) continue; const f = samp(FF, x, z); if (rnd() > 0.1 + 0.5 * sstep(0.36, 0.46, f) * (1 - sstep(0.5, 0.58, f))) continue; if (!free(x, z, 1.3)) continue; bu.push({ x, z, h, s: rr(0.6, 1.25) }); }
  for (let it = 0; it < 20000 && rk.length < 320; it++) { const x = rr(-270, 270), z = rr(-155, 155), h = samp(H, x, z), sl = samp(SL, x, z); if (h < 0.2 || samp(RD, x, z) < 3 || samp(SD, x, z) < 4 || samp(Q, x, z) < 0.5) continue; if (rnd() > (h < 1.8 ? 0.5 : sl > 0.45 ? 0.9 : 0.006)) continue; rk.push({ x, z, h, s: rr(0.45, 1.25) }); }
  return { bl, ov, cf, bu, rk };
}
/* ---------------------------------------------------------------- foliage: leaf cards cut from one drawn atlas */
// atlas cells (2 x 2): 0 broadleaf spray, 1 conifer bough, 2 palm frond, 3 grass blades; bottom-right corner holds an opaque patch for bark
function leafAtlas() { const N = 1024, C = 512, cv = document.createElement('canvas'); cv.width = cv.height = N; const x = cv.getContext('2d'), R = mulberry(4177), q = (a, b) => a + (b - a) * R();
  const tone = (v, w = 0) => `rgb(${Math.round(255 * clamp(v * (0.95 + w), 0, 1))},${Math.round(255 * clamp(v, 0, 1))},${Math.round(255 * clamp(v * (0.78 - w), 0, 1))})`;
  const leaf = (px, py, rot, L, W, v) => { x.save(); x.translate(px, py); x.rotate(rot); x.fillStyle = tone(v, q(-0.04, 0.05)); x.beginPath(); x.moveTo(-L, 0); x.quadraticCurveTo(-L * 0.2, -W * 1.25, L, 0); x.quadraticCurveTo(-L * 0.2, W * 1.25, -L, 0); x.fill();
    x.strokeStyle = tone(v * 0.78); x.lineWidth = 1.6; x.beginPath(); x.moveTo(-L, 0); x.lineTo(L * 0.9, 0); x.stroke(); x.restore(); };
  // 0: broadleaf spray, darker leaves underneath, lighter on top
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 74; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 208, L = q(27, 44); leaf(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, a + q(-1.0, 1.0), L, L * q(0.4, 0.56), [0.5, 0.68, 0.9][pass] * q(0.88, 1.12)); }
  // 1: conifer bough, stem up the middle, needle sprays either side
  x.save(); x.translate(C, 0); x.lineCap = 'round';
  x.strokeStyle = tone(0.4, 0.2); x.lineWidth = 7; x.beginPath(); x.moveTo(256, 506); x.lineTo(256, 40); x.stroke();
  for (let k = 0; k < 15; k++) { const t = k / 14, y = 492 - t * 440, len = 205 * (1 - t * 0.86) * q(0.85, 1.05);
    for (const s of [-1, 1]) { const ang = -Math.PI / 2 + s * q(0.95, 1.25), ex = 256 + Math.cos(ang) * len, ey = y + Math.sin(ang) * len * 0.55 - len * 0.18;
      x.strokeStyle = tone(0.45, 0.12); x.lineWidth = 3.5; x.beginPath(); x.moveTo(256, y); x.lineTo(ex, ey); x.stroke();
      const n = Math.max(5, Math.round(len / 6)); for (let m = 0; m < n; m++) { const u = (m + 0.5) / n, bx = lerp(256, ex, u), by = lerp(y, ey, u); for (const d of [-1, 1]) { const na = Math.atan2(ey - y, ex - 256) + d * q(0.7, 1.15), nl = q(15, 25) * (1 - u * 0.4);
          x.strokeStyle = tone(q(0.56, 0.98)); x.lineWidth = q(2.2, 3.4); x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + Math.cos(na) * nl, by + Math.sin(na) * nl); x.stroke(); } } } }
  x.restore();
  // 2: palm frond, rachis up the middle, leaflets sweeping out and forward
  x.save(); x.translate(0, C);
  for (let k = 0; k < 48; k++) { const t = (k + 0.5) / 48, y = 500 - t * 478, len = 225 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)), 0.7) + 14;
    for (const s of [-1, 1]) { const a = -Math.PI / 2 + s * q(0.92, 1.12), ex = 256 + Math.cos(a) * len, ey = y + Math.sin(a) * len * 0.5 - len * 0.25, w = q(6.5, 9.5);
      x.fillStyle = tone(q(0.6, 0.98), 0.02); x.beginPath(); x.moveTo(256, y - w); x.quadraticCurveTo((256 + ex) / 2, (y + ey) / 2 - w * 1.6, ex, ey); x.quadraticCurveTo((256 + ex) / 2, (y + ey) / 2 + w * 1.2, 256, y + w); x.fill(); } }
  x.strokeStyle = tone(0.62, 0.1); x.lineWidth = 9; x.beginPath(); x.moveTo(256, 510); x.lineTo(256, 18); x.stroke(); x.restore();
  // 3: grass blades
  x.save(); x.translate(C, C);
  for (let i = 0; i < 46; i++) { const bx = q(60, 420), h = q(230, 480), lean = q(-110, 110), w = q(9, 17); x.fillStyle = tone(q(0.55, 1.0), q(-0.02, 0.08)); x.beginPath(); x.moveTo(bx - w, 512); x.quadraticCurveTo(bx - w * 0.4 + lean * 0.25, 512 - h * 0.6, bx + lean, 512 - h); x.quadraticCurveTo(bx + w * 0.8 + lean * 0.3, 512 - h * 0.55, bx + w, 512); x.fill(); }
  x.restore();
  x.fillStyle = '#fff'; x.fillRect(N - 26, N - 26, 26, 26);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
// card builder: quads with their own shading normal, vertex brightness and a leaf flag (bark keeps its colour, leaves take the instance tint and sway)
class Cards {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.leaf = []; this.idx = []; this.n = 0; }
  v(p, n, u, v, c, lf) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.uv.push(u, v); this.col.push(c[0], c[1], c[2]); this.leaf.push(lf); return this.n++; }
  // quad from a base point: U across (width w), V along (length h); cell picks the atlas quarter
  quad(P, U, V, w, h, cell, N, c0, c1, bend = 0, segs = 1) { const cx = cell % 2, cy = cell >> 1, e = 0.006, u0 = cx / 2 + e, u1 = cx / 2 + (cell === 3 ? 0.47 : 0.5) - e, v0 = 1 - (cy + 1) / 2 + e, v1 = 1 - cy / 2 - e;
    let a = -1, b = -1; for (let s = 0; s <= segs; s++) { const t = s / segs, d = -bend * t * t * h, k0 = lerp(c0, c1, t), col = [k0, k0, k0];
      const base = [P[0] + V[0] * h * t, P[1] + V[1] * h * t + d, P[2] + V[2] * h * t], l = this.v([base[0] - U[0] * w / 2, base[1] - U[1] * w / 2, base[2] - U[2] * w / 2], N, u0, lerp(v0, v1, t), col, 1), r = this.v([base[0] + U[0] * w / 2, base[1] + U[1] * w / 2, base[2] + U[2] * w / 2], N, u1, lerp(v0, v1, t), col, 1);
      if (s) this.idx.push(a, b, r, a, r, l); a = l; b = r; } }
  // solid part (trunk, limb, nut) from any geometry
  solid(g, rgb, shade = 0.25) { if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, nn = g.attributes.normal; let y0 = 1e9, y1 = -1e9; for (let i = 0; i < p.count; i++) { y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); }
    for (let i = 0; i < p.count; i += 3) { const id = []; for (let k = 0; k < 3; k++) { const s = 1 - shade * (1 - (p.getY(i + k) - y0) / Math.max(1e-4, y1 - y0)); id.push(this.v([p.getX(i + k), p.getY(i + k), p.getZ(i + k)], [nn.getX(i + k), nn.getY(i + k), nn.getZ(i + k)], 0.99, 0.01, [rgb[0] * s, rgb[1] * s, rgb[2] * s], 0)); } this.idx.push(...id); } }
  limb(a, b, r0, r1, rgb, seg = 5) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, true); g.translate(0, L / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); g.translate(a[0], a[1], a[2]); this.solid(g, rgb, 0.12); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(this.leaf, 1)); g.setIndex(this.idx); return g; }
}
const BARK = [0.26, 0.19, 0.13], BARK2 = [0.34, 0.29, 0.23];
// a crown made of lobes; every lobe is a shell of cards facing roughly outwards, lit as one soft volume
function crown(T, R, lobes, per, size, cell, cc) { let y0 = 1e9, y1 = -1e9; for (const l of lobes) { y0 = Math.min(y0, l[1] - l[4]); y1 = Math.max(y1, l[1] + l[4]); }
  const o = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3(), N = new THREE.Vector3(), A = new THREE.Vector3();
  for (const [lx, ly, lz, rx, ry, rz] of lobes) for (let i = 0; i < per; i++) { const u = (i + 0.5) / per, th = i * 2.39996 + R() * 0.6, yy = 1 - 1.75 * u, rad = Math.sqrt(Math.max(0, 1 - yy * yy)), k = 0.72 + 0.3 * R();
    o.set(Math.cos(th) * rad, yy, Math.sin(th) * rad); const p = [lx + o.x * rx * k, ly + o.y * ry * k, lz + o.z * rz * k];
    N.copy(o).add(A.set(R() - 0.5, R() - 0.2, R() - 0.5).multiplyScalar(0.9)).normalize(); U.crossVectors(N, A.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize()).normalize(); V.crossVectors(N, U);
    const s = size * (0.8 + 0.45 * R()), nl = new THREE.Vector3(p[0] - cc[0], p[1] - cc[1] + 0.35, p[2] - cc[2]).normalize(), c = (0.6 + 0.52 * clamp((p[1] - y0) / (y1 - y0), 0, 1)) * (0.9 + 0.2 * R());
    T.quad([p[0] - V.x * s / 2, p[1] - V.y * s / 2, p[2] - V.z * s / 2], [U.x, U.y, U.z], [V.x, V.y, V.z], s, s, cell, [nl.x, nl.y, nl.z], c, c); } }
function broadTree() { const T = new Cards(), R = mulberry(91);
  T.limb([0, 0, 0], [0.08, 2.0, 0.04], 0.23, 0.13, BARK, 6); T.limb([0.08, 2.0, 0.04], [0.75, 3.1, 0.2], 0.12, 0.05, BARK); T.limb([0.08, 2.0, 0.04], [-0.7, 3.0, -0.4], 0.11, 0.05, BARK); T.limb([0.08, 1.9, 0.04], [-0.1, 3.3, 0.75], 0.1, 0.04, BARK);
  crown(T, R, [[0, 3.75, 0, 1.45, 1.1, 1.45], [1.05, 3.1, 0.3, 1.0, 0.85, 1.0], [-0.9, 3.15, -0.55, 1.0, 0.85, 1.0], [-0.2, 3.0, 1.0, 0.95, 0.8, 0.95], [0.3, 3.2, -1.0, 0.9, 0.8, 0.9]], 13, 1.25, 0, [0, 3.0, 0]); return T.geo(); }
function tallTree() { const T = new Cards(), R = mulberry(57);
  T.limb([0, 0, 0], [0.04, 3.2, 0], 0.17, 0.07, BARK2, 6);
  crown(T, R, [[0, 2.55, 0, 0.92, 0.95, 0.92], [0.06, 3.65, 0.04, 0.86, 1.05, 0.86], [0, 4.75, 0, 0.6, 0.95, 0.6]], 17, 1.0, 0, [0, 3.4, 0]); return T.geo(); }
function pineTree() { const T = new Cards(), R = mulberry(23), TIERS = 7; T.limb([0, 0, 0], [0, 5.0, 0], 0.16, 0.03, BARK, 5);
  for (let k = 0; k < TIERS; k++) { const t = k / (TIERS - 1), y = 1.15 + t * 3.2, r = 1.85 * (1 - t * 0.74), m = k < 4 ? 6 : 5, c0 = 0.5 + 0.3 * t, c1 = 0.86 + 0.3 * t;
    for (let i = 0; i < m; i++) { const a = (i + (k % 2) * 0.5) / m * 6.283 + R() * 0.3, dx = Math.cos(a), dz = Math.sin(a), droop = 0.22 + 0.2 * (1 - t), V = [dx * Math.cos(droop), -Math.sin(droop) + 0.3, dz * Math.cos(droop)], vl = Math.hypot(...V);
      T.quad([dx * 0.05, y, dz * 0.05], [-dz, 0.12, dx], V.map(e => e / vl), r * 1.15, r * 1.12, 1, [dx * 0.7, 0.72, dz * 0.7], c0, c1, 0.16, 2); } }
  for (let i = 0; i < 3; i++) { const a = i * 2.094; T.quad([0, 4.35, 0], [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], 0.8, 1.15, 1, [Math.sin(a) * 0.6, 0.8, -Math.cos(a) * 0.6], 0.95, 1.15); } return T.geo(); }
function palmTree() { const T = new Cards(), R = mulberry(311), H = 5.0, pts = []; for (let k = 0; k <= 7; k++) { const t = k / 7; pts.push([0.75 * t * t, H * t, 0.2 * Math.sin(t * 2)]); }
  for (let k = 0; k < 7; k++) T.limb(pts[k], pts[k + 1], lerp(0.2, 0.12, k / 7) * (k ? 1 : 1.25), lerp(0.2, 0.12, (k + 1) / 7), k % 2 ? [0.42, 0.35, 0.26] : [0.36, 0.3, 0.22], 6);
  const top = pts[7]; for (let i = 0; i < 4; i++) { const g = new THREE.IcosahedronGeometry(0.14, 0); g.translate(top[0] + Math.cos(i * 1.6) * 0.17, top[1] - 0.16, top[2] + Math.sin(i * 1.6) * 0.17); T.solid(g, [0.3, 0.22, 0.12], 0.2); }
  for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283 + R() * 0.25, up = i % 3 === 0 ? 0.95 : i % 3 === 1 ? 0.5 : 0.12, dx = Math.cos(a), dz = Math.sin(a), V = [dx * Math.cos(up), Math.sin(up), dz * Math.cos(up)], L = 2.6 + R() * 0.7, c = 0.72 + 0.4 * up;
    T.quad([top[0], top[1] + 0.05, top[2]], [-dz, 0, dx], V, 1.25, L, 2, [dx * 0.45, 0.85, dz * 0.45], c * 0.85, c, 0.2 + 0.16 * (1 - up), 4); } return T.geo(); }
function bushCards() { const T = new Cards(), R = mulberry(5); crown(T, R, [[0, 0.5, 0, 0.72, 0.5, 0.72]], 12, 0.85, 0, [0, 0.1, 0]); return T.geo(); }
function tuftCards() { const T = new Cards(); for (let i = 0; i < 3; i++) { const a = i * 1.047 + 0.3; T.quad([0, -0.03, 0], [Math.cos(a), 0, Math.sin(a)], [0, 1, 0], 0.75, 0.6, 3, [0, 1, 0], 0.62, 1.05); } return T.geo(); }
// cheap stand-ins that cast the shadows and feed the ambient-occlusion pass
const lump = (r, sx, sy, sz, x, y, z) => { const g = new THREE.IcosahedronGeometry(r, 0); g.scale(sx, sy, sz); g.translate(x, y, z); g.deleteAttribute('uv'); return g; };
const stem = (h, r) => { const t = new THREE.CylinderGeometry(r * 0.6, r, h, 4, 1, true).toNonIndexed(); t.translate(0, h / 2, 0); t.deleteAttribute('uv'); return t; };
const PROXY = {
  broad: () => mergeGeometries([stem(2.0, 0.2), lump(1.5, 1.25, 0.86, 1.25, 0, 3.5, 0), lump(1.0, 1.1, 0.8, 1.1, 0.5, 3.0, 0.75)], false),
  tall: () => mergeGeometries([stem(2.0, 0.16), lump(1.0, 0.95, 1.9, 0.95, 0, 3.6, 0)], false),
  pine: () => { const c = new THREE.ConeGeometry(1.75, 4.1, 6, 1, true).toNonIndexed(); c.translate(0, 3.05, 0); c.deleteAttribute('uv'); return mergeGeometries([stem(1.2, 0.15), c], false); },
  palm: () => { const c = new THREE.ConeGeometry(2.5, 0.9, 7, 1, false).toNonIndexed(); c.translate(0.75, 5.0, 0.15); c.deleteAttribute('uv'); const t = stem(5.0, 0.2); const p = t.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getY(i) / 5; p.setX(i, p.getX(i) + 0.75 * u * u); } return mergeGeometries([t, c], false); },
  bush: () => lump(0.75, 1, 0.72, 1, 0, 0.42, 0) };
// palms along the beaches, grass tufts in the open meadows
function scatterExtra(veg) { const pm = [], tf = [], grid = new Map(), cell = (x, z) => Math.round(x / 3.4) * 4096 + Math.round(z / 3.4);
  for (let it = 0; it < 60000 && pm.length < 230; it++) { const x = rr(-268, 262), z = rr(-150, 150), h = samp(H, x, z); if (h < 1.15 || h > 2.75 || samp(SL, x, z) > 0.5 || samp(Q, x, z) < 6 || samp(RD, x, z) < 5 || samp(SD, x, z) < 4.5) continue;
    if (EXCL.some(e => Math.hypot(x - e[0], z - e[1]) < e[2]) || fieldAt(x, z)) continue; const k = cell(x, z); if (grid.has(k) || grid.has(k + 1) || grid.has(k - 1) || grid.has(k + 4096) || grid.has(k - 4096)) continue; grid.set(k, 1);
    if (rnd() > 0.35 + 0.65 * sstep(0.45, 0.6, vnoise(x * 0.02 + 3, z * 0.02 + 8))) continue; pm.push({ x, z, h, s: rr(0.8, 1.3) }); trees.push({ x, z, r: 1.6 }); }
  const NT = quality === 'high' ? 9000 : 3500;
  for (let it = 0; it < 200000 && tf.length < NT; it++) { const x = rr(-266, 262), z = rr(-150, 150), h = samp(H, x, z); if (h < 2.1 || samp(SL, x, z) > 0.55 || samp(Q, x, z) < 2.5 || samp(RD, x, z) < 2.6 || samp(SD, x, z) < 1.2 || fieldAt(x, z)) continue;
    const f = samp(FF, x, z); if (rnd() > 0.25 + 0.75 * sstep(0.56, 0.4, f)) continue; tf.push({ x, z, h, s: rr(0.7, 1.5) }); }
  veg.pm = pm; veg.tf = tf; return veg; }

/* ---------------------------------------------------------------- geometry builder */
const SITE_TREES = [], STAND = [];   // trees and standing people inside the sites are recorded here and drawn as instances with the rest
const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _E = new THREE.Euler(), _P = new THREE.Vector3(), _S1 = new THREE.Vector3(1, 1, 1), _C = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), _D = new THREE.Vector3();
class Builder {
  constructor(frame) { this.f = frame; this.geos = []; this.n = 0; }
  push(g, col, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, ao = 0.2) {
    if (g.index) { const t = g.toNonIndexed(); g.dispose(); g = t; }
    _M.compose(_P.set(x, y, z), _Q.setFromEuler(_E.set(rx, ry, rz, 'YXZ')), _S1); g.applyMatrix4(_M);
    const pos = g.attributes.position, n = pos.count;
    if (col !== null) { const c = new Float32Array(n * 3); _C.set(col); let y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const v = pos.getY(i); if (v < y0) y0 = v; if (v > y1) y1 = v; }
      const sp = Math.max(y1 - y0, 1e-4); for (let i = 0; i < n; i++) { const k = 1 - ao * (1 - (pos.getY(i) - y0) / sp); c[i * 3] = _C.r * k; c[i * 3 + 1] = _C.g * k; c[i * 3 + 2] = _C.b * k; }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(this.f.loc); g.applyMatrix4(this.f.base); this.geos.push(g); this.n++; return this;
  }
  box(w, h, d, x, y, z, col, ry = 0, ao) { return this.push(new THREE.BoxGeometry(w, h, d), col, x, y + h / 2, z, 0, ry, 0, ao); }
  cyl(rt, rb, h, x, y, z, col, seg = 10, ao) { return this.push(new THREE.CylinderGeometry(rt, rb, h, seg), col, x, y + h / 2, z, 0, 0, 0, ao); }
  cylX(r, len, x, y, z, col, seg = 10, ry = 0) { return this.push(new THREE.CylinderGeometry(r, r, len, seg), col, x, y, z, 0, ry, Math.PI / 2, 0.25); }
  cone(r, h, x, y, z, col, seg = 10, ao) { return this.push(new THREE.ConeGeometry(r, h, seg), col, x, y + h / 2, z, 0, 0, 0, ao); }
  sph(r, x, y, z, col, sy = 1, det = 1) { const g = new THREE.IcosahedronGeometry(r, det); g.scale(1, sy, 1); return this.push(g, col, x, y, z, 0, 0, 0, 0.38); }
  beam(ax, ay, az, bx, by, bz, t, col, t2) { _D.set(bx - ax, by - ay, bz - az); const L = _D.length(); if (L < 1e-4) return this; const g = new THREE.BoxGeometry(t, L, t2 || t);
    const q = new THREE.Quaternion().setFromUnitVectors(UP, _D.multiplyScalar(1 / L)); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), q, _S1)); return this.push(g, col, 0, 0, 0, 0, 0, 0, 0); }
  slab(ax, ay, az, bx, by, bz, w, th, col) { const dz = new THREE.Vector3(bx - ax, by - ay, bz - az), L = dz.length(); dz.multiplyScalar(1 / L); const dx = new THREE.Vector3().crossVectors(UP, dz).normalize(), dy = new THREE.Vector3().crossVectors(dz, dx);
    const g = new THREE.BoxGeometry(w, th, L); g.applyMatrix4(new THREE.Matrix4().makeBasis(dx, dy, dz).setPosition((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2)); return this.push(g, col, 0, 0, 0, 0, 0, 0, 0); }
  prism(pts, depth, col, x, y, z, ry = 0, ao = 0.1) { const sh = new THREE.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2); return this.push(g, col, x, y, z, 0, ry, 0, ao); }
  gable(w, d, h, x, y, z, col, ry = 0, over = 0.4) { return this.prism([[-w / 2 - over, 0], [w / 2 + over, 0], [0, h + over * h / (w / 2)]], d + over * 2, col, x, y, z, ry); }
  merge() { return this.geos.length ? mergeGeometries(this.geos, false) : null; }
}
const idFrame = () => ({ base: new THREE.Matrix4(), loc: new THREE.Matrix4() });
function makeCtx(st) {
  const frame = { base: new THREE.Matrix4().makeRotationY(st.rot).setPosition(st.x, st.h + 0.25, st.z), loc: new THREE.Matrix4() };
  const S = new Builder(frame), G = new Builder(frame), X = new Builder(frame), screens = [];
  const c = { S, G, X, st, screens,
    at(x, y, z, ry, fn) { const prev = frame.loc.clone(); frame.loc.multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); fn(); frame.loc.copy(prev); },
    screen(w, h, x, y, z, ry) { c.at(x, 0, z, ry, () => { const fr = '#25262a', st2 = '#3b3c41';
      S.box(w + 0.5, h + 0.5, 0.3, 0, y - 0.25, 0, fr, 0, 0); S.box(w + 0.9, 0.18, 0.5, 0, y + h + 0.25, 0, st2, 0, 0);
      for (const sx of [-1, 1]) { S.box(0.3, y, 0.3, sx * (w / 2 - 0.5), 0.1, -0.1, st2); S.beam(sx * (w / 2 - 0.5), 0.15, -1.9, sx * (w / 2 - 0.5), y + h * 0.55, -0.15, 0.16, st2); S.box(0.5, 0.2, 2.4, sx * (w / 2 - 0.5), 0.1, -0.9, st2); }
      S.beam(-w / 2 + 0.5, y * 0.55, -0.1, w / 2 - 0.5, y * 0.55, -0.1, 0.14, st2);
      screens.push({ w, h, m: new THREE.Matrix4().makeTranslation(0, y + h / 2, 0.17).premultiply(frame.loc).premultiply(frame.base) }); }); } };
  return c;
}
const WARM = '#ffd092', WARM2 = '#ffc078', WARM3 = '#ffe2b4';
function pad(c, top) { const { S, st } = c, W = st.w, D = st.d;
  S.box(W + 2, 2.6, D + 2, 0, -2.6, 0, '#34353a', 0, 0.3); S.box(W, 0.14, D, 0, 0, 0, top, 0, 0);
  for (const s of [-1, 1]) { S.box(W + 1.2, 0.07, 0.2, 0, 0, s * (D / 2 + 0.55), st.accent, 0, 0); S.box(0.2, 0.07, D + 1.2, s * (W / 2 + 0.55), 0, 0, st.accent, 0, 0); } }
const person = (S, x, z, col, y = 0.14) => { _P.set(x, y, z).applyMatrix4(S.f.loc).applyMatrix4(S.f.base); STAND.push({ x: _P.x, y: _P.y, z: _P.z, col, sit: y > 0.3 }); };
const POOLS = [];   // lamp positions, lit as warm pools on the ground at night
const pool = (f, x, y, z) => { _P.set(x, y + 0.07, z).applyMatrix4(f.loc).applyMatrix4(f.base); POOLS.push(_P.x, _P.y, _P.z); };
const lamp = (c, x, z, h = 3.4, y = 0.14) => { c.S.cyl(0.06, 0.09, h, x, y, z, '#4b4c50', 6, 0); c.S.box(0.5, 0.1, 0.5, x, y + h, z, '#4b4c50', 0, 0); c.G.sph(0.2, x, y + h - 0.12, z, WARM3, 1, 0); pool(c.S.f, x, y, z); };
const flag = (c, x, z, h = 6) => { c.S.cyl(0.06, 0.07, h, x, 0.14, z, '#dcd8cf', 5, 0); c.S.box(1.7, 1.0, 0.05, x + 0.9, 0.14 + h - 1.1, z, c.st.accent, 0, 0); };
const tree = (S, x, z, s = 1, col = '#6f8a45', y = 0.14) => { _P.set(x, y, z).applyMatrix4(S.f.loc).applyMatrix4(S.f.base); SITE_TREES.push({ x: _P.x, h: _P.y, z: _P.z, s: s * 0.62, col }); };

function hanokRoofGeo(Lr, Wr, Hr, lift) {
  const hl = Lr / 2, hw = Wr / 2, xg = (hl - hw) + hw * 0.42, xs = [], zs = [], nu = 36, nv = 14;
  for (let i = 0; i <= nu; i++) xs.push(-hl + Lr * i / nu); xs.push(-xg - 0.03, -xg + 0.03, xg - 0.03, xg + 0.03); xs.sort((a, b) => a - b);
  for (let j = 0; j <= nv; j++) zs.push(-hw + Wr * j / nv);
  const yAt = (x, z) => { const dz = Math.abs(z) / hw, dx = clamp((Math.abs(x) - (hl - hw)) / hw, 0, 1); let y = Math.abs(x) <= xg ? Hr * Math.pow(1 - dz, 1.45) : Hr * Math.pow(1 - Math.max(dz, dx), 1.45);
    const cc = Math.min(dz, dx); return y + lift * cc * cc + lift * 0.3 * Math.pow(Math.abs(x) / hl, 3) * dz; };
  const nAt = (x, z, qx, qz) => { const ex = (qx - x) * 0.3, ez = (qz - z) * 0.3, ddx = (yAt(x + ex, z) - yAt(x, z)) / ex, ddz = (yAt(x, z + ez) - yAt(x, z)) / ez, l = Math.hypot(ddx, 1, ddz); return [-ddx / l, 1 / l, -ddz / l]; };
  const pos = [], nor = [], col = [], cA = new THREE.Color('#43464d'), cB = new THREE.Color('#585c64'), cE = new THREE.Color('#6d7178'), cW = new THREE.Color('#ded6c6');
  let qx = 0, qz = 0; const v = (x, z, c) => { pos.push(x, yAt(x, z), z); nor.push(...nAt(x, z, qx, qz)); col.push(c.r, c.g, c.b); };
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < nv; j++) { const x0 = xs[i], x1 = xs[i + 1], z0 = zs[j], z1 = zs[j + 1], wall = x1 - x0 < 0.1;
    const c = wall ? cW : (j === 0 || j === nv - 1 || i === 0 || i === xs.length - 2) ? cE : (i % 2 ? cA : cB);
    qx = (x0 + x1) / 2; qz = (z0 + z1) / 2; v(x0, z0, c); v(x0, z1, c); v(x1, z0, c); v(x0, z1, c); v(x1, z1, c); v(x1, z0, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
function hanok(c, L, Wd, o = {}) {
  const { S, G } = c, wood = '#5a3e2c', plaster = '#efe8da', nb = Math.max(2, Math.round(L / 2.5)), bw = L / nb, wh = 2.7, y0 = 0.69;
  S.box(L + 1.8, 0.55, Wd + 1.8, 0, 0.14, 0, '#b8b1a3'); S.box(1.9, 0.26, 0.7, 0, 0.14, Wd / 2 + 1.15, '#a9a295');
  for (let i = 0; i <= nb; i++) for (const z of [-Wd / 2, Wd / 2]) S.box(0.3, wh, 0.3, -L / 2 + i * bw, y0, z, wood);
  S.box(L - 0.2, wh, 0.14, 0, y0, -Wd / 2, plaster); S.box(0.14, wh, Wd - 0.2, -L / 2, y0, 0, plaster); S.box(0.14, wh, Wd - 0.2, L / 2, y0, 0, plaster);
  S.box(L - 0.4, 0.5, 0.2, 0, y0, -Wd / 2 - 0.02, '#8f867a');
  const open = o.open ?? [Math.floor(nb / 2)];
  for (let i = 0; i < nb; i++) { const x = -L / 2 + (i + 0.5) * bw;
    if (open.includes(i)) { S.box(bw - 0.3, 0.2, Wd * 0.6, x, y0, Wd * 0.22, '#a97f55'); S.box(bw - 0.3, wh, 0.12, x, y0, -0.3, '#e9e0cf'); G.box(bw * 0.52, 1.75, 0.06, x, y0 + 0.25, -0.22, '#ffd29a'); S.box(0.06, 1.75, 0.07, x, y0 + 0.25, -0.18, wood); }
    else { S.box(bw - 0.3, wh, 0.12, x, y0, Wd / 2 - 0.02, plaster); S.box(bw - 0.3, 0.6, 0.16, x, y0, Wd / 2, '#6b4a35');
      G.box(bw - 0.8, 1.45, 0.06, x, y0 + 0.82, Wd / 2 + 0.07, '#ffd9a6');
      for (const k of [-1, 0, 1]) S.box(0.05, 1.45, 0.05, x + k * (bw - 0.8) / 3.3, y0 + 0.82, Wd / 2 + 0.11, wood, 0, 0);
      for (const k of [0.33, 0.67]) S.box(bw - 0.8, 0.05, 0.05, x, y0 + 0.82 + 1.45 * k, Wd / 2 + 0.11, wood, 0, 0);
      S.box(bw - 0.6, 0.09, 0.1, x, y0 + 0.74, Wd / 2 + 0.1, wood, 0, 0); S.box(bw - 0.6, 0.09, 0.1, x, y0 + 2.27, Wd / 2 + 0.1, wood, 0, 0); }
    if (i % 2 === 0) G.box(0.2, 0.3, 0.2, -L / 2 + i * bw, y0 + 2.05, Wd / 2 + 0.6, '#ffb45e'); }
  S.box(L + 0.5, 0.32, Wd + 0.5, 0, y0 + wh, 0, wood, 0, 0); S.box(L + 2.7, 0.14, Wd + 2.7, 0, y0 + wh + 0.3, 0, '#7c5b43', 0, 0);
  const Lr = L + 3.1, Wr = Wd + 3.1, Hr = o.hr ?? Wr * 0.27, xg = Lr / 2 - Wr / 2 * 0.58, ry = y0 + wh + 0.4;
  S.push(hanokRoofGeo(Lr, Wr, Hr, o.lift ?? 0.75), null, 0, ry, 0);
  S.box(xg * 2 + 0.3, 0.3, 0.36, 0, ry + Hr - 0.1, 0, '#d4cfc2', 0, 0); for (const s of [-1, 1]) S.box(0.34, 0.6, 0.42, s * (xg + 0.1), ry + Hr - 0.1, 0, '#3d4046', 0, 0);
  if (o.chimney) { S.box(0.6, 3.6, 0.6, o.chimney, 0.14, -Wd / 2 - 1.2, '#a9a093'); S.box(0.8, 0.2, 0.8, o.chimney, 3.74, -Wd / 2 - 1.2, '#4a4d53', 0, 0); }
}
// surface classes: [roughness, metalness] per element, looked up by its paint colour and written into the otherwise unused uv channel.
// uv.y also carries the pattern class (+2 = tiled roof). Window panes get [random, random] instead (which ones are lit at night).
const SURF = { _: [0.86, 0], tile: [0.6, 0],
  '#3a3b40': [0.5, 0.6], '#4b4c50': [0.5, 0.6], '#55585c': [0.5, 0.55], '#2f3033': [0.5, 0.6], '#2f3236': [0.5, 0.5], '#8d9197': [0.4, 0.75], '#7e8a96': [0.38, 0.8], '#3b3c41': [0.45, 0.6], '#25262a': [0.4, 0.6], '#35363a': [0.6, 0.4],
  '#9ba4ab': [0.35, 0.85], '#868b92': [0.4, 0.75], '#d9d6cf': [0.4, 0.6], '#dcd8cf': [0.4, 0.6], '#c5c7c2': [0.45, 0.5], '#6f757b': [0.42, 0.8], '#33363b': [0.5, 0.65], '#c9ccce': [0.35, 0.85], '#4a4d52': [0.55, 0.6], '#17181b': [0.6, 0.3],
  '#dfa230': [0.42, 0.25], '#e3c35c': [0.45, 0.25], '#1f2023': [0.9, 0], '#26272a': [0.9, 0],
  '#27303a': [0.08, 0.7], '#2c3a48': [0.08, 0.7], '#31404d': [0.08, 0.7], '#2f3b46': [0.08, 0.7], '#52707e': [0.1, 0.75], '#3f5863': [0.1, 0.7], '#2e4563': [0.14, 0.7], '#3d4a4e': [0.1, 0.5],
  '#6faeb6': [0.06, 0.3], '#6aa6b0': [0.06, 0.3], '#5f6a75': [0.55, 0.15], '#b5674a': [0.7, 0], '#474a50': [0.55, 0.1], '#585c64': [0.55, 0.1] };
// oxlint-disable-next-line typescript/unbound-method -- the originals are only ever called with .call(this) / .apply(this) below
const _bpush = Builder.prototype.push, _bbox = Builder.prototype.box, _bgable = Builder.prototype.gable;
Builder.prototype.push = function (g, col, ...a) { _bpush.call(this, g, col, ...a); const q = this.geos[this.geos.length - 1], n = q.attributes.position.count, uv = new Float32Array(n * 2); let r, m;
  if (this.kind === 'win') { r = h2(this.n * 31 + 7, this.seed + 3); m = h2(this.n * 17 + 1, this.seed + 11); } else { const k = col === null ? SURF.tile : SURF[col] || SURF._; r = k[0]; m = k[1] + (this._cls || (col === null ? 1 : 0)) * 2; }
  for (let i = 0; i < n; i++) { uv[i * 2] = r; uv[i * 2 + 1] = m; } q.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return this; };
Builder.prototype.box = function (w, h, d, ...a) { return _bbox.call(this.win && h >= 0.55 && Math.max(w, d) >= 0.45 && Math.min(w, d) < 0.2 ? this.win : this, w, h, d, ...a); };   // a thin upright glowing box is a window pane
Builder.prototype.gable = function (...a) { this._cls = 1; _bgable.apply(this, a); this._cls = 0; return this; };
let WSEED = 0; const winOf = c => { const W = new Builder(c.S.f); W.kind = 'win'; W.seed = (WSEED += 101); c.G.win = W; c.W = W; return c; };

/* ---------------------------------------------------------------- the sites: five career sites, then four small lab sites */
const BUILD = {
  snode(c) { const { S, G, X, st } = c, W = st.w, D = st.d; pad(c, '#b99d76');
    S.box(17, 0.05, 13, -9, 0.14, -5.5, '#a48a66', 0, 0); S.box(8.5, 0.04, 6.5, 10, 0.14, -2.5, '#8a7253', 0, 0);
    // half-built block
    const bx = -9, bz = -6, bw = 14, bd = 10, fl = 2.7, col = '#b5afa3';
    for (let k = 0; k < 5; k++) S.box(bw + 0.6, 0.38, bd + 0.6, bx, 0.14 + k * fl, bz, '#c6c0b4', 0, 0.35);
    for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) S.box(0.55, fl - 0.38, 0.55, bx - bw / 2 + 0.6 + i * (bw - 1.2) / 4, 0.52 + k * fl, bz - bd / 2 + 0.6 + j * (bd - 1.2) / 2, col);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const x = bx - bw / 2 + 0.6 + i * (bw - 1.2) / 4, z = bz - bd / 2 + 0.6 + j * (bd - 1.2) / 2; if ((i + j) % 3) S.box(0.55, 1.1, 0.55, x, 0.52 + 4 * fl, z, col);
      for (const [ox, oz] of [[-.18, -.18], [.18, .18], [-.18, .18], [.18, -.18]]) S.cyl(0.035, 0.035, 2.1, x + ox, 0.52 + 4 * fl, z + oz, '#8a4f33', 4, 0); }
    for (let k = 0; k < 2; k++) { S.box(bw - 1.2, fl - 0.4, 0.3, bx, 0.52 + k * fl, bz - bd / 2 + 0.5, '#a96a4c'); S.box(0.3, fl - 0.4, bd - 1.2, bx + bw / 2 - 0.5, 0.52 + k * fl, bz, '#a96a4c'); }
    for (let i = 0; i < 3; i++) S.box(2.3, fl - 0.4, 0.3, bx - bw / 2 + 2.2 + i * 4.8, 0.52 + 2 * fl, bz - bd / 2 + 0.5, '#bab4a8');
    S.box(3.2, 4 * fl + 2.6, 3.2, bx + 3.4, 0.14, bz - 2.6, '#aaa498'); S.box(bw * 0.5, 1.4, 0.16, bx - bw * 0.22, 0.52 + 4 * fl, bz - bd / 2 + 0.25, '#c9a66c');
    for (let k = 0; k < 3; k++) { G.box(0.3, 0.2, 0.3, bx - 3 + k * 3, 0.14 + (k % 3 + 1) * fl - 0.45, bz + 1, WARM); G.box(0.3, 0.2, 0.3, bx + 1 - k * 2.5, 0.14 + (k + 1) * fl - 0.45, bz - 2, WARM2); }
    // scaffolding (front + west)
    const sc = '#7e8a96', pk = '#c6a46c', Hs = 4 * fl + 1.4, zf = bz + bd / 2 + 0.6, xl = bx - bw / 2 - 0.6;
    for (let i = 0; i <= 8; i++) { const x = bx - bw / 2 - 0.3 + i * (bw + 0.6) / 8; for (const dz of [0, 0.95]) S.beam(x, 0.14, zf + dz, x, Hs, zf + dz, 0.1, sc); }
    for (let k = 1; k <= 7; k++) { const y = 0.14 + k * (Hs - 0.3) / 7; for (const dz of [0, 0.95]) S.beam(bx - bw / 2 - 0.3, y, zf + dz, bx + bw / 2 + 0.3, y, zf + dz, 0.08, sc); if (k % 2 === 0 || k === 7) S.box(bw + 0.6, 0.07, 0.9, bx, y - 0.72, zf + 0.475, pk, 0, 0); }
    for (let i = 0; i < 8; i += 2) for (let k = 0; k < 6; k += 2) { const x0 = bx - bw / 2 - 0.3 + i * (bw + 0.6) / 8, x1 = x0 + (bw + 0.6) / 8, y0 = 0.14 + k * (Hs - 0.3) / 7, y1 = y0 + 2 * (Hs - 0.3) / 7; S.beam(x0, y0, zf + 0.95, x1, y1, zf + 0.95, 0.06, sc); }
    for (let j = 0; j <= 6; j++) { const z = bz - bd / 2 + j * bd / 6; for (const dx of [0, -0.95]) S.beam(xl + dx, 0.14, z, xl + dx, Hs - 1.6, z, 0.1, sc); }
    for (let k = 1; k <= 6; k++) { const y = 0.14 + k * (Hs - 0.3) / 7; for (const dx of [0, -0.95]) S.beam(xl + dx, y, bz - bd / 2, xl + dx, y, bz + bd / 2, 0.08, sc); if (k % 2 === 0) S.box(0.9, 0.07, bd, xl - 0.475, y - 0.72, bz, pk, 0, 0); }
    X.box(bw * 0.52, Hs * 0.62, 0.05, bx + bw * 0.22, Hs * 0.34, zf + 1.06, '#5f9a78'); X.box(0.05, Hs * 0.5, bd * 0.6, xl - 1.06, 2.6, bz - 1, '#5f9a78');
    // tower crane
    const cx = 5, cz = -12.5, cy = '#dfa230', mh = 25, mw = 0.75;
    S.box(3.6, 0.7, 3.6, cx, 0.14, cz, '#bbb5a9');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.beam(cx + sx * mw, 0.8, cz + sz * mw, cx + sx * mw, mh, cz + sz * mw, 0.17, cy);
    for (let k = 0; k < 12; k++) { const y0 = 0.8 + k * (mh - 0.8) / 12, y1 = 0.8 + (k + 1) * (mh - 0.8) / 12, f = k % 2 ? 1 : -1;
      S.beam(cx - mw * f, y0, cz + mw, cx + mw * f, y1, cz + mw, 0.09, cy); S.beam(cx - mw * f, y0, cz - mw, cx + mw * f, y1, cz - mw, 0.09, cy); S.beam(cx + mw, y0, cz - mw * f, cx + mw, y1, cz + mw * f, 0.09, cy); S.beam(cx - mw, y0, cz - mw * f, cx - mw, y1, cz + mw * f, 0.09, cy);
      S.beam(cx - mw, y1, cz + mw, cx + mw, y1, cz + mw, 0.08, cy); S.beam(cx - mw, y1, cz - mw, cx + mw, y1, cz - mw, 0.08, cy); S.beam(cx - mw, y1, cz - mw, cx - mw, y1, cz + mw, 0.08, cy); S.beam(cx + mw, y1, cz - mw, cx + mw, y1, cz + mw, 0.08, cy); }
    S.cyl(1.25, 1.25, 0.6, cx, mh, cz, '#868b92', 12);
    const ja = 2.72, jd = (r, s = 0) => [cx + Math.cos(ja) * r - Math.sin(ja) * s, cz + Math.sin(ja) * r + Math.cos(ja) * s], jy = mh + 0.9, JL = 21;
    const jb = (r0, s0, y0, r1, s1, y1, t = 0.1) => { const a = jd(r0, s0), b = jd(r1, s1); S.beam(a[0], y0, a[1], b[0], y1, b[1], t, cy); };
    jb(-7.5, -0.55, jy, JL, -0.55, jy, 0.14); jb(-7.5, 0.55, jy, JL, 0.55, jy, 0.14); jb(0.5, 0, jy + 1.25, JL - 1, 0, jy + 1.25, 0.14);
    for (let r = 1; r < JL - 1; r += 2) { jb(r, -0.55, jy, r + 1, 0, jy + 1.25, 0.07); jb(r + 1, 0, jy + 1.25, r + 2, -0.55, jy, 0.07); jb(r, 0.55, jy, r + 1, 0, jy + 1.25, 0.07); jb(r + 1, 0, jy + 1.25, r + 2, 0.55, jy, 0.07); jb(r, -0.55, jy, r, 0.55, jy, 0.06); }
    for (let r = -7; r < 0; r += 1.75) jb(r, -0.55, jy, r + 1.75, 0.55, jy, 0.07);
    const apex = mh + 6.2; for (const s of [-0.5, 0.5]) { jb(-0.6, s, jy, 0, 0, apex, 0.15); jb(0.9, s, jy, 0, 0, apex, 0.15); }
    jb(0, 0, apex, 11, 0, jy + 1.3, 0.05); jb(0, 0, apex, JL - 2, 0, jy + 1.3, 0.05); jb(0, 0, apex, -7, 0, jy + 0.1, 0.05);
    { const p = jd(1.0, 1.35); S.box(1.5, 1.5, 1.3, p[0], mh + 0.5, p[1], '#f0ece2', -ja); S.box(1.52, 0.6, 1.32, p[0], mh + 1.15, p[1], '#31404d', -ja, 0); }
    for (let k = 0; k < 3; k++) { const p = jd(-5.2 - k * 0.95); S.box(0.8, 1.5, 1.5, p[0], jy - 1.6, p[1], '#a9a498', -ja); }
    { const p = jd(12.5); S.box(1.0, 0.36, 1.2, p[0], jy - 0.4, p[1], '#55585c', -ja); S.beam(p[0], jy - 0.4, p[1], p[0], 15.6, p[1], 0.05, '#2c2d30'); S.box(0.45, 0.7, 0.45, p[0], 14.9, p[1], '#e0a230'); const a = jd(12.5, -2.2), b = jd(12.5, 2.2);
      S.slab(a[0], 13.6, a[1], b[0], 13.6, b[1], 0.9, 0.3, '#7d4a33'); S.beam(p[0], 14.9, p[1], a[0] * 0.6 + p[0] * 0.4, 13.75, a[1] * 0.6 + p[1] * 0.4, 0.04, '#2c2d30'); S.beam(p[0], 14.9, p[1], b[0] * 0.6 + p[0] * 0.4, 13.75, b[1] * 0.6 + p[1] * 0.4, 0.04, '#2c2d30'); }
    G.sph(0.16, cx, apex + 0.25, cz, '#ff6a4a', 1, 0);
    // foundation pit + excavator
    for (let i = 0; i < 7; i++) S.beam(6.4 + i * 1.2, 0.34, -5.4, 6.4 + i * 1.2, 0.34, 0.4, 0.06, '#8a4f33'); for (let j = 0; j < 6; j++) S.beam(6, 0.4, -5.2 + j * 1.1, 14, 0.4, -5.2 + j * 1.1, 0.06, '#8a4f33');
    S.box(8.6, 0.5, 0.14, 10, 0.14, -5.75, '#c9a66c'); S.box(0.14, 0.5, 6.6, 5.75, 0.14, -2.5, '#c9a66c');
    S.cone(2.3, 1.6, 16.5, 0.14, -2, '#a98c63', 9, 0.3); S.cone(1.6, 1.1, 17.6, 0.14, 0.6, '#a08560', 8, 0.3);
    c.at(10.5, 0, 4.6, 0.35, () => { S.box(0.7, 0.7, 3.4, -0.95, 0.14, 0, '#35363a'); S.box(0.7, 0.7, 3.4, 0.95, 0.14, 0, '#35363a'); S.box(2.3, 1.0, 2.7, 0, 0.9, 0.2, cy); S.box(1.0, 1.15, 1.2, -0.55, 1.9, -0.5, cy); S.box(1.02, 0.62, 1.0, -0.55, 2.3, -0.56, '#2f3b46', 0, 0);
      S.beam(0.45, 1.7, -0.9, 0.45, 4.7, -3.5, 0.42, cy); S.beam(0.45, 4.7, -3.5, 0.45, 1.7, -5.3, 0.32, cy); S.box(0.95, 0.75, 0.85, 0.45, 0.95, -5.55, '#4a4b4e'); S.box(1.2, 0.9, 1.0, 0.2, 0.9, 1.3, '#55585c'); });
    // site office, toilets
    c.at(17.3, 0, 8.5, 0, () => { S.box(2.7, 2.5, 6.6, 0, 0.14, 0, '#ebe6db'); S.box(2.7, 2.5, 6.6, 0, 2.7, 0.4, '#6583a6'); S.box(2.9, 0.12, 6.8, 0, 5.2, 0.4, '#d9d5cb', 0, 0);
      for (let k = 0; k < 3; k++) { G.box(0.06, 0.95, 1.2, -1.37, 1.0, -2 + k * 2, WARM); G.box(0.06, 0.95, 1.2, -1.37, 3.55, -1.6 + k * 2, WARM2); }
      S.box(0.08, 2.0, 0.9, -1.37, 0.14, 2.6, '#55606b'); for (let k = 0; k < 6; k++) S.box(0.9, 0.16, 0.42, -1.85, 0.14 + k * 0.42, -4.6 + k * 0.42, '#8d9197', 0, 0); S.box(1.0, 0.1, 6.0, -1.9, 2.66, 0.2, '#8d9197', 0, 0); S.beam(-2.38, 2.7, -2.8, -2.38, 3.6, -2.8, 0.06, '#8d9197'); S.beam(-2.38, 3.6, -2.8, -2.38, 3.6, 3.2, 0.06, '#8d9197'); S.box(0.9, 0.5, 0.6, 0.6, 5.3, -1, '#c9ccc8'); });
    for (let k = 0; k < 3; k++) { S.box(1.1, 2.2, 1.1, 19.8, 0.14, -5.2 - k * 1.3, '#4f7fae'); S.box(1.2, 0.12, 1.2, 19.8, 2.34, -5.2 - k * 1.3, '#f0ede4', 0, 0); }
    // material yard
    [[0, 0], [0.8, 0], [1.6, 0], [0.4, 0.68], [1.2, 0.68], [0.8, 1.36]].forEach(([dz, dy]) => S.cylX(0.4, 6.2, -12.5, 0.55 + dy, 8.2 + dz, '#9ba4ab', 10));
    for (let k = 0; k < 3; k++) { S.box(4.6, 0.42, 1.4, -4.6, 0.26 + k * 0.56, 7.2, '#caa46b'); S.box(0.2, 0.12, 1.4, -6.2, 0.14 + k * 0.56, 7.2, '#8b6a45', 0, 0); S.box(0.2, 0.12, 1.4, -3, 0.14 + k * 0.56, 7.2, '#8b6a45', 0, 0); }
    for (let k = 0; k < 2; k++) S.box(1.4, 0.45, 4.2, -0.6, 0.2 + k * 0.5, 11.6, '#c59f66', 0.2);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { S.box(1.3, 0.14, 1.3, -17.2 + i * 1.6, 0.14, 4.6 + j * 1.6, '#8b6a45', 0, 0); S.box(1.15, 0.85 + ((i + j) % 2) * 0.3, 1.15, -17.2 + i * 1.6, 0.28, 4.6 + j * 1.6, '#a65f40'); }
    S.cone(2.4, 1.7, -17.4, 0.14, 12.6, '#d5bd90', 10, 0.3); S.cone(1.9, 1.3, -13.6, 0.14, 13.6, '#9c9992', 9, 0.3);
    for (let k = 0; k < 4; k++) S.box(6.4, 0.16, 0.2, -5.6, 0.2 + (k % 2) * 0.16, 13.2 + k * 0.24, '#7d4a33', 0.03, 0);
    for (let k = 0; k < 5; k++) S.box(0.9, 0.3, 0.55, -8.6 + (k % 3) * 0.95, 0.14 + Math.floor(k / 3) * 0.3, 10.6, '#d9d4c7');
    // mixer truck
    c.at(5.5, 0, 12.6, 0.12, () => { S.box(5.4, 0.4, 1.9, 0, 0.6, 0, '#3a3b40'); S.box(1.5, 1.7, 1.9, -1.9, 1.0, 0, '#ece8dd'); S.box(0.8, 0.7, 1.92, -2.3, 1.85, 0, '#2f3b46', 0, 0);
      S.push(new THREE.CylinderGeometry(0.78, 1.08, 3.0, 12), '#d7d2c6', 0.9, 2.05, 0, 0, 0, Math.PI / 2 - 0.22, 0.25); S.push(new THREE.CylinderGeometry(1.0, 1.0, 0.35, 12), cy, 1.1, 2.0, 0, 0, 0, Math.PI / 2 - 0.22, 0);
      for (const x of [-1.9, 0.6, 1.8]) for (const z of [-0.85, 0.85]) S.push(new THREE.CylinderGeometry(0.46, 0.46, 0.4, 10), '#1f2023', x, 0.6, z, Math.PI / 2, 0, 0, 0); });
    // fence + gate
    const fc = '#dad6cc', fb = '#6583a6', fy = 0.14;
    const fence = (ax, az, bx2, bz2) => { S.slab(ax, fy + 0.85, az, bx2, fy + 0.85, bz2, 0.08, 1.7, fc); S.slab(ax, fy + 1.45, az, bx2, fy + 1.45, bz2, 0.1, 0.22, fb); const L = Math.hypot(bx2 - ax, bz2 - az), n = Math.ceil(L / 3); for (let i = 0; i <= n; i++) S.box(0.16, 1.9, 0.16, lerp(ax, bx2, i / n), fy, lerp(az, bz2, i / n), '#8d9197', 0, 0); };
    const hx = W / 2 - 0.7, hz = D / 2 - 0.7; fence(-hx, -hz, hx, -hz); fence(-hx, -hz, -hx, hz); fence(-hx, hz, hx, hz); fence(hx, -hz, hx, 0.8); fence(hx, 7.2, hx, hz);
    for (let k = 0; k < 6; k++) S.box(0.12, 0.14, 1.0, hx, fy + 1.0, 1.4 + k * 1.0, k % 2 ? '#f0ece2' : '#c8553d', 0, 0); S.box(0.3, 1.2, 0.3, hx, fy, 0.9, '#55585c');
    flag(c, hx - 0.6, 7.8, 6.5);
    c.screen(6.2, 7.5, 15.6, 2.6, -12.6, -0.42);
    [[-3, 3.5, '#e88a2e'], [-1.8, 4.2, '#f0c23a'], [3, 1.5, '#e88a2e'], [13.5, 2.2, '#f0c23a'], [-10, 11.5, '#e88a2e'], [8, 8.4, '#f0c23a'], [-14, 2.6, '#e88a2e']].forEach(([x, z, cl]) => { person(S, x, z, cl); S.sph(0.15, x, 1.0, z, '#f4f1e8', 0.7, 0); });
  },

  coffeeting(c) { const { S, G, st } = c, W = st.w, D = st.d; pad(c, '#dccfb9');
    for (let i = 0; i < 9; i++) S.box(W - 3, 0.03, 0.22, 0, 0.14, -3 + i * 2.0, '#cbbea8', 0, 0); for (let i = 0; i < 15; i++) S.box(0.22, 0.03, 17, -21 + i * 3, 0.14, 5, '#cbbea8', 0, 0);
    S.box(W - 4, 0.04, 3.2, 0, 0.14, -2.6, '#c7b296', 0, 0);
    const awn = (x, y, z, w, ca, cb, n = Math.round(w / 0.7)) => { for (let i = 0; i < n; i++) S.push(new THREE.BoxGeometry(w / n, 0.07, 1.8), i % 2 ? ca : cb, x - w / 2 + (i + 0.5) * w / n, y, z, 0.4, 0, 0, 0); S.box(w, 0.2, 0.06, x, y - 0.48, z + 0.83, ca, 0, 0); };
    const parasol = (x, z, col, y = 0.14, ch = 3) => { S.cyl(0.05, 0.05, 2.5, x, y, z, '#6b5b4a', 5, 0); S.cone(1.6, 0.62, x, y + 2.15, z, col, 10, 0.35); S.cyl(0.62, 0.62, 0.07, x, y + 0.76, z, '#f3ede1', 10, 0); S.cyl(0.07, 0.12, 0.76, x, y, z, '#6b5b4a', 5, 0);
      for (let k = 0; k < ch; k++) { const a = k * 2 * Math.PI / ch + x; const px = x + Math.cos(a) * 1.05, pz = z + Math.sin(a) * 1.05; S.box(0.36, 0.46, 0.36, px, y, pz, '#8a6a4f', -a); S.box(0.36, 0.42, 0.07, px + Math.cos(a) * 0.16, y + 0.46, pz + Math.sin(a) * 0.16, '#8a6a4f', -a + Math.PI / 2, 0); } };
    // cafe A : two-storey cream house with roof terrace
    S.box(10, 6.6, 7, -13.5, 0.14, -10, '#efe2cc'); S.box(10.5, 0.36, 7.5, -13.5, 6.74, -10, '#d8c9b0', 0, 0);
    for (const s of [-1, 1]) { S.box(10.5, 0.7, 0.22, -13.5, 7.1, -10 + s * 3.64, '#e6d8c0', 0, 0); S.box(0.22, 0.7, 7.5, -13.5 + s * 5.14, 7.1, -10, '#e6d8c0', 0, 0); }
    G.box(3.3, 2.3, 0.08, -16.1, 0.7, -6.46, WARM); G.box(3.3, 2.3, 0.08, -10.9, 0.7, -6.46, WARM); S.box(1.2, 2.5, 0.1, -13.5, 0.14, -6.46, '#5b4636'); for (const x of [-16.1, -10.9]) { S.box(0.07, 2.3, 0.1, x, 0.7, -6.42, '#5b4636', 0, 0); S.box(3.3, 0.07, 0.1, x, 2.2, -6.42, '#5b4636', 0, 0); }
    for (let i = 0; i < 3; i++) { const x = -16.5 + i * 3; G.box(1.5, 1.6, 0.08, x, 4.2, -6.46, i === 1 ? WARM2 : WARM); S.box(0.34, 1.7, 0.08, x - 0.95, 4.15, -6.44, '#7c9082', 0, 0); S.box(0.34, 1.7, 0.08, x + 0.95, 4.15, -6.44, '#7c9082', 0, 0); S.box(1.7, 0.14, 0.3, x, 4.05, -6.36, '#d8c9b0', 0, 0); }
    awn(-13.5, 3.5, -5.75, 9.6, '#c8775f', '#f1e6d3'); S.box(4.2, 0.7, 0.14, -13.5, 6.0, -6.44, '#5b4636', 0, 0);
    for (let i = 0; i < 2; i++) { G.box(0.08, 1.5, 1.4, -18.52, 4.2, -11.5 + i * 3, WARM2); G.box(0.08, 1.9, 1.6, -18.52, 0.8, -11.5 + i * 3, WARM); }
    parasol(-15.6, -10.4, '#f0e4cf', 6.92, 2); parasol(-11.4, -9.6, '#8fa08a', 6.92, 2); S.box(1.6, 2.4, 1.6, -10, 6.92, -12.4, '#e6d8c0'); for (let k = 0; k < 4; k++) S.sph(0.42, -17.6 + k * 0.1, 7.75, -13 + k * 1.9, '#72894a', 0.8, 0);
    // cafe B : low white house, terracotta gable
    S.box(10, 3.7, 6.6, 0, 0.14, -10.2, '#f3ecdf'); S.gable(6.6, 10, 2.5, 0, 3.84, -10.2, '#b5674a', Math.PI / 2, 0.5); S.box(0.9, 2.2, 0.9, 3, 4.6, -11.4, '#a96a4c'); S.box(1.1, 0.2, 1.1, 3, 6.8, -11.4, '#5b4636', 0, 0);
    G.box(5.2, 2.0, 0.08, -1.6, 0.9, -6.86, WARM); for (const k of [-1, 0, 1]) S.box(0.07, 2.0, 0.1, -1.6 + k * 1.3, 0.9, -6.82, '#f3ecdf', 0, 0); S.box(1.2, 2.5, 0.1, 3.3, 0.14, -6.86, '#6e8a78'); G.box(0.7, 0.8, 0.06, 3.3, 1.5, -6.8, WARM2);
    awn(-1.6, 3.2, -6.1, 5.8, '#7f927b', '#f1e6d3'); S.box(3.2, 1.0, 0.9, -1.6, 0.14, -6.1, '#8a6a4f'); S.box(3.4, 0.1, 1.1, -1.6, 1.14, -6.1, '#e9dfcd', 0, 0); G.sph(0.16, -1.6, 4.9, -6.7, WARM3, 1, 0);
    // cafe C : brick corner house with turret
    S.box(9, 5.3, 7, 13.5, 0.14, -10, '#aa6b4f'); S.box(9.5, 0.4, 7.5, 13.5, 5.44, -10, '#8d5640', 0, 0); S.box(8.4, 0.5, 6.4, 13.5, 5.84, -10, '#6f6a62', 0, 0);
    S.cyl(1.75, 1.75, 7.4, 17.6, 0.14, -6.8, '#b37458', 14); S.cone(2.15, 2.6, 17.6, 7.54, -6.8, '#5d6b63', 14, 0.3); G.box(0.9, 1.3, 0.08, 17.6, 4.6, -5.03, WARM); G.box(0.9, 1.6, 0.08, 17.6, 1.2, -5.03, WARM2);
    G.box(2.6, 2.2, 0.08, 11.4, 0.8, -6.46, WARM); G.box(1.5, 1.5, 0.08, 10.6, 3.5, -6.46, WARM2); G.box(1.5, 1.5, 0.08, 13.6, 3.5, -6.46, WARM); S.box(1.1, 2.4, 0.1, 14.6, 0.14, -6.46, '#46614f');
    awn(12.2, 3.1, -5.8, 5.6, '#e8c98f', '#f1e6d3'); for (const x of [10.6, 13.6]) { S.box(1.7, 0.3, 0.4, x, 3.1, -6.3, '#6b4a35', 0, 0); for (let k = 0; k < 4; k++) S.sph(0.2, x - 0.6 + k * 0.4, 3.5, -6.25, pick(['#e58aa0', '#f2c14e', '#f5f0e6']), 1, 0); }
    // terrace
    const pc = ['#f0e4cf', '#c8775f', '#8fa08a', '#e8c98f'];
    [-17.5, -12, -6.5, -1, 4.5, 10].forEach((x, i) => { parasol(x + (i % 2) * 0.6, 2.4, pc[i % 4], 0.14, 3); parasol(x + 1.6 - (i % 2) * 0.5, 7.4, pc[(i + 2) % 4], 0.14, 4); });
    // lamps and string lights
    const lx = [-20, -10, 0, 10, 20]; lx.forEach(x => lamp(c, x, 11.6, 3.8));
    for (let i = 0; i < 4; i++) for (let k = 0; k <= 10; k++) { const t = k / 10, x = lerp(lx[i], lx[i + 1], t), y = 3.75 - 0.75 * Math.sin(Math.PI * t); if (k < 10) { const t2 = (k + 1) / 10; S.beam(x, y, 11.6, lerp(lx[i], lx[i + 1], t2), 3.75 - 0.75 * Math.sin(Math.PI * t2), 11.6, 0.03, '#3a3b40'); } if (k > 0 && k < 10) G.sph(0.11, x, y - 0.12, 11.6, k % 2 ? WARM3 : WARM2, 1, 0); }
    // sea wall, planters, benches
    for (const [x0, x1] of [[-21, -9], [-5, 7], [11, 21]]) { S.box(x1 - x0, 0.6, 0.45, (x0 + x1) / 2, 0.14, D / 2 - 0.5, '#cfc4b0'); S.box(x1 - x0 + 0.1, 0.1, 0.6, (x0 + x1) / 2, 0.74, D / 2 - 0.5, '#e2d8c5', 0, 0); }
    [-19, -11, 5, 13].forEach(x => { S.box(2.6, 0.7, 0.9, x, 0.14, 13.2, '#8c7a66'); for (let k = 0; k < 3; k++) S.sph(0.5, x - 0.8 + k * 0.8, 1.05, 13.2, k % 2 ? '#7b9150' : '#6c8448', 0.85, 0); });
    [-15, -1, 9].forEach(x => { S.box(2.0, 0.1, 0.55, x, 0.56, 12.2, '#8a6a4f', 0, 0); S.box(2.0, 0.5, 0.08, x, 0.66, 12.5, '#8a6a4f', 0, 0); S.box(0.1, 0.42, 0.5, x - 0.85, 0.14, 12.2, '#3a3b40'); S.box(0.1, 0.42, 0.5, x + 0.85, 0.14, 12.2, '#3a3b40'); });
    // fountain + cart
    S.cyl(2.0, 2.1, 0.55, 16.5, 0.14, 3.2, '#cfc4b0', 16); S.cyl(1.72, 1.72, 0.1, 16.5, 0.62, 3.2, '#6faeb6', 16, 0); S.cyl(0.3, 0.42, 1.5, 16.5, 0.14, 3.2, '#bdb3a0', 8); S.cyl(0.9, 0.4, 0.2, 16.5, 1.64, 3.2, '#cfc4b0', 10, 0); S.sph(0.25, 16.5, 2.0, 3.2, '#bdb3a0', 1, 0);
    c.at(-19.6, 0, 9, 0.3, () => { S.box(2.4, 1.3, 1.3, 0, 0.5, 0, '#6f4e3a'); S.box(2.5, 0.1, 1.45, 0, 1.8, 0, '#e9dfcd', 0, 0); for (let i = 0; i < 4; i++) S.box(0.68, 0.08, 1.8, -1.02 + i * 0.68, 3.0, 0, i % 2 ? '#c8775f' : '#f1e6d3', 0, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.cyl(0.04, 0.04, 1.2, sx * 1.1, 1.8, sz * 0.6, '#3a3b40', 4, 0);
      for (const sx of [-1, 1]) S.push(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 10), '#3a3b40', sx * 0.8, 0.56, 0.7, Math.PI / 2, 0, 0, 0); G.box(0.5, 0.3, 0.06, 0.5, 2.1, 0.66, WARM); });
    for (const [x, z] of [[-20.5, -3], [7, -5.2], [20.5, -12.5]]) { S.cyl(0.9, 0.75, 0.7, x, 0.14, z, '#b9ac96', 10); tree(S, x, z, 1.05, '#73894a', 0.7); }
    flag(c, -21, -13.5, 6);
    c.screen(4.4, 7.8, 20.2, 1.4, -1.6, -0.5);
    [[-16, 4.2, '#c8775f'], [-10.4, 8.6, '#4f6b8a'], [-5, 1.0, '#e8dcc8'], [1, 9.2, '#7f927b'], [6.2, 4.4, '#d9a05b'], [12.5, 6.0, '#5b4636'], [-13.2, -4.8, '#e8dcc8'], [2.2, -4.6, '#c8775f'], [-18.5, 7.6, '#3f4a57'], [18.8, 6.2, '#b86a72']].forEach(([x, z, cl]) => person(S, x, z, cl));
  },

  'matching-admin'(c) { const { S, G, X, st } = c, W = st.w, D = st.d; pad(c, '#5e5f62');
    S.box(W - 2, 0.05, 15.5, 0, 0.14, -8.6, '#c9c3b6', 0, 0); for (let i = 0; i < 12; i++) S.box(0.14, 0.02, 15.5, -20 + i * 3.6, 0.2, -8.6, '#b7b1a4', 0, 0);
    // glass tower
    const tx = -9, tz = -9.5, tw = 16, td = 10, fh = 2.35, nf = 7, L0 = 3.6, TH = L0 + nf * fh, mu = '#cfd4d6';
    S.box(tw, TH, td, tx, 0.14, tz, '#52707e', 0, 0.12);
    for (let k = 0; k <= nf; k++) S.box(tw + 0.2, 0.3, td + 0.2, tx, 0.14 + L0 + k * fh - 0.15, tz, '#dcdfde', 0, 0);
    for (let i = 0; i <= 10; i++) for (const s of [-1, 1]) S.box(0.12, TH - L0, 0.12, tx - tw / 2 + i * 1.6, 0.14 + L0, tz + s * (td / 2 + 0.05), mu, 0, 0);
    for (let j = 0; j <= 5; j++) for (const s of [-1, 1]) S.box(0.12, TH - L0, 0.12, tx + s * (tw / 2 + 0.05), 0.14 + L0, tz - td / 2 + j * 2, mu, 0, 0);
    for (let k = 0; k < nf; k++) { const y = 0.14 + L0 + k * fh + 0.35;
      for (let i = 0; i < 10; i++) { const r = h2(i * 7 + 3, k * 13 + 1); if (r < 0.48) G.box(1.4, 1.6, 0.06, tx - tw / 2 + 0.8 + i * 1.6, y, tz + td / 2 + 0.03, r < 0.16 ? WARM3 : r < 0.34 ? WARM : WARM2); if (h2(i * 5 + 9, k * 3 + 7) < 0.25) G.box(1.4, 1.6, 0.06, tx - tw / 2 + 0.8 + i * 1.6, y, tz - td / 2 - 0.03, WARM2); }
      for (let j = 0; j < 5; j++) { const r = h2(j * 11 + 5, k * 17 + 2); if (r < 0.4) G.box(0.06, 1.6, 1.8, tx - tw / 2 - 0.03, y, tz - td / 2 + 1 + j * 2, r < 0.2 ? WARM : WARM2); } }
    S.box(3.3, TH + 2.4, td - 2, tx + tw / 2 + 1.55, 0.14, tz, '#bfb9ac'); for (let k = 0; k < 8; k++) G.box(0.5, 1.2, 0.06, tx + tw / 2 + 1.55, 1.6 + k * 2.35, tz + td / 2 - 0.97, k % 3 ? WARM2 : WARM);
    G.box(tw - 3.2, 2.7, 0.06, tx - 0.9, 0.5, tz + td / 2 + 0.03, WARM); for (let i = 0; i < 6; i++) S.box(0.14, 3.2, 0.14, tx - 7 + i * 2.56, 0.14, tz + td / 2 + 0.1, '#3d4a52', 0, 0);
    S.box(8.4, 0.3, 3.6, tx - 0.9, 3.3, tz + td / 2 + 1.8, '#dcd6c9', 0, 0); for (const s of [-1, 1]) S.cyl(0.14, 0.14, 3.2, tx - 0.9 + s * 3.8, 0.14, tz + td / 2 + 3.3, '#8d9197', 8, 0); G.box(7.4, 0.08, 2.8, tx - 0.9, 3.24, tz + td / 2 + 1.8, WARM3);
    S.box(tw + 0.4, 0.7, td + 0.4, tx, 0.14 + TH, tz, '#b3b9ba', 0, 0); const ry = 0.14 + TH + 0.7;
    S.box(3.4, 1.5, 2.6, tx - 5, ry, tz - 2.6, '#c5c7c2'); S.box(2.6, 1.2, 2.2, tx - 1.2, ry, tz - 2.9, '#b9bbb6'); for (const x of [tx - 5.8, tx - 4.2]) S.cyl(0.55, 0.55, 0.2, x, ry + 1.5, tz - 2.6, '#3a3b40', 10, 0);
    S.cyl(1.0, 1.15, 2.0, tx + 4.4, ry, tz - 2.8, '#d2d4cf', 12); S.cyl(0.8, 0.8, 0.2, tx + 4.4, ry + 2.0, tz - 2.8, '#3a3b40', 12, 0);
    S.beam(tx + 9.5, ry + 2.3, tz, tx + 9.5, ry + 9.5, tz, 0.14, '#d9d6cf'); S.beam(tx + 8.9, ry + 6.5, tz, tx + 10.1, ry + 6.5, tz, 0.08, '#d9d6cf'); G.sph(0.16, tx + 9.5, ry + 9.6, tz, '#ff6a4a', 1, 0);
    c.at(tx - 0.5, ry - 0.14, tz + td / 2 - 1.5, -0.12, () => { c.screen(12.8, 6.7, 0, 1.6, 0, 0); });
    // low wing with roof garden
    const wx = 11.5, wz = -10.5; S.box(13, 7.3, 8.4, wx, 0.14, wz, '#dbd5c8');
    for (let k = 0; k < 3; k++) { S.box(13.1, 1.2, 8.5, wx, 1.1 + k * 2.4, wz, '#3f5863', 0, 0); for (let i = 0; i < 8; i++) { const r = h2(i * 3 + 11, k * 19 + 4); if (r < 0.5) G.box(1.3, 1.0, 0.06, wx - 5.6 + i * 1.6, 1.2 + k * 2.4, wz + 4.27, r < 0.25 ? WARM : WARM2); } for (let i = 0; i <= 8; i++) S.box(0.14, 1.2, 0.1, wx - 6.4 + i * 1.6, 1.1 + k * 2.4, wz + 4.26, '#dbd5c8', 0, 0); }
    S.box(13.3, 0.5, 8.7, wx, 7.44, wz, '#c9c3b6', 0, 0); S.box(10.5, 0.2, 6, wx, 7.94, wz, '#7f9550', 0, 0); for (let k = 0; k < 6; k++) S.sph(0.6, wx - 4.2 + k * 1.7, 8.5, wz - 1.8 + (k % 2) * 3.4, k % 2 ? '#6c8448' : '#7b9150', 0.8, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(0.16, 2.2, 0.16, wx + 2 + sx * 1.8, 8.1, wz + sz * 1.3, '#8a6a4f', 0, 0); for (let k = 0; k < 6; k++) S.box(0.12, 0.12, 3.2, wx + 0.4 + k * 0.64, 10.3, wz, '#8a6a4f', 0, 0);
    X.box(3.0, 2.2, 2.4, tx + tw / 2 + 4.6, 4.9, tz + 0.5, '#bfe0e6'); S.box(3.0, 0.2, 2.6, tx + tw / 2 + 4.6, 4.7, tz + 0.5, '#dcdfde', 0, 0); S.box(3.0, 0.2, 2.6, tx + tw / 2 + 4.6, 7.1, tz + 0.5, '#dcdfde', 0, 0);
    // parking
    const car = (x, z, col, flip) => c.at(x, 0, z, flip ? Math.PI : 0, () => { S.box(1.75, 0.55, 3.9, 0, 0.42, 0, col); S.box(1.55, 0.5, 2.1, 0, 0.97, -0.25, '#27303a', 0, 0); S.box(1.5, 0.08, 1.8, 0, 1.47, -0.25, col, 0, 0); for (const zz of [-1.25, 1.25]) S.box(1.82, 0.5, 0.75, 0, 0.14, zz, '#1f2023', 0, 0); G.box(1.3, 0.1, 0.05, 0, 0.72, -1.96, '#ffe9c4'); });
    const cc = ['#f1eee7', '#c9ccce', '#3c4046', '#a5544a', '#5c7791', '#d8c7a4', '#7d8a7a', '#f1eee7', '#2d3036'];
    for (const [zc, flip] of [[4.3, false], [12.5, true]]) for (let i = 0; i <= 13; i++) { const x = -19.6 + i * 2.62; S.box(0.12, 0.03, 4.5, x, 0.2, zc, '#eceae0', 0, 0); if (i < 13 && h2(i * 9 + (flip ? 3 : 1), 77) < 0.68 && !(i === 9 && flip)) car(x + 1.31, zc + (flip ? 0.2 : -0.2), cc[Math.floor(h2(i, flip ? 5 : 9) * cc.length)], h2(i, 31) > 0.5); }
    S.box(34.2, 0.03, 0.12, -2.6, 0.2, 2.05, '#eceae0', 0, 0); S.box(34.2, 0.03, 0.12, -2.6, 0.2, 14.75, '#eceae0', 0, 0);
    for (let k = 0; k < 6; k++) S.box(1.6, 0.03, 0.14, -15 + k * 6, 0.2, 8.4, '#eceae0', 0, 0);
    for (const [x, z] of [[-21.2, 4.3], [-21.2, 12.5], [16.2, 4.3]]) { S.box(1.8, 0.3, 4.6, x, 0.14, z, '#a9a295'); tree(S, x, z, 0.95, '#6f8a45', 0.4); }
    [[-21.2, 8.4], [-8, 1.4], [5, 1.4], [16.4, 8.4], [-8, 15.4], [-21.2, 15.6]].forEach(([x, z]) => lamp(c, x, z, 4.4));
    S.box(1.7, 2.4, 1.7, 9.4, 0.14, 15.4, '#e9e4d9'); S.box(2.1, 0.14, 2.1, 9.4, 2.54, 15.4, '#55585c', 0, 0); G.box(1.2, 0.9, 0.06, 9.4, 1.2, 14.52, WARM); G.box(0.06, 0.9, 1.2, 8.52, 1.2, 15.4, WARM);
    S.box(0.3, 1.1, 0.3, 7.8, 0.14, 16.2, '#55585c'); for (let k = 0; k < 6; k++) S.box(0.9, 0.14, 0.12, 7.3 - k * 0.9, 1.1, 16.2, k % 2 ? '#f0ece2' : '#c8553d', 0, 0);
    for (const s of [-1, 1]) { S.box(0.9, 0.85, D - 5, s * (W / 2 - 1.1), 0.14, s > 0 ? -1.5 : 0, '#6f8748', 0, 0.35); }
    for (let k = 0; k < 9; k++) S.sph(0.75, -20 + k * 3.4, 0.7, -15.6, k % 2 ? '#6c8448' : '#7b9150', 0.8, 0);
    for (let k = 0; k < 3; k++) S.cyl(0.05, 0.06, 5.5, -3 + k * 1.2, 0.14, 0.9, '#dcd8cf', 5, 0); S.box(1.5, 0.9, 0.05, -2.2, 4.6, 0.9, st.accent, 0, 0); S.box(1.5, 0.9, 0.05, -1.0, 4.6, 0.9, '#f1eee7', 0, 0); S.box(1.5, 0.9, 0.05, 0.2, 4.6, 0.9, '#5c7791', 0, 0);
    [[-12, -2.6, '#3f4a57'], [-9, -1.6, '#e8dcc8'], [-5.4, -2.2, '#7f6a8f'], [3, 8.2, '#3f4a57'], [-14, 8.6, '#b86a72'], [11, -3.6, '#e8dcc8']].forEach(([x, z, cl]) => person(S, x, z, cl));
  },

  moum(c) { const { S, G, X, st } = c, W = st.w; pad(c, '#93a55c');
    S.box(W - 3, 0.05, 2.3, 0, 0.14, 0.6, '#dacdb2', 0, 0); S.box(2.2, 0.05, 6, 1, 0.14, -3.2, '#dacdb2', 0, 0); S.box(2.2, 0.05, 5, -12, 0.14, -3, '#dacdb2', 0, 0); S.box(2.0, 0.05, 13, 8, 0.14, 8.2, '#dacdb2', 0, 0);
    const fl = ['#e58aa0', '#f2c14e', '#f6f1e6', '#b58ad6', '#e0604f', '#f09a5a'];
    // workshop
    S.box(9.4, 0.5, 7.4, -12.5, 0.14, -9.5, '#a9a296'); S.box(9, 3.3, 7, -12.5, 0.64, -9.5, '#c49a6c'); for (let i = 0; i < 9; i++) S.box(0.08, 3.3, 0.06, -16.5 + i, 0.64, -5.98, '#a98258', 0, 0);
    S.gable(7, 9, 2.7, -12.5, 3.94, -9.5, '#5f6a75', Math.PI / 2, 0.55); S.box(0.9, 2.6, 0.9, -15, 5.0, -10.5, '#a96a4c'); S.box(1.1, 0.2, 1.1, -15, 7.6, -10.5, '#4a4d53', 0, 0);
    S.box(2.6, 2.7, 0.12, -14, 0.64, -5.96, '#6b4a35'); S.box(0.08, 2.7, 0.14, -14, 0.64, -5.94, '#4d3526', 0, 0); G.box(2.2, 1.5, 0.08, -10.3, 1.5, -5.97, WARM); for (const k of [-1, 0, 1]) S.box(0.06, 1.5, 0.1, -10.3 + k * 0.72, 1.5, -5.95, '#6b4a35', 0, 0); G.cyl(0.55, 0.55, 0.08, -12.5, 4.6, -5.6, WARM2, 10);
    S.box(3.4, 2.2, 3, -18.6, 0.14, -10.5, '#b58d62'); S.push(new THREE.BoxGeometry(3.9, 0.14, 3.5), '#5f6a75', -18.7, 2.7, -10.5, 0, 0, 0.22, 0);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) S.push(new THREE.CylinderGeometry(0.16, 0.16, 1.1, 6), j % 2 ? '#b98f62' : '#a57c52', -19.6 + i * 0.36 + (j % 2) * 0.18, 0.32 + j * 0.3, -8.3, Math.PI / 2, 0, 0, 0);
    S.sph(1.1, -17.4, 0.75, -6.4, '#a96a4c', 0.85, 1); S.box(0.7, 0.7, 0.2, -17.4, 0.14, -5.36, '#3a2b22'); G.box(0.45, 0.4, 0.06, -17.4, 0.3, -5.28, '#ff9a4a'); S.cyl(0.2, 0.26, 0.9, -17.4, 1.5, -6.6, '#8d5640', 6);
    S.box(3.2, 0.1, 1.0, -9.6, 0.94, -4.6, '#8a6a4f', 0, 0); for (const sx of [-1.4, 1.4]) S.box(0.12, 0.8, 0.8, -9.6 + sx, 0.14, -4.6, '#6b4a35'); for (let k = 0; k < 6; k++) S.cyl(0.14 + (k % 3) * 0.04, 0.1, 0.3 + (k % 2) * 0.14, -10.8 + k * 0.48, 1.04, -4.6, k % 2 ? '#b5674a' : '#d9c8a8', 7);
    // flower shop
    S.box(8, 3.2, 6, 1, 0.14, -10.5, '#f2ebdf'); S.gable(6, 8, 2.3, 1, 3.34, -10.5, '#b5674a', Math.PI / 2, 0.5); G.box(4.0, 1.8, 0.08, -0.4, 0.9, -7.46, WARM); for (const k of [-1, 0, 1]) S.box(0.06, 1.8, 0.1, -0.4 + k, 0.9, -7.42, '#f2ebdf', 0, 0); S.box(1.1, 2.3, 0.1, 3.5, 0.14, -7.46, '#6e8a78'); G.box(0.6, 0.7, 0.06, 3.5, 1.4, -7.4, WARM2);
    for (let i = 0; i < 8; i++) S.push(new THREE.BoxGeometry(0.75, 0.07, 1.6), i % 2 ? '#f1e6d3' : '#8fa08a', -2 + (i + 0.5) * 0.75, 2.85, -6.8, 0.42, 0, 0, 0);
    for (let t = 0; t < 3; t++) { S.box(3.6, 0.1, 0.5, -0.6, 0.4 + t * 0.42, -6.3 - t * 0.42, '#8a6a4f', 0, 0); for (let k = 0; k < 9; k++) { S.sph(0.19, -2.2 + k * 0.4, 0.75 + t * 0.42, -6.3 - t * 0.42, fl[(k + t * 2) % 6], 1, 0); } S.box(3.4, 0.16, 0.36, -0.6, 0.5 + t * 0.42, -6.3 - t * 0.42, '#5f7d43', 0, 0); }
    for (const [x, cl] of [[2.4, 0], [2.9, 3], [4.5, 1], [4.9, 4]]) { S.cyl(0.24, 0.18, 0.5, x, 0.14, -6.4, '#d9d4c7', 7); for (let k = 0; k < 4; k++) S.sph(0.17, x + (k % 2 - 0.5) * 0.26, 0.82 + (k > 1 ? 0.18 : 0), -6.4 + (k % 3 - 1) * 0.12, fl[(cl + k % 2) % 6], 1, 0); }
    for (const x of [-2.2, 4.8]) { S.beam(x, 3.1, -7.2, x, 2.5, -7.2, 0.03, '#3a3b40'); S.sph(0.34, x, 2.3, -7.2, '#6c8448', 0.8, 0); S.sph(0.14, x + 0.15, 2.5, -7.1, fl[0], 1, 0); S.sph(0.14, x - 0.15, 2.45, -7.25, fl[2], 1, 0); }
    // greenhouse
    const gx0 = 14.5, gz0 = -8.5, gw = 8, gd = 11, wh = 2.5, rh = 2.0, fr = '#f2f0ea';
    S.box(gw + 0.2, 0.5, gd + 0.2, gx0, 0.14, gz0, '#d9d3c6'); S.box(gw - 0.4, 0.06, gd - 0.4, gx0, 0.64, gz0, '#b9a98c', 0, 0);
    for (let j = 0; j <= 5; j++) { const z = gz0 - gd / 2 + j * gd / 5; for (const s of [-1, 1]) { S.beam(gx0 + s * gw / 2, 0.64, z, gx0 + s * gw / 2, 0.64 + wh, z, 0.12, fr); S.beam(gx0 + s * gw / 2, 0.64 + wh, z, gx0, 0.64 + wh + rh, z, 0.1, fr); } }
    for (const s of [-1, 1]) { S.beam(gx0 + s * gw / 2, 0.64 + wh, gz0 - gd / 2, gx0 + s * gw / 2, 0.64 + wh, gz0 + gd / 2, 0.12, fr); S.beam(gx0 + s * gw / 2, 0.64 + wh * 0.5, gz0 - gd / 2, gx0 + s * gw / 2, 0.64 + wh * 0.5, gz0 + gd / 2, 0.07, fr); S.beam(gx0 + s * gw / 4, 0.64 + wh + rh / 2, gz0 - gd / 2, gx0 + s * gw / 4, 0.64 + wh + rh / 2, gz0 + gd / 2, 0.06, fr);
      X.box(0.05, wh, gd, gx0 + s * gw / 2, 0.64, gz0, '#cfe6e0'); X.push(new THREE.BoxGeometry(Math.hypot(gw / 2, rh), 0.05, gd), '#cfe6e0', gx0 + s * gw / 4, 0.64 + wh + rh / 2, gz0, 0, 0, -s * Math.atan2(rh, gw / 2), 0);
      X.box(gw, wh, 0.05, gx0, 0.64, gz0 + s * gd / 2, '#cfe6e0'); S.beam(gx0 - gw / 2, 0.64 + wh, gz0 + s * gd / 2, gx0 + gw / 2, 0.64 + wh, gz0 + s * gd / 2, 0.1, fr); S.beam(gx0, 0.64, gz0 + s * gd / 2, gx0, 0.64 + wh + rh, gz0 + s * gd / 2, 0.08, fr); }
    S.beam(gx0, 0.64 + wh + rh, gz0 - gd / 2, gx0, 0.64 + wh + rh, gz0 + gd / 2, 0.14, fr);
    for (const s of [-1, 1]) { S.box(1.6, 0.7, gd - 1.6, gx0 + s * 2.4, 0.64, gz0, '#8a6a4f'); for (let k = 0; k < 7; k++) { S.sph(0.5, gx0 + s * 2.4, 1.6, gz0 - 4 + k * 1.35, k % 2 ? '#5f7d43' : '#7b9150', 0.9, 0); if (k % 2) S.sph(0.2, gx0 + s * 2.4 + 0.2, 2.0, gz0 - 4 + k * 1.35, fl[k % 6], 1, 0); } }
    for (let k = 0; k < 4; k++) G.box(0.3, 0.12, 0.3, gx0, 0.64 + wh + rh - 0.5, gz0 - 4 + k * 2.7, WARM3);
    // garden beds with a picket fence
    const bedX = [-16, -10.6, -5.2], bedZ = [5.4, 8.6, 11.8];
    bedX.forEach((x, i) => bedZ.forEach((z, j) => { S.box(4.5, 0.36, 1.9, x, 0.14, z, '#7a5a41'); S.box(4.2, 0.2, 1.6, x, 0.4, z, (i + j) % 2 ? '#5f7d43' : '#6f8f4a', 0, 0);
      const ca = fl[(i * 3 + j) % 6], cb = fl[(i * 3 + j + 2) % 6]; for (let k = 0; k < 8; k++) { S.sph(0.2 + h2(k, i * 5 + j) * 0.08, x - 1.8 + k * 0.52, 0.78, z - 0.4, ca, 1, 0); S.sph(0.2 + h2(k + 9, i * 5 + j) * 0.08, x - 1.65 + k * 0.52, 0.76, z + 0.4, k % 3 ? cb : ca, 1, 0); } }));
    const pf = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 0.95); for (let i = 0; i <= n; i++) S.box(0.14, 0.95, 0.14, lerp(ax, bx, i / n), 0.14, lerp(az, bz, i / n), '#f2efe6', 0, 0); S.beam(ax, 0.5, az, bx, 0.5, bz, 0.07, '#f2efe6'); S.beam(ax, 0.9, az, bx, 0.9, bz, 0.07, '#f2efe6'); };
    pf(-19, 3.6, -2.4, 3.6); pf(-19, 13.8, -2.4, 13.8); pf(-19, 3.6, -19, 13.8); pf(-2.4, 3.6, -2.4, 7); pf(-2.4, 10.2, -2.4, 13.8);
    // pergola with the 3:3 table
    const px = 2.8, pz = 9;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(0.22, 2.7, 0.22, px + sx * 2.6, 0.14, pz + sz * 1.9, '#8a6a4f'); for (const sz of [-1, 1]) S.box(5.9, 0.18, 0.2, px, 2.84, pz + sz * 1.9, '#8a6a4f', 0, 0); for (let k = 0; k < 8; k++) S.box(0.14, 0.14, 4.6, px - 2.6 + k * 0.74, 3.0, pz, '#9b7a5c', 0, 0);
    for (let k = 0; k < 7; k++) S.sph(0.55, px - 2.4 + k * 0.8, 3.25, pz + (k % 2 ? 1.5 : -1.4), k % 2 ? '#6c8448' : '#7b9150', 0.6, 0); for (let k = 0; k < 6; k++) G.sph(0.1, px - 2.2 + k * 0.88, 2.66, pz + 1.9, WARM3, 1, 0);
    S.box(3.6, 0.1, 1.1, px, 0.86, pz, '#b98f62', 0, 0); for (const sx of [-1.5, 1.5]) S.box(0.14, 0.72, 0.9, px + sx, 0.14, pz, '#8a6a4f');
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) { S.cyl(0.22, 0.2, 0.5, px - 1.15 + k * 1.15, 0.14, pz + s * 0.95, '#d9c8a8', 8); person(S, px - 1.15 + k * 1.15, pz + s * 0.95, s > 0 ? ['#e58aa0', '#f2c14e', '#b58ad6'][k] : ['#4f6b8a', '#5f7d43', '#3f4a57'][k], 0.5); }
    for (let k = 0; k < 3; k++) { S.cyl(0.1, 0.08, 0.2, px - 1 + k, 0.96, pz, '#f6f1e6', 6, 0); S.sph(0.13, px - 1 + k, 1.25, pz, fl[k * 2], 1, 0); }
    // pond
    S.cyl(2.3, 2.3, 0.08, 15.5, 0.14, 9.8, '#6aa6b0', 18, 0); for (let k = 0; k < 13; k++) { const a = k * 0.483; S.sph(0.34 + h2(k, 3) * 0.2, 15.5 + Math.cos(a) * 2.35, 0.3, 9.8 + Math.sin(a) * 2.35, k % 2 ? '#a8a296' : '#bdb6a8', 0.7, 0); }
    for (let k = 0; k < 4; k++) S.cyl(0.26, 0.26, 0.03, 15 + Math.cos(k * 1.9) * 1.1, 0.23, 9.8 + Math.sin(k * 1.9) * 1.1, '#5f7d43', 7, 0); for (let k = 0; k < 5; k++) S.cyl(0.42, 0.42, 0.06, 9.6 + k * 0.95, 0.16, 5.2 + k * 0.95, '#bdb6a8', 7, 0);
    // well, hives, fruit trees, gate arch
    S.cyl(0.8, 0.85, 0.8, -6.5, 0.14, -3.2, '#a8a296', 10); for (const s of [-1, 1]) S.box(0.14, 1.8, 0.14, -6.5 + s * 0.75, 0.14, -3.2, '#6b4a35'); S.gable(1.5, 1.2, 0.6, -6.5, 1.94, -3.2, '#5f6a75', 0, 0.2);
    for (let k = 0; k < 3; k++) { S.box(0.7, 0.8, 0.7, 5.6 + k * 1.0, 0.4, 14.2, ['#e8c98f', '#f2ebdf', '#c9d4bf'][k]); S.box(0.85, 0.1, 0.85, 5.6 + k * 1.0, 1.2, 14.2, '#6b4a35', 0, 0); S.box(0.1, 0.26, 0.1, 5.6 + k * 1.0, 0.14, 14.2, '#6b4a35'); }
    for (const [x, z] of [[-19, -2.6], [19, 4.6], [10.6, 14.2], [-19.2, 15]]) { tree(S, x, z, 1.0, '#6f8a45'); for (let k = 0; k < 5; k++) S.sph(0.13, x + Math.cos(k * 1.3) * 0.9, 2.2 + Math.sin(k * 2.1) * 0.5, z + Math.sin(k * 1.3) * 0.9, '#d9583f', 1, 0); }
    for (const s of [-1, 1]) S.box(0.24, 3.0, 0.24, W / 2 - 0.9, 0.14, 1 + s * 1.8, '#8a6a4f'); S.box(0.3, 0.24, 4.4, W / 2 - 0.9, 3.14, 1, '#8a6a4f', 0, 0); for (let k = 0; k < 5; k++) S.sph(0.5, W / 2 - 0.9, 3.5, -0.8 + k * 0.9, k % 2 ? '#6c8448' : '#7b9150', 0.7, 0);
    lamp(c, 6, 2.6, 2.8); lamp(c, -3.4, -2.6, 2.8); lamp(c, 12, 2.6, 2.8); flag(c, W / 2 - 1.2, 4.2, 5.5);
    c.screen(5.5, 6.9, 16.6, 1.3, 14.4, -0.55);
    [[-13, 2.2, '#e8dcc8'], [-8, 7.1, '#c8775f'], [4.6, -5.4, '#7f927b'], [12, 0.8, '#4f6b8a']].forEach(([x, z, cl]) => person(S, x, z, cl));
  },

  // 시공간: a short street of three small restaurants, tables out front, two delivery scooters
  sigonggan(c) { const { S, G, st } = c, W = st.w; pad(c, '#d8ccb6'); S.box(W - 1.6, 0.04, 6.2, 0, 0.14, 3.6, '#c9bba2', 0, 0);
    [[-5.3, 4.9, 3.3, '#e9dcc4', '#b5674a', '#c8553d'], [0, 5.1, 4.5, '#c9a77c', '#5f6a75', '#2f5f8f'], [5.3, 4.9, 3.0, '#efe6d4', '#8a6a4f', '#3f6f52']].forEach(([x, w, h, wall, roof, aw], n) => {
      S.box(w, h, 4.4, x, 0.14, -4.7, wall); if (n === 1) { S.box(w + 0.3, 0.3, 4.7, x, 0.14 + h, -4.7, '#8d857a', 0, 0); S.box(1.2, 0.8, 1.0, x + 1.1, 0.44 + h, -5.4, '#9ba4ab'); for (const k of [-1, 1]) G.box(1.1, 1.0, 0.08, x + k * 1.2, 3.1, -2.47, WARM2); }
      else { S.gable(4.4, w, 1.5, x, 0.14 + h, -4.7, roof, Math.PI / 2, 0.35); S.box(0.5, 1.2, 0.5, x + 1.3, h + 0.5, -5.3, '#a96a4c'); }
      S.box(1.0, 2.0, 0.1, x - w / 2 + 0.95, 0.14, -2.46, '#5b4636'); G.box(w - 2.4, 1.25, 0.08, x + 0.7, 0.95, -2.47, n % 2 ? WARM : WARM3); S.box(w - 2.2, 0.1, 0.24, x + 0.7, 0.85, -2.4, '#8a6a4f', 0, 0);
      for (let i = 0; i < 6; i++) S.push(new THREE.BoxGeometry((w - 0.3) / 6, 0.07, 1.5), i % 2 ? aw : '#f1e6d3', x - (w - 0.3) / 2 + (i + 0.5) * (w - 0.3) / 6, 2.6, -1.8, 0.38, 0, 0, 0); S.box(w - 0.3, 0.16, 0.06, x, 2.2, -1.12, aw, 0, 0); });
    // tables with stools, one under a parasol
    [[-5.2, 2.6], [-1.4, 4.2], [2.2, 2.6]].forEach(([x, z], n) => { S.cyl(0.07, 0.1, 0.7, x, 0.14, z, '#6b5b4a', 5, 0); S.cyl(0.58, 0.58, 0.07, x, 0.84, z, '#f3ede1', 10, 0);
      for (let k = 0; k < 3; k++) { const a = k * 2.094 + n; S.cyl(0.2, 0.2, 0.42, x + Math.cos(a) * 0.95, 0.14, z + Math.sin(a) * 0.95, '#8a6a4f', 8); }
      if (n === 1) { S.cyl(0.05, 0.05, 2.5, x, 0.14, z, '#6b5b4a', 5, 0); S.cone(1.5, 0.6, x, 2.3, z, '#e8c98f', 10, 0.35); } });
    // delivery scooters with a box on the back
    for (const [x, z, ry, cl] of [[5.6, 3.0, 0.5, '#c8553d'], [6.9, 4.4, 0.2, '#e2b32f']]) c.at(x, 0.14, z, ry, () => { for (const wz of [-0.5, 0.5]) S.push(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 10), '#1f2023', 0, 0.2, wz, 0, 0, Math.PI / 2, 0);
      S.box(0.3, 0.3, 1.0, 0, 0.22, -0.05, cl, 0, 0.1); S.box(0.28, 0.09, 0.5, 0, 0.56, -0.22, '#26272a', 0, 0); S.beam(0, 0.4, 0.42, 0, 0.92, 0.36, 0.06, '#3a3b40'); S.box(0.56, 0.05, 0.05, 0, 0.92, 0.36, '#3a3b40', 0, 0); S.box(0.44, 0.42, 0.42, 0, 0.6, -0.62, '#f3ede1'); });
    for (let k = 0; k < 9; k++) G.sph(0.09, -6.4 + k * 1.6, 2.95 - 0.25 * Math.sin(k / 8 * Math.PI), 1.0, WARM3, 1, 0); for (const x of [-7.2, 7.2]) S.cyl(0.05, 0.05, 2.9, x, 0.14, 1.0, '#4b4c50', 5, 0);
    lamp(c, -7.4, 6.2, 3.0); tree(S, 7.5, 0.4, 0.85, '#6f8a45');
    [[-4.2, 3.3, '#2f5f8f'], [-0.6, 5.0, '#e8dcc8'], [3.6, 5.6, '#c8775f']].forEach(([x, z, cl]) => person(S, x, z, cl));
  },

  // Acloset: a small clothes shop with a glazed showroom beside it, rails of clothes and mannequins out front
  acloset(c) { const { S, G, X, st } = c, W = st.w; pad(c, '#d9d4cb'); S.box(W - 1.6, 0.04, 6, 0, 0.14, 3.7, '#c8c2b6', 0, 0);
    const bx = -3.0, bz = -4.2, bw = 8.6, bd = 5.2, bh = 4.3, fz = bz + bd / 2, garb = ['#c8553d', '#2f5f8f', '#e8dcc8', '#3f4a57', '#e2b32f', '#7f927b', '#b86a72', '#5d3b6e', '#2f7d6b'];
    S.box(bw, bh, bd, bx, 0.14, bz, '#f1ede3'); S.box(bw + 0.4, 0.26, bd + 0.4, bx, 0.14 + bh, bz, '#3a3b40', 0, 0); S.box(bw - 0.6, 0.12, 1.3, bx, 3.0, fz + 0.65, '#2f3033', 0, 0);
    for (const k of [-1, 1]) { G.box(2.5, 2.3, 0.08, bx + k * 2.6, 0.5, fz + 0.01, k > 0 ? WARM : WARM3); S.box(2.7, 0.12, 0.2, bx + k * 2.6, 0.38, fz + 0.04, '#3a3b40', 0, 0); } S.box(1.2, 2.4, 0.1, bx, 0.14, fz + 0.02, '#2f3033');
    // a dressed mannequin: stand, torso, head, and a coat or a skirt
    const dummy = (x, z, cl, skirt, y = 0.14) => { S.cyl(0.22, 0.22, 0.05, x, y, z, '#8d9197', 8, 0); S.cyl(0.03, 0.03, 0.75, x, y, z, '#8d9197', 5, 0); S.cyl(0.19, 0.15, 0.6, x, y + 0.75, z, cl, 8, 0.15); S.sph(0.12, x, y + 1.53, z, '#f1ede3', 1, 0); if (skirt) S.cone(0.36, 0.55, x, y + 0.3, z, cl, 8, 0.2); else S.box(0.46, 0.32, 0.26, x, y + 1.02, z, cl, 0, 0); };
    dummy(bx - 3.4, fz + 1.0, garb[0], 1); dummy(bx - 1.9, fz + 1.0, garb[3], 0); dummy(bx + 2.2, fz + 1.0, garb[4], 1);
    // showroom: a glass box with two more inside
    const gx = 5.0, gz = -3.6, gw = 5.2, gd = 5.6, gh = 3.2, fr = '#3a3b40'; S.box(gw + 0.2, 0.3, gd + 0.2, gx, 0.14, gz, '#b9b2a3'); S.box(gw + 0.5, 0.2, gd + 0.5, gx, 0.44 + gh, gz, fr, 0, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(0.16, gh, 0.16, gx + sx * gw / 2, 0.44, gz + sz * gd / 2, fr); for (const sz of [-1, 1]) X.box(gw, gh, 0.05, gx, 0.44, gz + sz * gd / 2, '#cfe6e0'); for (const sx of [-1, 1]) X.box(0.05, gh, gd, gx + sx * gw / 2, 0.44, gz, '#cfe6e0');
    dummy(gx - 1.1, gz + 0.6, garb[6], 1, 0.44); dummy(gx + 1.1, gz - 0.5, garb[1], 0, 0.44); G.box(0.5, 0.1, 0.5, gx, 0.34 + gh, gz, WARM3);
    // clothes rails
    for (const [x, z, ry, n0] of [[-3.6, 4.0, 0.12, 0], [2.6, 4.6, -0.2, 4]]) c.at(x, 0.14, z, ry, () => { for (const sx of [-1, 1]) { S.cyl(0.035, 0.035, 1.55, sx * 1.5, 0, 0, '#8d9197', 5, 0); S.box(0.1, 0.05, 0.7, sx * 1.5, 0, 0, '#8d9197', 0, 0); } S.box(3.1, 0.05, 0.05, 0, 1.52, 0, '#8d9197', 0, 0);
      for (let k = 0; k < 8; k++) S.box(0.09, 0.62 + 0.25 * h2(k, n0 + 3), 0.44, -1.26 + k * 0.36, 1.46 - (0.62 + 0.25 * h2(k, n0 + 3)), 0, garb[(k + n0) % garb.length], 0, 0.1); });
    S.box(2.0, 0.1, 0.55, 6.3, 0.56, 5.6, '#8a6a4f', 0, 0); for (const sx of [-0.8, 0.8]) S.box(0.1, 0.42, 0.5, 6.3 + sx, 0.14, 5.6, '#3a3b40');
    lamp(c, 7.4, 2.4, 3.0); tree(S, -7.5, 0.2, 0.85, '#73894a');
    [[-0.4, 3.2, '#e8dcc8'], [4.6, 3.4, '#4f6b8a']].forEach(([x, z, cl]) => person(S, x, z, cl));
  },

  // AIM (씨그로 · 리트머스): a small glass office for a financial investment service, a ticker band over the door and a chart board out front
  aim(c) { const { S, G, X, st } = c, W = st.w; pad(c, '#d6d3cc'); S.box(W - 1.6, 0.04, 6, 0, 0.14, 3.7, '#c4c0b6', 0, 0);
    const bx = -1.6, bz = -3.6, bw = 10.4, bd = 6.0, fz = bz + bd / 2, fr = '#2c3138';
    S.box(bw, 0.5, bd, bx, 0.14, bz, '#9aa0a6');                                    // plinth
    for (const [y, hh] of [[0.64, 2.5], [3.34, 2.4]]) {                              // two glazed floors
      for (const sx of [-1, 1]) S.box(0.22, hh, bd, bx + sx * (bw / 2 - 0.11), y, bz, fr);
      X.box(bw - 0.44, hh - 0.2, 0.06, bx, y + 0.1, fz - 0.03, '#bcd3e2'); X.box(bw - 0.44, hh - 0.2, 0.06, bx, y + 0.1, bz - bd / 2 + 0.03, '#bcd3e2');
      S.box(bw, 0.2, bd, bx, y + hh, bz, '#e9e6df', 0, 0);
      for (let k = -2; k <= 2; k++) S.box(0.1, hh, 0.12, bx + k * 2.0, y, fz, fr, 0, 0);
    }
    S.box(bw + 0.3, 0.3, bd + 0.3, bx, 5.94, bz, '#30353c', 0, 0);                  // roof slab
    G.box(bw - 1.2, 0.34, 0.08, bx, 2.82, fz + 0.06, '#3fc27a');                     // ticker band between the floors
    for (let k = 0; k < 9; k++) G.box(0.5, 0.08, 0.04, bx - 4 + k * 1.0, 2.95 - 0.1 * (k % 3), fz + 0.12, k % 3 === 1 ? '#e45b5b' : '#f1ede3');
    G.box(1.6, 2.1, 0.06, bx, 0.64, fz + 0.04, WARM);                                // lit doorway
    // chart board: a framed screen on two legs with candle bars rising to the right
    c.at(-5.4, 0.14, 1.6, 0.35, () => { for (const sx of [-1, 1]) S.box(0.14, 1.6, 0.14, sx * 1.6, 0, 0, fr, 0, 0); S.box(3.6, 2.3, 0.18, 0, 1.5, 0, fr, 0, 0); G.box(3.3, 2.0, 0.04, 0, 1.65, 0.1, '#16222c');
      const hs = [0.5, 0.8, 0.6, 1.0, 0.9, 1.3, 1.2, 1.6]; hs.forEach((h, k) => G.box(0.22, h * 0.9, 0.03, -1.3 + k * 0.37, 1.85, 0.13, k && h < hs[k - 1] ? '#e45b5b' : '#3fc27a')); });
    S.box(2.0, 0.1, 0.55, 5.6, 0.56, 3.4, '#8a6a4f', 0, 0); for (const sx of [-0.8, 0.8]) S.box(0.1, 0.42, 0.5, 5.6 + sx, 0.14, 3.4, '#3a3b40');
    lamp(c, 7.2, 1.6, 3.0); tree(S, -7.4, -5.6, 0.8, '#6f8a4c');
    [[-1.0, 3.0, '#2f5f8f'], [2.2, 3.6, '#e8dcc8'], [4.2, 4.6, '#3f4a57']].forEach(([x, z, cl]) => person(S, x, z, cl));
  },

  butlerlee(c) { const { S, G, st } = c, W = st.w, D = st.d; pad(c, '#dccdb1');
    S.box(W - 6, 0.04, D - 6, 0, 0.14, 0, '#e3d6bc', 0, 0);
    // stone wall with tiled cap
    const wl = (ax, az, bx, bz) => { S.slab(ax, 0.89, az, bx, 0.89, bz, 0.7, 1.5, '#b4ab9b'); S.slab(ax, 0.3, az, bx, 0.3, bz, 0.84, 0.36, '#9c9486'); S.slab(ax, 1.74, az, bx, 1.74, bz, 1.1, 0.2, '#474a50'); S.slab(ax, 1.9, az, bx, 1.9, bz, 0.5, 0.16, '#585c64');
      const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 1.1), nx = -(bz - az) / L, nz = (bx - ax) / L; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, s = i % 2 ? 1 : -1; S.box(0.62, 0.34, 0.06, lerp(ax, bx, t) + nx * 0.36 * s, 0.55 + h2(i, n) * 0.7, lerp(az, bz, t) + nz * 0.36 * s, h2(i, 7) > 0.5 ? '#c5bcab' : '#9f9789', Math.atan2(nx, nz) + Math.PI / 2, 0); } };
    const hx = W / 2 - 1.3, hz = D / 2 - 1.3; wl(-hx, -hz, hx, -hz); wl(-hx, -hz, -hx, hz); wl(hx, -hz, hx, hz); wl(-hx, hz, -2.6, hz); wl(2.6, hz, hx, hz);
    // gate
    c.at(0, 0, hz, 0, () => { for (const s of [-1, 1]) { S.box(0.4, 3.3, 0.4, s * 2.2, 0.14, 0, '#5a3e2c'); S.box(1.9, 2.7, 0.14, s * 1.05, 0.3, 0.05 + (s > 0 ? 0.5 : 0), '#6b4a35', s > 0 ? -0.5 : 0); }
      S.box(5.2, 0.3, 0.5, 0, 3.3, 0, '#5a3e2c', 0, 0); S.push(hanokRoofGeo(7.4, 3.6, 1.0, 0.45), null, 0, 3.62, 0); S.box(3.2, 0.24, 0.3, 0, 4.56, 0, '#d4cfc2', 0, 0); G.box(0.2, 0.32, 0.2, -2.2, 2.6, 0.5, '#ffb45e'); G.box(0.2, 0.32, 0.2, 2.2, 2.6, 0.5, '#ffb45e'); });
    // houses
    c.at(-4.5, 0, -9.8, 0, () => hanok(c, 15, 5.6, { open: [2, 3], chimney: 6.4 }));
    c.at(-14.6, 0, -0.6, Math.PI / 2, () => hanok(c, 9.5, 5.0, { open: [1] }));
    c.at(12.2, 0, -3.4, -Math.PI / 2, () => hanok(c, 10.5, 5.0, { open: [2], chimney: -4 }));
    c.at(-13.4, 0, 10.2, Math.PI / 2, () => hanok(c, 6.4, 4.4, { open: [], hr: 1.7 }));
    // courtyard
    for (let k = 0; k < 10; k++) S.cyl(0.52, 0.52, 0.07, Math.sin(k * 1.3) * 0.45, 0.16, 12.6 - k * 1.75, '#a9a296', 7, 0);
    for (let k = 0; k < 6; k++) S.cyl(0.45, 0.45, 0.07, 1.6 + k * 1.35, 0.16, -3.4 + Math.sin(k) * 0.3, '#a9a296', 7, 0);
    S.box(4.6, 0.32, 3.2, 5.6, 0.14, -12.2, '#b0a99b'); [[4, -13, .5], [5, -13.1, .42], [6, -13, .55], [7.1, -13, .4], [4.3, -11.9, .38], [5.3, -11.8, .5], [6.4, -11.8, .36], [7.3, -11.9, .46], [4.9, -10.9, .3], [6, -10.9, .34]].forEach(([x, z, r], k) => { S.sph(r, x, 0.46 + r * 1.05, z, k % 3 ? '#5c3b2c' : '#6d4735', 1.15, 1); S.cyl(r * 0.62, r * 0.7, 0.1, x, 0.46 + r * 2.15, z, '#4a2f24', 8, 0); });
    const pine = (x, z, s) => { S.beam(x, 0.14, z, x + 0.5 * s, 2.2 * s, z + 0.2 * s, 0.34 * s, '#6a4b3a'); S.beam(x + 0.5 * s, 2.2 * s, z + 0.2 * s, x - 0.3 * s, 4.2 * s, z - 0.2 * s, 0.26 * s, '#6a4b3a'); S.beam(x + 0.3 * s, 2.8 * s, z, x + 1.8 * s, 3.4 * s, z + 0.6 * s, 0.16 * s, '#6a4b3a');
      S.sph(1.7 * s, x - 0.4 * s, 4.6 * s, z - 0.2 * s, '#4f6a3c', 0.42, 1); S.sph(1.3 * s, x + 1.9 * s, 3.7 * s, z + 0.7 * s, '#56723f', 0.4, 1); S.sph(1.1 * s, x - 1.3 * s, 3.9 * s, z + 0.9 * s, '#4a6539', 0.4, 0); S.sph(0.9 * s, x + 0.3 * s, 5.3 * s, z - 0.5 * s, '#56723f', 0.45, 0); };
    pine(5.2, 7.2, 1.15); pine(-6.4, 9.6, 0.9); pine(15.4, 10.6, 0.8);
    S.cyl(0.5, 0.6, 0.26, 6.6, 0.14, 1.4, '#a9a296', 8); S.cyl(0.16, 0.2, 1.1, 6.6, 0.4, 1.4, '#a9a296', 6); S.box(0.62, 0.2, 0.62, 6.6, 1.5, 1.4, '#a9a296', 0, 0); G.box(0.42, 0.42, 0.42, 6.6, 1.7, 1.4, '#ffc27a'); S.cone(0.62, 0.5, 6.6, 2.12, 1.4, '#8f887b', 4, 0);
    S.cyl(2.0, 2.0, 0.07, -4.6, 0.14, 3.6, '#6aa6b0', 16, 0); for (let k = 0; k < 11; k++) { const a = k * 0.571; S.sph(0.32 + h2(k, 13) * 0.24, -4.6 + Math.cos(a) * 2.05, 0.3, 3.6 + Math.sin(a) * 2.05, k % 2 ? '#a8a296' : '#8f887b', 0.7, 0); }
    S.box(2.8, 0.12, 1.9, 2.2, 0.5, 2.2, '#a97f55', 0, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.box(0.14, 0.36, 0.14, 2.2 + sx * 1.2, 0.14, 2.2 + sz * 0.75, '#6b4a35');
    S.cyl(0.7, 0.75, 0.7, 8.6, 0.14, 7.8, '#a8a296', 10); S.cyl(0.55, 0.55, 0.06, 8.6, 0.8, 7.8, '#3d4a4e', 10, 0);
    for (let k = 0; k < 8; k++) S.sph(0.6 + h2(k, 23) * 0.25, 4.5 + k * 1.5, 0.62, hz - 1.1, k % 2 ? '#6c8448' : '#7b9150', 0.75, 0); for (let k = 0; k < 5; k++) S.sph(0.6, hx - 1.1, 0.62, 5.2 + k * 1.5, k % 2 ? '#7b9150' : '#6c8448', 0.75, 0);
    flag(c, 4.2, hz + 0.9, 5.5);
    c.at(8.8, 0, 11.2, -0.5, () => { c.screen(8, 4.5, 0, 1.5, 0, 0); S.push(hanokRoofGeo(10, 2.6, 0.7, 0.35), null, 0, 6.5, -0.1); });
    [[-1.5, 1.6, '#e8dcc8'], [3.4, -4.4, '#7f927b'], [0.6, 9.5, '#4f6b8a'], [-8.4, -5.6, '#c9a36a']].forEach(([x, z, cl]) => person(S, x, z, cl));
  },

  touchpoint(c) { const { S, G, X, st } = c; pad(c, '#d0cabc');
    for (let i = 0; i < 6; i++) S.box(0.1, 0.02, st.d - 1.6, -9 + i * 3.6, 0.2, 0, '#bfb9ab', 0, 0);
    // studio with a mono-pitch roof and solar panels
    S.box(9, 3.3, 5.6, -4.6, 0.14, -4.8, '#484b50'); S.prism([[-3.1, 0], [3.1, 0], [3.1, 1.5], [-3.1, 0.3]], 9.6, '#dbd7ce', -4.6, 3.44, -4.8, Math.PI / 2);
    G.box(5.2, 2.3, 0.08, -6.2, 0.6, -1.97, WARM); for (let k = 0; k <= 3; k++) S.box(0.09, 2.3, 0.12, -8.8 + k * 1.73, 0.6, -1.94, '#2f3236', 0, 0);
    S.box(2.6, 3.3, 0.14, -1.6, 0.14, -1.96, '#b98a5e'); S.box(1.0, 2.3, 0.1, -1.4, 0.14, -1.88, '#2f3236'); G.box(0.25, 1.6, 0.06, -2.4, 0.5, -1.86, WARM2);
    for (let k = 0; k < 3; k++) S.push(new THREE.BoxGeometry(2.3, 0.08, 2.6), '#2e4563', -7.4 + k * 2.6, 4.75, -5.2, 0.19, 0, 0, 0);
    // lattice antenna
    const ax = 7.4, az = -5.8, AH = 10.5, hw = y => lerp(0.75, 0.22, (y - 0.14) / AH);
    for (let k = 0; k < 6; k++) { const y0 = 0.14 + k * AH / 6, y1 = y0 + AH / 6, a = hw(y0), b = hw(y1), cl = k % 2 ? '#f1eee7' : '#bd5a4c';
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.beam(ax + sx * a, y0, az + sz * a, ax + sx * b, y1, az + sz * b, 0.1, cl);
      S.beam(ax - a, y0, az + a, ax + b, y1, az + b, 0.05, cl); S.beam(ax + a, y0, az - a, ax + b, y1, az + b, 0.05, cl); S.beam(ax - a, y0, az - a, ax - b, y1, az + b, 0.05, cl); S.beam(ax - a, y0, az - a, ax + b, y1, az - b, 0.05, cl); }
    S.beam(ax, AH, az, ax, AH + 2.2, az, 0.07, '#d9d6cf'); G.sph(0.15, ax, AH + 2.3, az, '#ff6a4a', 1, 0);
    S.push(new THREE.ConeGeometry(0.7, 0.35, 12, 1, true), '#eceae3', ax - 0.7, 7.4, az + 0.2, 0, 0, -Math.PI / 2, 0); S.box(1.6, 1.2, 1.2, ax - 2.3, 0.14, az, '#c5c7c2');
    // geodesic dome + planters
    { const dx = -6.2, dz = 4.6, R = 1.9, ico = new THREE.IcosahedronGeometry(R, 1), p = ico.attributes.position, seen = new Set();
      for (let t = 0; t < p.count; t += 3) for (let e = 0; e < 3; e++) { const a = t + e, b = t + (e + 1) % 3, A = [p.getX(a), p.getY(a), p.getZ(a)], B = [p.getX(b), p.getY(b), p.getZ(b)]; if (A[1] < -0.3 || B[1] < -0.3) continue; const k1 = A.map(v => v.toFixed(2)).join(), k2 = B.map(v => v.toFixed(2)).join(), key = k1 < k2 ? k1 + k2 : k2 + k1; if (seen.has(key)) continue; seen.add(key); S.beam(dx + A[0], 0.5 + A[1], dz + A[2], dx + B[0], 0.5 + B[1], dz + B[2], 0.06, '#f1eee7'); }
      X.push(new THREE.SphereGeometry(R * 0.97, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2 + 0.1), '#cfe6e0', dx, 0.5, dz, 0, 0, 0, 0); S.cyl(R * 0.98, R * 0.98, 0.3, dx, 0.14, dz, '#b9b3a6', 14); G.sph(0.18, dx, 1.7, dz, WARM3, 1, 0); }
    for (let i = 0; i < 2; i++) { const x = -1.6 + i * 3.0, z = 5.9; S.box(2.4, 0.45, 1.5, x, 0.14, z, '#a68562'); for (let k = 0; k < 5; k++) for (let m = 0; m < 2; m++) S.cone(0.15, 0.4 + ((k + m) % 3) * 0.12, x - 0.9 + k * 0.45, 0.59, z - 0.3 + m * 0.6, m ? '#86a455' : '#6f8f4a', 5, 0.3); }
    lamp(c, 0.6, -1.0, 2.8); flag(c, -st.w / 2 + 1.0, 7.4, 4.6);
    c.screen(6.0, 3.75, 5.6, 1.3, 2.0, -0.32);
    person(S, 1.8, 3.0, '#3f4a57'); person(S, -3.2, 1.2, '#e8dcc8');
  },

  'hidden-local'(c) { const { S, G, st } = c, W = st.w, D = st.d; pad(c, '#a9a676');
    // Jeju basalt walls round the yard, open at the gate on the road side
    const rock = (x, z, k) => S.sph(0.42 + 0.12 * h2(k, 5), x, 0.44 + 0.1 * h2(k, 9), z, ['#4a4b4f', '#5a5b5e', '#3e3f43'][k % 3], 0.8, 0);
    let k = 0; for (let x = -W / 2 + 0.6; x <= W / 2 - 0.5; x += 0.72) { rock(x, D / 2 - 0.6, k++); if (Math.abs(x) > 1.9) rock(x, -D / 2 + 0.6, k++); }
    for (let z = -D / 2 + 1.3; z <= D / 2 - 1.2; z += 0.72) { rock(-W / 2 + 0.6, z, k++); rock(W / 2 - 0.6, z, k++); }
    // stone house with a rope-tied thatched roof
    const hx0 = -4.6, hz0 = -3.4; S.box(7.2, 2.2, 4.4, hx0, 0.14, hz0, '#5b5c60'); for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) S.box(0.7, 0.5, 0.06, hx0 - 3.2 + i * 0.8, 0.3 + j * 0.62, hz0 + 2.22, '#48494d', 0, 0);
    G.box(1.3, 1.0, 0.07, hx0 - 2.0, 1.0, hz0 + 2.26, WARM); G.box(1.3, 1.0, 0.07, hx0 + 2.2, 1.0, hz0 + 2.26, WARM2); S.box(1.0, 1.8, 0.1, hx0 + 0.1, 0.14, hz0 + 2.26, '#6b4a35');
    { const g = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(4.5, 1.9, 3.1); S.push(g, '#c8a65a', hx0, 2.3, hz0, 0, 0, 0, 0.35); }
    for (let i = -2; i <= 2; i++) for (let s = 0; s < 6; s++) { const a0 = s / 6 * Math.PI, a1 = (s + 1) / 6 * Math.PI, x = hx0 + i * 1.5, f = Math.sqrt(Math.max(0, 1 - (i * 1.5 / 4.5) ** 2)) * 1.03;
      S.beam(x, 2.3 + Math.sin(a0) * 1.9 * f, hz0 - Math.cos(a0) * 3.1 * f, x, 2.3 + Math.sin(a1) * 1.9 * f, hz0 - Math.cos(a1) * 3.1 * f, 0.07, '#6b5a3a'); }
    // tangerine grove
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = 2.4 + i * 2.6, z = 1.6 + j * 2.9; S.cyl(0.09, 0.13, 0.9, x, 0.14, z, '#5f4630', 5); S.sph(0.95, x, 1.55, z, (i + j) % 2 ? '#3f6a37' : '#4a7a3c', 0.85, 1);
      for (let m = 0; m < 7; m++) { const th = m * 0.92 + i + j * 2, ph = -0.25 + 0.3 * (m % 3); S.sph(0.15, x + Math.cos(ph) * Math.cos(th) * 0.9, 1.55 + Math.sin(ph) * 0.78, z + Math.cos(ph) * Math.sin(th) * 0.9, '#f39a2b', 1, 0); } }
    // stone guardian, crates of fruit
    c.at(-7.2, 0, 4.6, 0.3, () => { S.cyl(0.42, 0.5, 1.1, 0, 0.14, 0, '#4c4d51', 8); S.sph(0.46, 0, 1.55, 0, '#56575b', 1.05, 1); S.cyl(0.5, 0.52, 0.16, 0, 1.86, 0, '#3f4044', 8, 0); S.box(0.5, 0.12, 0.12, 0, 0.8, 0.44, '#3f4044', 0, 0); });
    for (let i = 0; i < 3; i++) { S.box(0.9, 0.5, 0.7, -3.6 + i * 1.05, 0.14, 5.6, '#a9825c'); for (let m = 0; m < 4; m++) S.sph(0.17, -3.85 + i * 1.05 + (m % 2) * 0.45, 0.72, 5.45 + (m >> 1) * 0.3, '#f39a2b', 1, 0); }
    lamp(c, 0.4, -0.4, 2.6); flag(c, W / 2 - 1.3, -7.0, 4.4);
    c.screen(6.0, 3.75, 5.3, 1.2, -4.9, -0.2);
    person(S, 0.4, 4.2, '#c8775f'); person(S, -2.2, 0.8, '#e8dcc8');
  },

  'drone-gesture-dss'(c) { const { S, G, st } = c, W = st.w; pad(c, '#8f9296');
    // landing pad
    const px = -3.6, pz = 2.2; S.cyl(4.4, 4.4, 0.1, px, 0.14, pz, '#4b4d52', 28, 0); S.push(new THREE.TorusGeometry(3.6, 0.13, 4, 36), '#f1eee7', px, 0.27, pz, Math.PI / 2, 0, 0, 0);
    S.box(0.34, 0.03, 2.6, px - 0.9, 0.25, pz, '#f1eee7', 0, 0); S.box(0.34, 0.03, 2.6, px + 0.9, 0.25, pz, '#f1eee7', 0, 0); S.box(1.8, 0.03, 0.34, px, 0.25, pz, '#f1eee7', 0, 0);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; G.box(0.2, 0.08, 0.2, px + Math.cos(a) * 4.1, 0.24, pz + Math.sin(a) * 4.1, k % 2 ? '#9fe8ff' : WARM3); }
    // quadcopter hovering above the pad
    c.at(px, 3.3, pz, 0.6, () => { S.box(0.9, 0.3, 1.2, 0, 0, 0, '#2f3236'); S.box(0.5, 0.22, 0.5, 0, -0.22, 0.2, '#55585c'); S.box(2.9, 0.08, 0.14, 0, 0.16, 0, '#55585c', 0.78, 0); S.box(2.9, 0.08, 0.14, 0, 0.16, 0, '#55585c', -0.78, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { S.cyl(0.07, 0.07, 0.24, sx * 1.02, 0.18, sz * 1.02, '#2f3236', 6, 0); S.cyl(0.58, 0.58, 0.03, sx * 1.02, 0.42, sz * 1.02, '#c5c7c2', 12, 0); }
      G.box(0.14, 0.08, 0.06, -0.25, 0.05, 0.62, '#ff6a4a'); G.box(0.14, 0.08, 0.06, 0.25, 0.05, 0.62, '#7fe0b0'); });
    // control hut with a mast camera and a dish
    S.box(5.2, 2.7, 3.6, 5.6, 0.14, -5.2, '#e9e4d9'); S.box(5.6, 0.2, 4.0, 5.6, 2.84, -5.2, '#55585c', 0, 0); G.box(2.6, 1.1, 0.07, 5.0, 1.1, -3.38, WARM); S.box(0.9, 2.0, 0.08, 7.4, 0.14, -3.38, '#2f3236');
    S.cyl(0.05, 0.06, 2.6, 7.6, 3.04, -6.2, '#d9d6cf', 5, 0); S.box(0.5, 0.3, 0.3, 7.6, 5.6, -6.1, '#2f3236'); G.sph(0.1, 7.6, 5.75, -5.9, '#ff6a4a', 1, 0);
    S.push(new THREE.ConeGeometry(0.6, 0.3, 12, 1, true), '#eceae3', 4.2, 3.5, -5.6, -0.6, 0, 0, 0); S.cyl(0.05, 0.05, 0.5, 4.2, 3.04, -5.6, '#8d9197', 5, 0);
    // the pilot steering by hand, a camera on a tripod
    person(S, 3.2, 3.6, '#c8553d'); S.beam(3.05, 0.78, 3.6, 2.5, 1.25, 3.3, 0.09, '#c8553d'); S.sph(0.09, 2.45, 1.3, 3.28, '#e6c6a4', 1, 0);
    for (let k = 0; k < 3; k++) { const a = k * 2.094; S.beam(5.0, 1.2, 4.6, 5.0 + Math.cos(a) * 0.5, 0.14, 4.6 + Math.sin(a) * 0.5, 0.05, '#3a3b40'); } S.box(0.34, 0.24, 0.3, 5.0, 1.2, 4.6, '#2f3236'); G.box(0.12, 0.12, 0.04, 5.0, 1.26, 4.44, '#9fe8ff');
    // windsock, spare drone on a bench, cases
    S.cyl(0.05, 0.06, 4.2, -8.6, 0.14, -6.4, '#dcd8cf', 5, 0); S.push(new THREE.ConeGeometry(0.34, 1.5, 8, 1, true), '#ff6a4a', -7.85, 4.2, -6.4, 0, 0, -Math.PI / 2, 0);
    S.box(2.2, 0.7, 1.0, 8.2, 0.14, 2.6, '#8a6a4f'); S.box(0.7, 0.14, 0.7, 8.0, 0.84, 2.6, '#2f3236'); S.box(1.1, 0.5, 0.7, 7.6, 0.14, 5.2, '#3f4a57'); S.box(0.9, 0.4, 0.6, 8.6, 0.14, 5.6, '#c5c7c2');
    lamp(c, -8.6, 6.6, 2.8); lamp(c, 1.6, -2.6, 2.8); flag(c, W / 2 - 1.1, 7.2, 4.4);
    c.screen(6.0, 3.75, -4.6, 1.2, -5.6, 0.22);
  },

  'regression-dss'(c) { const { S, G, st } = c, W = st.w, D = st.d; pad(c, '#cfc9bb');
    for (let i = 0; i < 6; i++) S.box(0.1, 0.02, D - 1.6, -8.5 + i * 3.4, 0.2, 0, '#bdb7a9', 0, 0);
    // observatory: drum, split dome, telescope
    const ox = -5.2, oz = -3.4; S.cyl(2.7, 2.8, 2.6, ox, 0.14, oz, '#ece8df', 18); S.cyl(2.85, 2.85, 0.25, ox, 2.74, oz, '#b9b3a6', 18, 0);
    S.push(new THREE.SphereGeometry(2.65, 18, 8, 0.35, Math.PI * 2 - 0.7, 0, Math.PI / 2), '#f4f2ea', ox, 2.95, oz, 0, 1.2, 0, 0.25);
    S.beam(ox, 3.3, oz, ox - 0.36 * 1.7, 5.3, oz + 0.93 * 1.7, 0.5, '#3a3b40'); S.box(0.9, 1.9, 0.1, ox, 0.14, oz + 2.76, '#5b4636'); G.box(0.8, 0.5, 0.07, ox + 1.5, 1.4, oz + 2.3, WARM, 0.55);
    // data garden: sample points on posts with the fitted line running through them
    c.at(1.0, 0, 3.6, 0.1, () => { S.box(8.8, 0.25, 2.6, 3.5, 0.14, 0, '#8d9197'); S.box(8.4, 0.08, 0.08, 3.5, 0.39, -1.05, '#f1eee7', 0, 0); S.box(0.08, 4.0, 0.08, -0.6, 0.39, -1.05, '#f1eee7', 0, 0);
      [0.9, 1.5, 1.2, 2.1, 1.9, 2.9, 2.6, 3.5].forEach((y, n) => { const z = (n % 3 - 1) * 0.5; S.cyl(0.04, 0.05, y, n, 0.39, z, '#55585c', 5, 0); S.sph(0.25, n, 0.39 + y, z, ['#5c7791', '#c8775f', '#7f927b', '#d9a05b'][n % 4], 1, 1); });
      S.beam(-0.4, 1.12, 0, 7.4, 4.05, 0, 0.12, '#c8553d'); });
    // instrument mast, server hut
    S.cyl(0.05, 0.07, 4.4, 7.8, 0.14, -6.6, '#d9d6cf', 5, 0); for (let k = 0; k < 3; k++) { const a = k * 2.094; S.beam(7.8, 4.5, -6.6, 7.8 + Math.cos(a) * 0.5, 4.5, -6.6 + Math.sin(a) * 0.5, 0.03, '#8d9197'); S.sph(0.1, 7.8 + Math.cos(a) * 0.5, 4.5, -6.6 + Math.sin(a) * 0.5, '#f1eee7', 1, 0); }
    S.box(3.0, 2.2, 2.4, -7.6, 0.14, 4.6, '#3f4a57'); S.box(3.2, 0.16, 2.6, -7.6, 2.34, 4.6, '#c5c7c2', 0, 0); for (let k = 0; k < 4; k++) G.box(0.1, 0.1, 0.06, -8.5 + k * 0.5, 1.4, 5.82, k % 2 ? '#7fe0b0' : '#9fe8ff');
    lamp(c, -1.2, -0.4, 2.8); lamp(c, 8.6, 6.8, 2.8); flag(c, -W / 2 + 1.1, -7.0, 4.4);
    c.screen(6.0, 3.75, 4.6, 1.2, -4.9, -0.18);
    person(S, 2.6, 6.6, '#3f4a57'); person(S, -2.6, 2.2, '#e8dcc8');
  },
};

/* ---------------------------------------------------------------- island decor: bridges, harbour, title supports, campus, village sign */
const TEXTS = [];   // text quads cut from the sign atlas: { rect:[x,y,w,h] px, w, h, m, layers, step }
const BILLM = new THREE.Matrix4();   // where the billboard face goes
function buildDecor() {
  const f = idFrame(), S = new Builder(f), G = new Builder(f), X = new Builder(f), W = winOf({ S, G }).W;
  for (const r of roads) { const n = r.s.length; let run = 0;
    for (let i = 0; i < n - 1; i++) { const a = r.s[i], b = r.s[i + 1], gap = a.y - sampleH(a.x, a.z); if (gap < 0.7) { run = 0; continue; }
      const w = r.width + 1.3, tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz), nx = -tz / l, nz = tx / l;
      S.slab(a.x, a.y - 0.3, a.z, b.x, b.y - 0.3, b.z, w, 0.6, '#cfc8b9');
      for (const s of [-1, 1]) { S.slab(a.x + nx * s * (w / 2 - 0.12), a.y + 0.5, a.z + nz * s * (w / 2 - 0.12), b.x + nx * s * (w / 2 - 0.12), b.y + 0.5, b.z + nz * s * (w / 2 - 0.12), 0.2, 0.75, '#e0d9ca'); }
      if (run % 6 === 3) { S.push(new THREE.BoxGeometry(w - 0.6, a.y + 3.4, 1.0), '#b9b2a3', a.x, (a.y - 3.4) / 2 - 0.3, a.z, 0, Math.atan2(tx, tz), 0, 0.3); for (const s of [-1, 1]) { const px = a.x + nx * s * (w / 2 - 0.12), pz = a.z + nz * s * (w / 2 - 0.12); S.cyl(0.05, 0.06, 2.2, px, a.y + 0.8, pz, '#4b4c50', 5, 0); G.sph(0.17, px, a.y + 3.05, pz, WARM3, 1, 0); } pool(f, a.x, a.y + 0.1, a.z); }
      run++; } }
  const wlamp = (x, z, y, h = 3.6) => { S.cyl(0.07, 0.1, h, x, y, z, '#4b4c50', 6, 0); S.box(0.5, 0.1, 0.5, x, y + h, z, '#4b4c50', 0, 0); G.sph(0.2, x, y + h - 0.12, z, WARM3, 1, 0); pool(f, x, y, z); };
  // lighthouse on the head of the west breakwater
  { const [x, z] = LH, y = 0.9;
    S.cyl(4.4, 5.0, 3.6, x, -2.6, z, '#a8a093', 14, 0.3); S.cyl(3.4, 3.8, 1.0, x, y, z, '#b9b2a3', 14); S.cyl(1.25, 2.0, 12.5, x, y + 1.0, z, '#f1ede3', 14, 0.12); S.cyl(1.63, 1.8, 2.4, x, y + 3.6, z, '#b85c4a', 14, 0); S.cyl(1.37, 1.5, 2.2, x, y + 8.6, z, '#b85c4a', 14, 0);
    S.cyl(2.0, 1.7, 0.4, x, y + 13.5, z, '#3a3b40', 14, 0); for (let k = 0; k < 10; k++) { const a = k * 0.628; S.cyl(0.04, 0.04, 0.9, x + Math.cos(a) * 1.9, y + 13.9, z + Math.sin(a) * 1.9, '#3a3b40', 4, 0); }
    S.push(new THREE.TorusGeometry(1.9, 0.05, 4, 20), '#3a3b40', x, y + 14.8, z, Math.PI / 2, 0, 0, 0);
    G.cyl(1.0, 1.0, 1.6, x, y + 13.9, z, '#ffe2a8', 10); for (let k = 0; k < 6; k++) { const a = k * 1.047; S.cyl(0.05, 0.05, 1.6, x + Math.cos(a) * 1.03, y + 13.9, z + Math.sin(a) * 1.03, '#3a3b40', 4, 0); }
    S.cone(1.5, 1.4, x, y + 15.5, z, '#b85c4a', 12, 0.2); S.sph(0.2, x, y + 17.0, z, '#3a3b40', 1, 0); S.box(0.8, 1.7, 0.1, x - 1.2, y + 1.0, z - 1.62, '#5b4636', 0.6); }
  // breakwaters: armour rock either side of a concrete walkway
  const mole = P => P.forEach((p, i) => { const q = P[Math.min(i + 1, P.length - 1)], o = P[Math.max(i - 1, 0)], tx = q.x - o.x, tz = q.z - o.z, l = Math.hypot(tx, tz) || 1, nx = -tz / l, nz = tx / l;
    if (i < P.length - 1) { S.slab(p.x, 0.5, p.z, q.x, 0.5, q.z, 3.6, 2.0, '#9a948a'); S.slab(p.x, 1.62, p.z, q.x, 1.62, q.z, 2.5, 0.3, '#d3ccbd'); }
    for (const s of [-1, 1]) for (let m = 0; m < 2; m++) { const k = i * 4 + (s > 0 ? 2 : 0) + m, off = 1.9 + m * 1.5 + h2(k, 3) * 0.6, r = 1.05 + 0.5 * h2(k, 7) - m * 0.15;
      S.sph(r, p.x + nx * s * off + (h2(k, 11) - 0.5), 0.6 - m * 0.55 + 0.3 * h2(k, 13), p.z + nz * s * off + (h2(k, 17) - 0.5), ['#8f8a80', '#a39d92', '#7d786f', '#b1aa9c'][k % 4], 0.72, 0); } });
  mole(BW1); mole(BW2);
  for (const i of [8, 24, 40, 56]) wlamp(BW1[i].x, BW1[i].z, 1.75, 2.4);
  { const e = BW2[BW2.length - 1]; S.cyl(1.5, 1.8, 2.4, e.x, -0.6, e.z, '#a8a093', 10, 0.3); S.cyl(0.14, 0.2, 3.0, e.x, 1.8, e.z, '#f1ede3', 6, 0); S.cyl(0.3, 0.3, 0.5, e.x, 3.2, e.z, '#3d6b4f', 8, 0); G.sph(0.3, e.x, 5.0, e.z, '#7fe0b0', 1, 0); }
  // harbour: quay, piers, sheds, market, crane
  { const x0 = QUAY.x - QUAY.w / 2, x1 = QUAY.x + QUAY.w / 2;
    S.box(QUAY.w, 0.7, QUAY.d, QUAY.x, QY - 0.7, QUAY.z, '#c9c2b3', 0, 0); S.box(QUAY.w + 0.6, 7, 1.2, QUAY.x, QY - 6.9, QZ1 + 0.3, '#a59d90', 0, 0.4); S.box(QUAY.w + 0.6, 0.22, 0.7, QUAY.x, QY, QZ1 + 0.3, '#e9e2d2', 0, 0);
    for (let k = 0, x = x0 + 3; x < x1; x += 6, k++) { S.box(0.5, 2.2, 0.3, x, QY - 2.4, QZ1 + 1.0, '#2f3033', 0, 0); if (k % 2) S.cyl(0.22, 0.3, 0.55, x, QY, QZ1 - 0.7, '#3a3b40', 8, 0); }
    for (let x = x0 + 2; x < x1 - 1; x += 4) S.box(2, 0.03, 0.22, x, QY, QZ1 - 1.7, '#e3c35c', 0, 0);
    for (let x = x0 + 7; x < x1; x += 14.2) wlamp(x, QZ1 - 2.6, QY);
    const pier = (px, len) => { S.box(3, 0.3, len, px, QY - 0.55, QZ1 + 0.9 + len / 2, '#b98f62', 0, 0);
      for (let k = 0; k <= len / 4.4; k++) { const pz = QZ1 + 2 + k * 4.4; for (const s of [-1, 1]) S.cyl(0.16, 0.16, 6.4, px + s * 1.3, -4.4, pz, '#6b4a35', 6, 0.3); if (k % 2 === 0) S.box(3.1, 0.1, 0.18, px, QY - 0.25, pz, '#9b7a5c', 0, 0); }
      S.box(7, 0.3, 2.6, px, QY - 0.55, QZ1 + 0.9 + len + 1.3, '#b98f62', 0, 0); for (const s of [-1, 1]) S.cyl(0.16, 0.16, 6.4, px + s * 3.1, -4.4, QZ1 + 2.2 + len, '#6b4a35', 6, 0.3);
      for (const t of [0.42, 1]) wlamp(px - 1.25, QZ1 + 1 + len * t, QY - 0.25, 1.9); };
    pier(-219, 26); pier(-158, 22);
    // terminal hall with a clock tower
    f.loc.makeTranslation(-203, QY, 5.4); S.box(22, 4.4, 6.6, 0, 0, 0, '#efe6d4'); S.gable(6.6, 22, 2.6, 0, 4.4, 0, '#b5674a', Math.PI / 2, 0.5);
    for (let i = 0; i < 7; i++) { if (i === 3) { S.box(2.2, 2.9, 0.1, 0, 0, 3.34, '#5b4636'); G.box(1.6, 0.5, 0.07, 0, 3.1, 3.34, WARM3); } else G.box(1.8, 1.9, 0.07, -9 + i * 3, 1.0, 3.34, i % 2 ? WARM : WARM2); }
    S.push(new THREE.BoxGeometry(20.5, 0.08, 2.2), '#d8c9b0', 0, 3.3, 4.3, 0.3, 0, 0, 0); for (let i = 0; i < 5; i++) S.cyl(0.07, 0.07, 3.0, -9.8 + i * 4.9, 0, 5.2, '#6b5b4a', 5, 0);
    S.box(3.6, 10.6, 3.6, -12.7, 0, 1.2, '#e6dccb'); S.box(4.0, 0.3, 4.0, -12.7, 10.6, 1.2, '#d3c8b4', 0, 0); S.push(new THREE.ConeGeometry(2.9, 2.9, 4), '#5f6a75', -12.7, 12.35, 1.2, 0, Math.PI / 4, 0, 0.2); S.push(new THREE.CylinderGeometry(1.15, 1.15, 0.12, 18), '#f6f1e7', -12.7, 8.4, 3.02, Math.PI / 2, 0, 0, 0);
    S.box(0.1, 0.72, 0.05, -12.7, 8.4, 3.11, '#2f3033', 0, 0); S.box(0.56, 0.1, 0.05, -12.43, 8.35, 3.11, '#2f3033', 0, 0); G.box(1.0, 1.3, 0.07, -12.7, 4.6, 3.02, WARM2); S.box(1.2, 2.3, 0.1, -12.7, 0, 3.02, '#5b4636');
    for (let i = 0; i < 3; i++) { S.box(2.0, 0.1, 0.55, -6 + i * 5.2, 0.42, 6.5, '#8a6a4f', 0, 0); S.box(0.1, 0.42, 0.5, -6.8 + i * 5.2, 0, 6.5, '#3a3b40'); S.box(0.1, 0.42, 0.5, -5.2 + i * 5.2, 0, 6.5, '#3a3b40'); }
    // warehouse
    f.loc.makeTranslation(-172, QY, 5.2); S.box(13, 5, 6.4, 0, 0, 0, '#9db0b4'); S.gable(6.4, 13, 1.7, 0, 5, 0, '#5f6a75', Math.PI / 2, 0.4); S.box(3.6, 3.7, 0.1, -3.1, 0, 3.24, '#6f7f84'); S.box(3.6, 3.7, 0.1, 3.1, 0, 3.24, '#586a70'); G.box(10, 0.3, 0.07, 0, 4.15, 3.24, WARM3);
    for (let i = 0; i < 12; i++) S.box(0.06, 5, 0.06, -6 + i * 1.09, 0, 3.22, '#8a9da1', 0, 0);
    // market stalls with striped awnings
    f.loc.makeTranslation(-190, QY, 12.4); for (let s = 0; s < 3; s++) { const x = s * 4.6, ca = ['#c8775f', '#7f927b', '#e8c98f'][s]; S.box(3.2, 1.0, 1.3, x, 0, 0, '#8a6a4f'); S.box(3.4, 0.1, 1.5, x, 1.0, 0, '#e9dfcd', 0, 0);
      for (let i = 0; i < 6; i++) S.push(new THREE.BoxGeometry(0.6, 0.07, 2.2), i % 2 ? ca : '#f1e6d3', x - 1.5 + i * 0.6, 2.75, 0.2, 0.28, 0, 0, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) S.cyl(0.05, 0.05, 2.6 - sz * 0.3, x + sx * 1.6, 0, sz * 0.85 + 0.2, '#3a3b40', 4, 0);
      for (let m = 0; m < 5; m++) S.sph(0.2, x - 1.1 + m * 0.55, 1.22, 0.1 * (m % 2), ['#f39a2b', '#c8553d', '#9fb8c4'][(m + s) % 3], 0.8, 0); G.sph(0.14, x, 2.4, 0.4, WARM3, 1, 0); }
    // crates, barrels, nets and a small derrick at the east end
    f.loc.makeTranslation(-151, QY, 5.0); [[0, 0, 0, '#c8553d'], [4.2, 0, 0.3, '#5c7791'], [0.6, 1.7, 0.1, '#d9a05b'], [8.6, 0, -0.2, '#7f927b'], [4.6, 1.7, 0.2, '#e6dccb']].forEach(([x, y, z, cl]) => { S.box(3.8, 1.7, 1.9, x, y, z, cl); S.box(3.86, 0.12, 1.96, x, y + 1.58, z, '#3a3b40', 0, 0); });
    for (let k = 0; k < 5; k++) S.cyl(0.42, 0.42, 1.0, -3.4 + (k % 3) * 0.95, 0, 3.6 + (k > 2 ? 0.9 : 0), k % 2 ? '#5c7791' : '#a9825c', 10);
    S.cyl(0.9, 1.0, 0.4, 3.6, 0, 6.2, '#3d6b4f', 10); S.sph(0.6, 6.2, 0.5, 6.4, '#d9a05b', 0.7, 1);
    f.loc.makeTranslation(-141.5, QY, QZ1 - 2.4); S.box(2.2, 0.7, 2.2, 0, 0, 0, '#55585c'); S.cyl(0.26, 0.34, 7.2, 0, 0.7, 0, '#e3c35c', 8); S.beam(0, 7.6, 0, -1.4, 6.6, 8.2, 0.26, '#e3c35c'); S.beam(0, 7.9, -1.6, 0, 7.6, 0, 0.3, '#55585c'); S.beam(0, 8.8, 0, -1.4, 6.6, 8.2, 0.05, '#3a3b40'); S.beam(0, 7.9, 0, 0, 8.8, 0, 0.16, '#e3c35c');
    S.beam(-1.4, 6.6, 8.2, -1.4, 2.6, 8.2, 0.05, '#3a3b40'); S.box(0.9, 0.8, 0.9, -1.4, 1.8, 8.2, '#a9825c'); S.box(1.5, 1.6, 1.5, 0.2, 0.7, -0.2, '#f1ede3'); G.box(0.9, 0.6, 0.06, 0.2, 1.5, 0.56, WARM);
    f.loc.identity();
    [[-212, 12, '#3f4a57'], [-198, 13.5, '#e8dcc8'], [-186, 13.95, '#c8775f'], [-176, 11, '#4f6b8a'], [-164, 13, '#e8dcc8'], [-148, 12, '#3f4a57'], [-224, 9, '#b86a72'], [-181.5, 14.0, '#7f927b']].forEach(([x, z, cl]) => person(S, x, z, cl, QY));
    for (const x of [-230, -226.5, -133.5 - 4]) tree(S, x, 4.2, 1.1, '#6f8a45', QY - 0.1);
  }
  // helipad: a round concrete pad with the standard markings (white rim, yellow touchdown circle, white H), green edge lights and a windsock
  { const R = HPAD.r, WH = '#f3f1ea'; f.loc.makeTranslation(HPAD.x, PADY, HPAD.z);
    S.cyl(R + 0.5, R + 1.1, 1.5, 0, -1.56, 0, '#a59d90', 40, 0.3); S.cyl(R, R, 0.06, 0, -0.06, 0, '#8b8983', 48, 0);
    for (const [r0, r1, col] of [[R - 0.75, R - 0.3, WH], [4.05, 4.4, '#e3c35c']]) S.push(new THREE.RingGeometry(r0, r1, 64), col, 0, 0.04, 0, -Math.PI / 2, 0, 0, 0);
    for (const s of [-1, 1]) S.box(0.62, 0.04, 4.4, s * 1.35, 0, 0, WH, 0, 0); S.box(2.7, 0.04, 0.62, 0, 0, 0, WH, 0, 0);
    for (let k = 0; k < 12; k++) { const a = (k + 0.5) * Math.PI / 6, x = Math.cos(a) * (R + 0.15), z = Math.sin(a) * (R + 0.15); S.cyl(0.1, 0.13, 0.1, x, -0.06, z, '#3a3b40', 8, 0); G.sph(0.1, x, 0.1, z, '#6ff0a8', 1, 0); }
    const wx = R + 2.6, wz = 1 - R; S.cyl(0.06, 0.08, 4.6, wx, -0.3, wz, '#dcd8cf', 6, 0);
    for (let k = 0; k < 4; k++) S.push(new THREE.CylinderGeometry(0.34 - k * 0.055, 0.4 - k * 0.055, 0.5, 8, 1, true), k % 2 ? WH : '#e8642c', wx + 0.3 + k * 0.5, 4.1 - k * 0.03, wz, 0, 0, -Math.PI / 2, 0);
    f.loc.identity(); }
  // moored boats
  const boat = (x, z, ry, sail, col = '#f1ede3') => { f.loc.makeRotationY(ry).setPosition(x, 0, z); S.prism([[-0.9, 0.9], [0.9, 0.9], [0.55, -0.3], [-0.55, -0.3]], 3.2, col, 0, 0, 0, 0, 0.3); S.prism([[-0.9, 0.9], [0.9, 0.9], [0.0, -0.1]], 1.6, col, 0, 0, 2.2, 0, 0.3); S.box(1.5, 0.08, 3.0, 0, 0.84, 0, '#b98f62', 0, 0); S.box(1.0, 0.6, 1.2, 0, 0.9, -0.6, '#e6dccb');
    if (sail) { S.cyl(0.05, 0.06, 5.2, 0, 0.9, 0.5, '#6b4a35', 5, 0); S.box(0.1, 0.1, 2.6, 0, 1.6, -0.7, '#f6efe0', 0, 0); } else G.box(0.3, 0.2, 0.06, 0, 1.2, 0.02, WARM); f.loc.identity(); };
  boat(-222.6, QZ1 + 9, 0.05, true); boat(-215.4, QZ1 + 15, 3.1, false, '#e6dccb'); boat(-222.5, QZ1 + 21, 0.1, false, '#c9d4d6'); boat(-154.4, QZ1 + 8, 3.2, true); boat(-154.5, QZ1 + 16.5, 0, false, '#d9c9a8'); boat(-161.6, QZ1 + 13, 3.1, false, '#f1ede3');
  // highway billboard: footing, monopole, torsion beams, panel frame, catwalks with railings, lamps above and below the face, service ladder
  { const { w, h, lift } = BILL, y0 = sampleH(BILL.x, BILL.z) - 0.4, st = '#6f757b', dk = '#33363b', al = '#c9ccce';
    f.loc.makeRotationY(BILL.ry).setPosition(BILL.x, y0, BILL.z);
    S.box(3.0, 0.9, 3.0, 0, 0, -1.3, '#b9b2a3'); S.cyl(0.62, 0.7, lift + h * 0.55, 0, 0.9, -1.3, st, 14, 0.15); S.cyl(0.98, 0.98, 0.16, 0, 0.9, -1.3, dk, 14, 0);
    for (let k = 0; k < 8; k++) { const a = k * 0.785; S.cyl(0.06, 0.06, 0.22, Math.cos(a) * 0.84, 1.0, -1.3 + Math.sin(a) * 0.84, dk, 5, 0); }
    S.box(w * 0.78, 1.0, 1.0, 0, lift + h * 0.5 - 0.5, -1.3, st, 0, 0); S.box(w * 0.5, 0.7, 0.7, 0, lift + h * 0.18, -1.2, st, 0, 0);
    for (let k = 0; k <= 8; k++) { const x = -w / 2 + 0.6 + k * (w - 1.2) / 8; S.box(0.22, h + 0.5, 0.42, x, lift - 0.25, -0.42, dk, 0, 0); S.beam(x, lift + h * 0.5, -0.8, x, lift + h * 0.9, -0.45, 0.12, st); }
    for (const t of [0.04, 0.5, 0.96]) S.box(w, 0.22, 0.3, 0, lift + h * t - 0.11, -0.3, dk, 0, 0);
    S.box(w, h, 0.28, 0, lift, 0, '#17181b', 0, 0);
    for (const s of [-1, 1]) { S.box(0.2, h + 0.3, 0.42, s * (w / 2 + 0.03), lift - 0.15, 0.02, al, 0, 0); S.box(w + 0.26, 0.2, 0.42, 0, lift + (s > 0 ? h : -0.2), 0.02, al, 0, 0); }
    for (const [z, d] of [[1.0, 1.3], [-1.55, 1.0]]) { const yc = lift - 0.75, zo = z + Math.sign(z) * (d / 2 - 0.06); S.box(w + 1.2, 0.1, d, 0, yc, z, '#4a4d52', 0, 0);
      for (let k = 0; k <= 12; k++) { const x = -w / 2 - 0.5 + k * (w + 1.0) / 12; S.box(0.08, 1.15, 0.08, x, yc + 0.1, zo, al, 0, 0); if (z > 0 && k % 2 === 0) S.beam(x, lift - 0.1, 0.1, x, yc, zo, 0.1, dk); }
      for (const ry of [0.62, 1.2]) S.box(w + 1.1, 0.07, 0.07, 0, yc + ry, zo, al, 0, 0); }
    for (let k = 0; k < 6; k++) { const x = -w / 2 + 3 + k * (w - 6) / 5;
      S.beam(x, lift - 0.7, 1.6, x, lift - 0.95, 3.1, 0.1, dk); S.push(new THREE.BoxGeometry(0.75, 0.3, 0.5), dk, x, lift - 0.85, 3.2, -0.75, 0, 0, 0); G.push(new THREE.BoxGeometry(0.6, 0.06, 0.38), WARM3, x, lift - 0.7, 3.08, -0.75, 0, 0, 0);
      S.beam(x, lift + h + 0.1, 0, x, lift + h + 0.75, 1.5, 0.09, dk); S.push(new THREE.BoxGeometry(0.7, 0.28, 0.48), dk, x, lift + h + 0.62, 1.62, 0.7, 0, 0, 0); G.push(new THREE.BoxGeometry(0.56, 0.06, 0.36), WARM3, x, lift + h + 0.48, 1.5, 0.7, 0, 0, 0); }
    for (const s of [-1, 1]) S.box(0.06, lift - 2.4, 0.06, s * 0.28, 1.6, -2.08, al, 0, 0); for (let y = 1.9; y < lift - 0.9; y += 0.42) S.box(0.6, 0.05, 0.05, 0, y, -2.08, al, 0, 0);
    BILLM.copy(new THREE.Matrix4().makeTranslation(0, lift + h / 2, 0.155).premultiply(f.loc)); pool(f, 0, 0.3, 4); f.loc.identity(); }
  // campus commons: one shared floor and one perimeter wall for Moum, Coffeeting and Matching Admin (west to east, in the order they happened); the sign stays between the last two
  { f.base.makeRotationY(CAMPUS.rot).setPosition(CAMPUS.x, CAMPUS.h + 0.25, CAMPUS.z);
    const X0 = -92.6, X1 = 50.6, Z0 = -20.6, Z1 = 20.6, LX = -46, wall = '#d9d0be', cap = '#f0e8d8';   // LX: the lane between Moum and Coffeeting
    S.box(X1 - X0, 2.6, Z1 - Z0, (X0 + X1) / 2, -2.66, (Z0 + Z1) / 2, '#a79f90', 0, 0.3); S.box(1.5, 0.07, 30, 0, -0.06, 2, '#cdbfa6', 0, 0); S.box(44, 0.07, 3.4, -23, -0.06, -15, '#93a55c', 0, 0);
    S.box(1.5, 0.07, 38, LX, -0.06, 1.6, '#cdbfa6', 0, 0); S.box(42, 0.07, 5.3, -68, -0.06, 17.65, '#93a55c', 0, 0);
    const seg = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), ry = Math.atan2(bx - ax, bz - az); S.box(0.5, 1.0, L, (ax + bx) / 2, -0.06, (az + bz) / 2, wall, ry, 0.2); S.box(0.72, 0.14, L + 0.2, (ax + bx) / 2, 0.94, (az + bz) / 2, cap, ry, 0); };
    const post = (x, z) => { S.box(0.95, 1.7, 0.95, x, -0.06, z, wall); S.box(1.15, 0.16, 1.15, x, 1.64, z, cap, 0, 0); G.sph(0.24, x, 2.02, z, WARM3, 1, 0); pool(f, x, 0, z + 0.9); };
    seg(X0, Z0, X1, Z0); seg(X1, Z0, X1, Z1); seg(X0, Z0, X0, Z1); seg(X0, Z1, LX - 3.6, Z1); seg(LX + 3.6, Z1, -7.6, Z1); seg(7.6, Z1, 25.4, Z1); seg(32.6, Z1, X1, Z1);
    post(LX - 3.6, Z1); post(LX + 3.6, Z1); post(25.4, Z1); post(32.6, Z1);
    for (let x = -42; x < -3; x += 5.6) tree(S, x, -15, 1.05, x % 2 ? '#6f8a45' : '#73894a', -0.06);
    S.box(18, 4.4, 0.8, 0, -0.06, Z1, '#2f3033'); S.box(18.6, 0.24, 1.1, 0, 4.34, Z1, cap, 0, 0); S.box(19, 0.5, 1.4, 0, -0.06, Z1, '#8d857a', 0, 0);
    for (const x of [-6, 0, 6]) { G.box(0.4, 0.12, 0.3, x, 0.46, Z1 + 1.0, WARM3); } pool(f, 0, 0, Z1 + 2.2);
    TEXTS.push({ rect: [0, 346, 560, 110], w: 15.3, h: 3.0, layers: 2, step: 0.06, m: new THREE.Matrix4().makeTranslation(0, 0.78, Z1 + 0.5).premultiply(f.base) });
    f.base.identity(); }
  // lab village: a sign at the entrance and lamps along its lane
  { const x = 166.5, z = -10.5, ry = -0.3; f.loc.makeRotationY(ry).setPosition(x, sampleH(x, z) - 0.2, z);
    for (const s of [-1, 1]) S.cyl(0.18, 0.22, 6.3, s * 5.5, 0, 0, '#6b4a35', 6); S.box(12, 2.9, 0.36, 0, 3.2, 0, '#2f3033'); S.box(12.5, 0.22, 0.8, 0, 6.1, 0, '#d9a05b', 0, 0); for (const s of [-1, 1]) G.box(0.4, 0.12, 0.3, s * 2.8, 0.2, 1.0, WARM3);
    TEXTS.push({ rect: [580, 346, 500, 110], w: 10.6, h: 2.33, layers: 2, step: 0.06, m: new THREE.Matrix4().makeTranslation(0, 3.48, 0.27).premultiply(f.loc) }); pool(f, 0, 0.2, 1.6); f.loc.identity();
    for (const [lx, lz] of [[172.5, -7.2], [191, -0.3], [203.5, -7.2], [216, -0.3], [228.5, -7.6]]) wlamp(lx, lz, sampleH(lx, lz) - 0.1, 3.0); }
  // farmsteads
  FARMS.forEach(([x, z, ry], k) => { const y = sampleH(x, z) - 0.15; f.loc.makeRotationY(ry).setPosition(x, y, z);
    S.box(6.6, 0.4, 5, 0, 0, 0, '#b3ab9c'); S.box(5.4, 2.7, 3.8, 0, 0.4, 0, k % 2 ? '#efe6d4' : '#c9a77c'); S.gable(3.8, 5.4, 1.9, 0, 3.1, 0, k % 2 ? '#b5674a' : '#5f6a75', Math.PI / 2, 0.45); S.box(0.6, 1.6, 0.6, 1.5, 3.8, -0.6, '#a96a4c');
    G.box(1.1, 1.0, 0.06, -1.3, 1.4, 1.93, WARM); G.box(1.1, 1.0, 0.06, 1.3, 1.4, 1.93, WARM2); S.box(0.9, 1.9, 0.08, 0, 0.4, 1.93, '#5b4636'); G.box(0.06, 0.9, 1.0, -2.73, 1.5, 0, WARM2);
    S.box(3.2, 2.0, 2.6, 5.2, 0, -0.6, '#a9825c'); S.push(new THREE.BoxGeometry(3.7, 0.14, 3.1), '#6b5a4a', 5.2, 2.3, -0.6, 0, 0, -0.2, 0);
    for (let i = 0; i < 3; i++) S.cylX(0.75, 1.3, -4.6 - (i % 2) * 0.4, 0.75, -1.6 + i * 1.7, '#d9bf7a', 9, 1.2 + i);
    S.cyl(0.9, 0.9, 3.4, 5.4, 0, 3.2, '#d8d2c5', 10); S.cone(1.0, 0.9, 5.4, 3.4, 3.2, '#8d5640', 10, 0.2); f.loc.identity(); });
  return { S, G, X, W };
}

/* ---------------------------------------------------------------- assemble the world */
const PROJECTS = data.projects, LAB = data.lab, PAST = data.past;
const PBY = Object.fromEntries(PROJECTS.map(p => [p.slug, p])), LBY = Object.fromEntries(LAB.map(l => [l.slug, l])), CBY = Object.fromEntries(PAST.map(c => [c.slug, c]));
for (const k of ORDER) { const s = SITES[k]; s.slug = k; s.p = PBY[k] || null; s.l = LBY[k] || null; s.c = CBY[k] || null; s.accent = (s.p && s.p.accent) || '#e9e2d2'; s.name = (s.p || s.l || s.c).name; s.img = s.c ? null : (s.lab ? s.l : s.p).screen.src; }   // s.c: an earlier job, which has no picture

const MAXAN = Math.min(8, renderer.capabilities.getMaxAnisotropy());
// files: up to three at a time, in four groups by how much the picture needs them: 0 the ground's base textures, 1 the screens
// nearest the opening view, 2 the other screens, 3 the normal maps. Group 3 starts once the first frame is out.
const fileQ = [[], [], [], []]; let fileBusy = 0, fileGate = 2;
const loadImage = (path, tries = 0) => new Promise(ok => { const im = new Image(); im.decoding = 'async';
  im.onload = () => { void (im.decode ? im.decode().catch(() => 0) : Promise.resolve()).then(() => ok(im)); };   // decoded off the main thread, so the upload does not stall a frame
  im.onerror = () => { if (tries < 2) setTimeout(() => loadImage(path, tries + 1).then(ok), 300 * (tries + 1)); else { fail('image ' + path); ok(null); } }; im.src = path; });
const gotAsset = () => { ASSET.got++; if (ASSET.got >= ASSET.total) ASSET.done = true; report(); invalidate(); };
const pumpFiles = () => { while (fileBusy < 3) { const q = fileQ.find((l, g) => g <= fileGate && l.length); if (!q) return; const [path, use] = q.shift(); fileBusy++;
    void loadImage(path).then(im => { fileBusy--; if (dead) return; try { if (im) use(im); } finally { gotAsset(); pumpFiles(); } }); } };
const wantFile = (group, path, use) => { fileQ[group].push([path, use]); pumpFiles(); };
const texOf = (im, srgb) => { const t = new THREE.Texture(im); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
// tiling surface textures (CC0, see public/island/tex/CREDITS.txt). Each uniform starts on one texel of the file's mean colour
// (a flat normal for the normal maps), so the ground and the sea are close to their final colour before the file is in.
const tile = (file, srgb, mean, group) => { const u = { value: new THREE.DataTexture(new Uint8Array([...hx(mean).map(v => Math.round(v * 255)), 255]), 1, 1, THREE.RGBAFormat) }; if (srgb) u.value.colorSpace = THREE.SRGBColorSpace; u.value.needsUpdate = true;
  wantFile(group, '/island/tex/' + file, im => { const t = texOf(im, srgb), flat = u.value; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = MAXAN; renderer.initTexture(t); u.value = t; flat.dispose(); if (u.onFile) u.onFile(); }); return u; };
const TX = { grass: tile('grass.jpg', 1, '#99855b', 0), sand: tile('sand.jpg', 1, '#83745d', 0), rock: tile('rock.jpg', 1, '#624632', 0), forest: tile('forest.jpg', 1, '#938860', 0), asphalt: tile('asphalt.jpg', 1, '#5d5c57', 0),
  grassN: tile('grass_n.jpg', 0, '#8080ff', 3), sandN: tile('sand_n.jpg', 0, '#8080ff', 3), rockN: tile('rock_n.jpg', 0, '#8080ff', 3), waterN: tile('water_n.jpg', 0, '#8080ff', 3) };
undo.push(() => { for (const k in TX) TX[k].value.dispose(); });
ASSET.total = Object.keys(TX).length + new Set(siteList.map(s => s.img).filter(Boolean)).size + 1;   // the surface textures, one picture per site screen, the sign's web font
const ENVM = [], noAO = [];   // drawn in the picture but left out of the ambient-occlusion depth pass (water, sky, leaf cards, glows, things that move)

const veg = scatterExtra(scatter());
await stage('forest');
const groundTex = await bakeGround(2048), detailTex = detailTexture();
await stage('ground');
// what the ground is made of, per texel: r sand, g rock, b forest floor, a wet (shoreline and below)
const splatTex = (() => { const TS = 512, d = new Uint8Array(TS * TS * 4);
  for (let py = 0; py < TS; py++) for (let px = 0; px < TS; px++) { const x = (px / (TS - 1) - 0.5) * EXT, z = (py / (TS - 1) - 0.5) * EXT, h = samp(H, x, z), sl = samp(SL, x, z), ff = samp(FF, x, z), n2 = vnoise(px * 0.17, py * 0.17), o = (py * TS + px) * 4;
    const sand = sstep(2.0, 1.0, h + (n2 - 0.5) * 1.1), rock = sstep(0.86, 1.3, sl + n2 * 0.34) * (h > 1.5 ? 1 : 0);
    d[o] = 255 * sand; d[o + 1] = 255 * rock; d[o + 2] = 255 * sstep(0.45, 0.58, ff) * (1 - sand); d[o + 3] = 255 * sstep(0.62, 0.02, h); }
  const t = new THREE.DataTexture(d, TS, TS, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
// terrain: baked colour for the large picture, tiling photo textures for what it is made of close up
{ const pos = new Float32Array(NV * NV * 3), uv = new Float32Array(NV * NV * 2), idx = new Uint32Array(SEG * SEG * 6);
  for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) { const a = j * NV + i; pos[a * 3] = gx(i); pos[a * 3 + 1] = H[a]; pos[a * 3 + 2] = gx(j); uv[a * 2] = i / SEG; uv[a * 2 + 1] = j / SEG; }
  let k = 0; for (let j = 0; j < SEG; j++) for (let i = 0; i < SEG; i++) { const a = j * NV + i, b = a + NV, c = a + 1, d = b + 1; idx[k++] = a; idx[k++] = b; idx[k++] = c; idx[k++] = b; idx[k++] = d; idx[k++] = c; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  const m = hook(new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1, metalness: 0 }), 'ground', sh => {
    Object.assign(sh.uniforms, { tSplat: { value: splatTex }, tGrass: TX.grass, tGrassN: TX.grassN, tSand: TX.sand, tSandN: TX.sandN, tRock: TX.rock, tRockN: TX.rockN, tForest: TX.forest });
    sh.fragmentShader = must(must(must(must(sh.fragmentShader, '#include <map_pars_fragment>', '#include <map_pars_fragment>\nuniform sampler2D tSplat; uniform sampler2D tGrass; uniform sampler2D tGrassN; uniform sampler2D tSand; uniform sampler2D tSandN; uniform sampler2D tRock; uniform sampler2D tRockN; uniform sampler2D tForest;'),
      '#include <map_fragment>', /* glsl */`#include <map_fragment>
  vec4 sp = texture2D(tSplat, vMapUv); float nearK = smoothstep(460.0, 90.0, length(vViewPosition));
  vec2 uA = vMapUv * 86.0, uB = vMapUv * 21.0;
  vec3 mG = texture2D(tGrass, vec2(0.5), 9.0).rgb, mS = texture2D(tSand, vec2(0.5), 9.0).rgb, mF = texture2D(tForest, vec2(0.5), 9.0).rgb;
  vec3 gB = texture2D(tGrass, uB).rgb / mG, gA = texture2D(tGrass, uA).rgb / mG, fA = texture2D(tForest, uA * 0.8).rgb / mF, sA = texture2D(tSand, uA * 0.7).rgb / mS, sB = texture2D(tSand, uB).rgb / mS;
  vec3 rA = texture2D(tRock, uA * 0.45).rgb, rB = texture2D(tRock, uB * 0.7).rgb;
  vec3 det = mix(mix(vec3(1.0), gB, 0.6), gA * (0.6 + 0.4 * gB), nearK);
  det = mix(det, mix(vec3(1.0), fA, nearK) * (0.82 + 0.18 * gB.g), sp.b); det = mix(det, mix(sB, sA, nearK), sp.r);
  diffuseColor.rgb *= mix(vec3(1.0), det, 0.85);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(rB, rA, nearK) * vec3(1.5, 1.46, 1.36) * (0.45 + 1.6 * dot(diffuseColor.rgb, vec3(0.33))), sp.g * 0.8);
  diffuseColor.rgb *= mix(1.0, 0.58, sp.a * sp.r);`),
      '#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.96, 0.82, sp.g), 0.2, sp.a * sp.r * 0.9);'),
      '#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
  { vec3 nm = mix(texture2D(tGrassN, uA).xyz, texture2D(tSandN, uA * 0.7).xyz, sp.r) * 2.0 - 1.0; vec3 nR = texture2D(tRockN, uA * 0.45).xyz * 2.0 - 1.0; nm = mix(nm, nR * 1.7, sp.g);
    vec3 wn = inverseTransformDirection(normal, viewMatrix); wn = normalize(wn + vec3(nm.x, 0.0, -nm.y) * 0.6 * nearK * (1.0 - 0.6 * sp.b));
    normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); }`); });
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.castShadow = true; scene.add(mesh); }
// roads: asphalt with white edge lines and a dashed yellow centre line; the spine also records its surface height for the traffic
{ const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#5d5e60'; x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 1400; i++) { x.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 250 : 0},${i % 2 ? 240 : 0},0.045)`; x.fillRect(h2(i, 1) * 128, h2(i, 2) * 256, 2, 2); }
  x.fillStyle = 'rgba(40,40,42,0.22)'; x.fillRect(24, 0, 20, 256); x.fillRect(84, 0, 20, 256);
  x.fillStyle = '#d8d6cf'; x.fillRect(5, 0, 5, 256); x.fillRect(118, 0, 5, 256); x.fillStyle = '#e0b83a'; x.fillRect(62, 24, 4, 112);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = MAXAN;
  const geos = roads.map(r => { const s = r.closed ? [...r.s, r.s[0]] : r.s, n = s.length, pos = [], uv = [], nor = [], idx = []; let len = 0; const ls = [0]; for (let i = 1; i < n; i++) { len += Math.hypot(s[i].x - s[i - 1].x, s[i].z - s[i - 1].z); ls.push(len); }
    const rep = Math.max(1, Math.round(len / 7));
    for (let i = 0; i < n; i++) { const p = s[i], a = s[r.closed ? (i - 1 + n - 1) % (n - 1) : Math.max(0, i - 1)], b = s[r.closed ? (i + 1) % (n - 1) : Math.min(n - 1, i + 1)]; let tx = b.x - a.x, tz = b.z - a.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const nx = -tz, nz = tx, hw = r.width / 2;
      const lx = p.x + nx * hw, lz = p.z + nz * hw, rx = p.x - nx * hw, rz = p.z - nz * hw, y = Math.max(p.y, sampleH(lx, lz), sampleH(rx, rz), sampleH(p.x, p.z)) + 0.13; p.ry = y; p.d = ls[i];
      pos.push(lx, y, lz, rx, y, rz); nor.push(0, 1, 0, 0, 1, 0); uv.push(0, ls[i] / len * rep, 1, ls[i] / len * rep); if (i < n - 1) { const q = i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
    r.len = len;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; });
  const mat = hook(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'road', sh => { sh.uniforms.tAsph = TX.asphalt;
    sh.fragmentShader = must(must(sh.fragmentShader, '#include <map_pars_fragment>', '#include <map_pars_fragment>\nuniform sampler2D tAsph;'), '#include <map_fragment>', '#include <map_fragment>\n { vec3 as = texture2D(tAsph, vMapUv * vec2(0.5, 1.0)).rgb; diffuseColor.rgb *= 0.55 + 1.9 * as; }'); });
  const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat); mesh.receiveShadow = true; scene.add(mesh); }
// vegetation: leaf-card trees in four species, shrubs and grass tufts; low-poly stand-ins cast their shadows
const SWAY = { value: 0 };
const leafMat = hook(new THREE.MeshStandardMaterial({ map: leafAtlas(), vertexColors: true, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.8, metalness: 0 }), 'leaf', sh => { sh.uniforms.uSway = SWAY;
  sh.vertexShader = must(must(must(sh.vertexShader, '#include <common>', '#include <common>\nattribute float aLeaf; uniform float uSway; varying float vLeaf;'),
    '#include <color_vertex>', '#include <color_vertex>\n vLeaf = aLeaf;\n#ifdef USE_INSTANCING_COLOR\n vColor.xyz = mix(color.rgb, vColor.xyz, aLeaf);\n#endif'),
    '#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n { float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23; transformed.xz += aLeaf * 0.02 * transformed.y * vec2(sin(uSway * 1.25 + ph + transformed.y * 0.7), cos(uSway * 0.97 + ph * 1.3 + transformed.x)); }\n#endif');
  sh.fragmentShader = must(must(must(sh.fragmentShader, '#include <common>', '#include <common>\nvarying float vLeaf;'),
    '#include <map_fragment>', '{ vec4 tx = texture2D(map, vMapUv); tx.rgb /= max(tx.a, 0.08); tx.a = mix(1.0, min(1.0, tx.a * (1.0 + 1.8 * smoothstep(110.0, 520.0, length(vViewPosition)))), vLeaf); diffuseColor *= tx; }'),
    '#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); });
const proxyMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false });
function plant(geo, list, cols, sy, proxy, lift = -0.12) { if (!list.length) return null; const m = new THREE.InstancedMesh(geo, leafMat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((t, i) => { o.position.set(t.x, t.h + lift, t.z); o.rotation.set((rnd() - 0.5) * 0.1, rnd() * 6.283, (rnd() - 0.5) * 0.1); const s = t.s; o.scale.set(s * rr(0.9, 1.1), s * rr(sy[0], sy[1]), s * rr(0.9, 1.1)); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    c.set(pick(cols)); const k = rr(0.84, 1.16), warm = rr(-0.04, 0.06); c.r = c.r * k + warm * 0.5; c.g *= k; c.b *= k * rr(0.85, 1.05); m.setColorAt(i, c); });
  m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.castShadow = false; m.receiveShadow = true; scene.add(m); noAO.push(m);
  if (proxy) { const sm = new THREE.InstancedMesh(proxy, proxyMat, list.length); sm.instanceMatrix = m.instanceMatrix; sm.castShadow = true; scene.add(sm); }
  return m; }
plant(broadTree(), veg.bl, ['#a3bd58', '#93b053', '#b6c85c', '#a8bb60', '#86a84f', '#c4c663', '#98b454', '#d2c860', '#b0c255'], [0.88, 1.2], PROXY.broad());
plant(tallTree(), veg.ov, ['#b0c75e', '#c0cd62', '#a1bd58', '#d2d368', '#dcd266'], [0.9, 1.25], PROXY.tall());
plant(pineTree(), veg.cf, ['#5f8a4c', '#547d47', '#6b9350', '#5c8554'], [0.95, 1.4], PROXY.pine());
plant(palmTree(), veg.pm, ['#8fb04f', '#9cba55', '#84a64c', '#a8bd58'], [0.85, 1.25], PROXY.palm());
plant(bushCards(), veg.bu, ['#a9bd5c', '#98b154', '#bcc663', '#8aa850'], [0.8, 1.15], PROXY.bush());
plant(tuftCards(), veg.tf, ['#b9c868', '#a6bd5a', '#cfd070', '#93b050', '#d9cc74'], [0.7, 1.3], null, -0.02);
{ const m = new THREE.InstancedMesh(rockGeo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }), veg.rk.length), o = new THREE.Object3D(), c = new THREE.Color();
  veg.rk.forEach((t, i) => { o.position.set(t.x, t.h - 0.12, t.z); o.rotation.set(rnd() * 0.4, rnd() * 6.283, rnd() * 0.4); o.scale.set(t.s * rr(0.9, 1.2), t.s * rr(0.7, 1.2), t.s * rr(0.9, 1.2)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); c.set(pick(['#a39b8c', '#b3ab9b', '#958d80', '#bdb5a3'])); m.setColorAt(i, c); });
  m.castShadow = true; m.receiveShadow = true; scene.add(m); }
const TREES = veg.bl.length + veg.ov.length + veg.cf.length + veg.pm.length;
// sites: painted solids with a roughness / metalness class per element and a fine surface grain, reflective window panes that light up at night
const SOLID = sh => { sh.uniforms.tNoise = { value: detailTex };
  sh.vertexShader = must(must(must(sh.vertexShader, '#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\n if (uv.y > 3.9) vColor.xyz = color.rgb;\n#endif'), '#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vRM;'),
    '#include <fog_vertex>', '#include <fog_vertex>\n { vec4 wp4 = vec4(transformed, 1.0); float ins = 0.0;\n#ifdef USE_INSTANCING\n wp4 = instanceMatrix * wp4; ins = 1.0;\n#endif\n vWP = (modelMatrix * wp4).xyz; vRM = vec3(uv, ins); }');
  sh.fragmentShader = must(must(must(must(sh.fragmentShader, '#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vRM; uniform sampler2D tNoise;'),
    '#include <color_fragment>', /* glsl */`#include <color_fragment>
  float sCls = floor(vRM.y * 0.5 + 0.01), sMetal = vRM.y - 2.0 * sCls, sG = 0.5;
  if (vRM.z < 0.5) { vec3 gn = normalize(cross(dFdx(vWP), dFdy(vWP))); vec3 bw = abs(gn); bw /= (bw.x + bw.y + bw.z);
    sG = texture2D(tNoise, vWP.zy * 0.31).r * bw.x + texture2D(tNoise, vWP.xz * 0.31).r * bw.y + texture2D(tNoise, vWP.xy * 0.31).r * bw.z;
    diffuseColor.rgb *= 0.82 + 0.36 * sG;
    if (sCls > 0.5 && sCls < 1.5 && abs(gn.y) > 0.12 && abs(gn.y) < 0.985) { vec2 td = normalize(vec2(-gn.z, gn.x) + 1e-5); float row = vWP.y * 3.4, cf = fract(dot(vWP.xz, td) * 2.6 + floor(row) * 0.5);
      diffuseColor.rgb *= (0.72 + 0.28 * smoothstep(0.0, 0.32, fract(row))) * (0.9 + 0.1 * smoothstep(0.0, 0.14, cf)); } }`),
    '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vRM.x * (0.84 + 0.32 * sG), 0.04, 1.0);'),
    '#include <metalnessmap_fragment>', 'float metalnessFactor = sMetal;'); };
const solidMat = hook(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide }), 'solid', SOLID);
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.35, 1.35, 1.35) });
const glassMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.42, roughness: 0.06, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide });
const WIN = { value: new THREE.Vector2(0, 0.8) };   // x: how strongly lit panes glow, y: the share of panes that are lit
const winMat = hook(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, metalness: 0.92, envMapIntensity: 1.3 }), 'win', sh => { sh.uniforms.uWin = WIN;
  sh.vertexShader = must(must(sh.vertexShader, '#include <common>', '#include <common>\nvarying vec2 vRM;'), '#include <fog_vertex>', '#include <fog_vertex>\n vRM = uv;');
  sh.fragmentShader = must(must(must(sh.fragmentShader, '#include <common>', '#include <common>\nvarying vec2 vRM; uniform vec2 uWin;'),
    '#include <color_fragment>', '#include <color_fragment>\n vec3 wTint = diffuseColor.rgb; diffuseColor.rgb = vec3(0.46, 0.55, 0.62);'),
    '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += wTint * uWin.x * step(1.0 - uWin.y, vRM.x) * (0.5 + 1.0 * vRM.y);'); });
ENVM.push(winMat);
await stage('land');
const hit = [], anchors = [], ELEMENTS = {}, glowAll = [], glassAll = [], winAll = [], screenMats = [], screenFades = [];
// site screens: dark until the picture is in, then it comes up over 0.4 s (at once with reduced motion). The one white texel keeps
// the material on its textured program from the first frame, so fitting the picture in compiles nothing.
const SCREEN_OFF = new THREE.Color('#15171b'), SCREEN_FADE = 400; let screenLevel = 1;   // screenLevel: how bright a lit screen is at this hour (applyEnv)
const paintScreen = mat => { if (mat.userData.img) mat.color.setScalar(screenLevel * mat.userData.on); else mat.color.copy(SCREEN_OFF); };
const blankTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat); blankTex.colorSpace = THREE.SRGBColorSpace; blankTex.needsUpdate = true; undo.push(() => blankTex.dispose());
// the opening view looks at the chosen site, or comes in over the harbour and passes the sites west to east
const FOCUS = VIEW && SITES[VIEW] ? SITES[VIEW] : VIEW === 'lab' ? LABC : !VIEW || VIEW === 'harbor' ? BILL : VIEW === 'heli' || VIEW === 'jet' ? HPAD : { x: ICX, z: 0 };
const screenJobs = [];
const smallSolid = [];   // the two small career sites share the decor's mesh instead of taking a draw call (and a shadow-pass call) each
function addBuilt({ S, G, X, W }, shadow = true, hold = null, extra = null) { let g = S.merge(); if (g && hold) { hold.push(g); g = null; } if (g && extra && extra.length) g = mergeGeometries([g, ...extra], false); if (g) { const m = new THREE.Mesh(g, solidMat); m.castShadow = shadow; m.receiveShadow = true; scene.add(m); } if (G.geos.length) glowAll.push(G.merge()); if (X.geos.length) glassAll.push(X.merge()); if (W && W.geos.length) winAll.push(W.merge()); }
for (const k of ORDER) { const st = SITES[k], c = winOf(makeCtx(st)); BUILD[k](c); ELEMENTS[k] = c.S.n + c.G.n + c.X.n + c.W.n; addBuilt(c, true, st.small ? smallSolid : null);
  for (const s of c.screens) { const mat = new THREE.MeshBasicMaterial({ color: SCREEN_OFF, map: blankTex }); screenMats.push(mat); const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), mat); m.matrixAutoUpdate = false; m.matrix.copy(s.m); scene.add(m);
    let job = screenJobs.find(j => j.img === st.img); if (!job) screenJobs.push(job = { img: st.img, d: Math.hypot(st.x - FOCUS.x, st.z - FOCUS.z), mats: [] }); job.mats.push(mat); }
  const hb = new THREE.Mesh(new THREE.BoxGeometry(st.w + 3, st.top, st.d + 3)); hb.position.set(st.x, st.h + st.top / 2, st.z); hb.rotation.y = st.rot; hb.updateMatrixWorld(); hb.userData.slug = k; hit.push(hb);
  anchors.push({ slug: k, lab: !!st.lab, v: new THREE.Vector3(st.x, st.h + st.top * 0.62 + 4, st.z) }); }
anchors.push({ slug: 'lab', group: true, v: new THREE.Vector3(LABC.x, LABC.h + 15, LABC.z) });
screenJobs.sort((a, b) => a.d - b.d).forEach((job, n) => wantFile(n < 3 ? 1 : 2, job.img, im => { const t = texOf(im, 1); t.anisotropy = 8; renderer.initTexture(t);
  for (const mat of job.mats) { mat.map = t; mat.userData.img = 1; mat.userData.on = REDUCED ? 1 : 0; paintScreen(mat); if (!REDUCED) screenFades.push({ mat, t0: performance.now() }); } }));
await stage('sites');
addBuilt(buildDecor(), true, null, smallSolid);
if (glowAll.length) { const m = new THREE.Mesh(mergeGeometries(glowAll, false), glowMat); scene.add(m); noAO.push(m); }
if (winAll.length) scene.add(new THREE.Mesh(mergeGeometries(winAll, false), winMat));
if (glassAll.length) { const m = new THREE.Mesh(mergeGeometries(glassAll, false), glassMat); m.renderOrder = 2; scene.add(m); noAO.push(m); }
plant(broadTree(), SITE_TREES, ['#a3bd58', '#93b053', '#a8bb60', '#98b454'], [0.92, 1.08], PROXY.broad(), 0);
// sign atlas: campus sign + village sign as raised letters; drawn with the system font first and again once the web font is in
const SIGN_TXT = { name: 'DOKYUM KIM', l1: '운영 병목을 제품으로 바꿔', l2: '비용·매출을 숫자로 증명하는 0→1 PM', co: '커피팅주식회사', lab: '개인 프로젝트' };
const FONT = '"Pretendard Variable", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const signCv = document.createElement('canvas'); signCv.width = 2048; signCv.height = 512;
const signTex = new THREE.CanvasTexture(signCv); signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = MAXAN;
// the billboard face: black ground, yellow rule and name, the two headline lines in heavy white
const billCv = document.createElement('canvas'); billCv.width = 2048; billCv.height = 640;
const billTex = new THREE.CanvasTexture(billCv); billTex.colorSpace = THREE.SRGBColorSpace; billTex.anisotropy = MAXAN;
function drawSign() { const x = signCv.getContext('2d'); x.clearRect(0, 0, 2048, 512); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.textAlign = 'center';
  const put = (txt, [rx, ry, rw, rh], px, wt, ls = 0) => { x.font = `${wt} ${px}px ${FONT}`; if ('letterSpacing' in x) x.letterSpacing = ls + 'px';
    const m = x.measureText(txt), w = Math.max(1, m.width - ls), sx = clamp((rw - 20) / w, 0.7, 1.2), asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
    x.save(); x.translate(rx + rw / 2 + ls * sx / 2, ry + (rh + asc - desc) / 2); x.scale(sx, 1); x.fillText(txt, 0, 0); x.restore(); };
  put(SIGN_TXT.co, [0, 346, 560, 110], 76, 700); put(SIGN_TXT.lab, [580, 346, 500, 110], 76, 700); signTex.needsUpdate = true;
  const b = billCv.getContext('2d'), BW = 2048, BH = 640, gr = b.createLinearGradient(0, 0, 0, BH); gr.addColorStop(0, '#15171b'); gr.addColorStop(1, '#0b0c0e'); b.fillStyle = gr; b.fillRect(0, 0, BW, BH);
  b.fillStyle = '#ffc62e'; b.fillRect(0, 0, 30, BH); b.fillRect(96, 150, 250, 8); b.textBaseline = 'alphabetic'; b.textAlign = 'left';
  if ('letterSpacing' in b) b.letterSpacing = '13px'; b.font = `900 66px ${FONT}`; b.fillText(SIGN_TXT.name, 94, 118); if ('letterSpacing' in b) b.letterSpacing = '0px';
  let px = 150; const avail = BW - 92 - 70, wide = () => { b.font = `900 ${px}px ${FONT}`; return Math.max(b.measureText(SIGN_TXT.l1).width, b.measureText(SIGN_TXT.l2).width); };
  let sx = avail / wide(); if (sx < 0.84) { px = Math.floor(px * sx / 0.84); sx = avail / wide(); } sx = Math.min(1, sx);
  const m1 = b.measureText(SIGN_TXT.l1), m2 = b.measureText(SIGN_TXT.l2), asc = m1.actualBoundingBoxAscent, desc = Math.max(m2.actualBoundingBoxDescent, 0), lh = px * 1.32, y1 = 178 + (BH - 178 - 40 - (asc + lh + desc)) / 2 + asc;
  BILLTXT.sx = sx; BILLTXT.px = px; BILLTXT.glyph = (m1.actualBoundingBoxAscent + m1.actualBoundingBoxDescent) / BH; b.fillStyle = '#ffffff';
  [[SIGN_TXT.l1, y1], [SIGN_TXT.l2, y1 + lh]].forEach(([t, y]) => { b.save(); b.translate(92, y); b.scale(sx, 1); b.fillText(t, 0, 0); b.restore(); });
  billTex.needsUpdate = true; }
const BILLTXT = { sx: 1, px: 0, glyph: 0 }, BILLN = { value: 0 };
const signMat = new THREE.MeshStandardMaterial({ map: signTex, alphaTest: 0.42, vertexColors: true, roughness: 0.8, metalness: 0, emissive: new THREE.Color('#ffe9c4'), emissiveIntensity: 0.2, side: THREE.DoubleSide });
{ const pos = [], uv = [], col = [], nor = [], idx = [], v = new THREE.Vector3(), nn = new THREE.Vector3(); let n = 0;
  for (const t of TEXTS) { const [rx, ry, rw, rh] = t.rect, u0 = rx / 2048, u1 = (rx + rw) / 2048, v1 = 1 - ry / 512, v0 = 1 - (ry + rh) / 512; nn.set(0, 0, 1).transformDirection(t.m);
    for (let k = t.layers - 1; k >= 0; k--) { const c = k === 0 ? 1 : lerp(0.5, 0.3, k / t.layers);
      [[-t.w / 2, 0, u0, v0], [t.w / 2, 0, u1, v0], [t.w / 2, t.h, u1, v1], [-t.w / 2, t.h, u0, v1]].forEach(([px, py, uu, vv]) => { v.set(px, py, -k * t.step).applyMatrix4(t.m); pos.push(v.x, v.y, v.z); uv.push(uu, vv); col.push(c, c * 0.97, c * 0.92); nor.push(nn.x, nn.y, nn.z); });
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, signMat); m.castShadow = true; scene.add(m); noAO.push(m); }
const billMat = hook(new THREE.MeshStandardMaterial({ map: billTex, emissiveMap: billTex, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: 0.3, roughness: 0.6, metalness: 0 }), 'bill', sh => { sh.uniforms.uBillN = BILLN;
  sh.fragmentShader = must(must(sh.fragmentShader, '#include <common>', '#include <common>\nuniform float uBillN;'), '#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
  { float lk = 0.0; for (int k = 0; k < 6; k++) { float du = (vMapUv.x - (3.0 + 6.0 * float(k)) / 36.0) * 3.2; lk += exp(-(du * du * 9.0 + vMapUv.y * vMapUv.y * 3.2)) + exp(-(du * du * 9.0 + (1.0 - vMapUv.y) * (1.0 - vMapUv.y) * 3.2)); }
    totalEmissiveRadiance *= mix(1.0, 0.3 + 0.6 * lk, uBillN); }`); });
const billFace = new THREE.Mesh(new THREE.PlaneGeometry(BILL.w - 0.5, BILL.h - 0.3), billMat); billFace.matrixAutoUpdate = false; billFace.matrix.copy(BILLM); billFace.receiveShadow = true; scene.add(billFace);
const SIGN_FONT = Object.values(SIGN_TXT).join('');
drawSign();
// the sign's web font counts as one file; with unicode-range subsets only the files holding these letters are fetched
void Promise.race([document.fonts && document.fonts.load ? Promise.all([document.fonts.load('900 64px "Pretendard Variable"', SIGN_FONT), document.fonts.load('700 64px "Pretendard Variable"', SIGN_FONT)]).catch(() => 0) : Promise.resolve(), new Promise(r => setTimeout(r, 6000))]).then(() => { if (dead) return; drawSign(); gotAsset(); });
if (document.fonts && document.fonts.ready) void document.fonts.ready.then(() => { if (dead) return; drawSign(); invalidate(); });
// far islands
{ const geos = []; [[-1700, -2300, 620, 120], [900, -2900, 900, 170], [2600, -1300, 560, 95], [-2900, -300, 700, 130], [-2100, 1900, 520, 80], [2300, 2100, 640, 110], [-600, -3600, 800, 140]].forEach(([x, z, sz, ht], n) => { const g = new THREE.PlaneGeometry(sz * 2, sz * 2, 26, 26); g.rotateX(-Math.PI / 2); const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const px = p.getX(i), pz = p.getZ(i), r = Math.hypot(px / sz, pz / (sz * 0.7)), y = ht * Math.exp(-r * r * 3.2) * (0.45 + 1.1 * fbm(px * 0.004 + n * 9, pz * 0.004 + n * 3, 3)) - 6; p.setY(i, y); c.set(y > ht * 0.4 ? '#73804f' : y > 3 ? '#66783f' : '#c9b78d'); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    g.translate(x, 0, z); g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); geos.push(g); });
  const m = new THREE.Mesh(mergeGeometries(geos, false), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 })); scene.add(m); noAO.push(m); }
// sea: normal-mapped swell and ripples, Fresnel reflection of the sky (with the island's silhouette traced off the height field),
// depth-tinted body with the bed showing through the shallows, sun glitter, shoreline foam
const hTex = (() => { const d = new Uint16Array(NV * NV); for (let i = 0; i < NV * NV; i++) d[i] = THREE.DataUtils.toHalfFloat(H[i]); const t = new THREE.DataTexture(d, NV, NV, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
const seaMat = new THREE.ShaderMaterial({ transparent: true, fog: true, depthWrite: false,
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...HZ, hmap: { value: hTex }, tN: TX.waterN, uRip: { value: 0 }, time: { value: 0 }, uSea: { value: new THREE.Vector3(1, 1, 1) }, uSunCol: { value: new THREE.Vector3(1, 1, 1) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uLand: { value: new THREE.Vector3(0.04, 0.06, 0.03) }, uFoam: { value: 1 } },
  vertexShader: /* glsl */`varying vec3 vW;
#include <fog_pars_vertex>
void main(){ vec4 wp = modelMatrix*vec4(position,1.0); vW = wp.xyz; vec4 mvPosition = viewMatrix*wp; gl_Position = projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
  fragmentShader: /* glsl */`uniform sampler2D hmap; uniform sampler2D tN; uniform float uRip; uniform float time; uniform vec3 uSea; uniform vec3 uSunCol; uniform vec3 uSunDir; uniform vec3 uLand; uniform float uFoam; varying vec3 vW;
#include <common>
#include <fog_pars_fragment>
float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x), mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec2 uv = vW.xz/${EXT.toFixed(1)} + 0.5;
  float h = -11.5; if(uv.x>0.0 && uv.x<1.0 && uv.y>0.0 && uv.y<1.0){ h = texture2D(hmap, uv).r; float e = min(min(uv.x,1.0-uv.x),min(uv.y,1.0-uv.y)); h = mix(-11.5, h, smoothstep(0.0,0.06,e)); }
  float depth = -h;
  vec3 V = cameraPosition - vW; float dist = length(V); V /= dist;
  vec2 p = vW.xz; float t = time;
  vec2 g = (texture2D(tN, p*0.0105 + t*vec2(0.0040, 0.0027)).xy - 0.5)*1.25 + (texture2D(tN, p*0.031 + t*vec2(-0.0085, 0.0060)).xy - 0.5)
         + (texture2D(tN, p*0.097 + t*vec2(0.013, -0.016)).xy - 0.5)*0.8 + (texture2D(tN, p*0.29 + t*vec2(-0.030, 0.022)).xy - 0.5)*0.5;
  float chop = uRip * 0.5 * (0.45 + 0.55*smoothstep(0.3, 5.0, depth)) * (0.55 + 0.45*smoothstep(20.0, 140.0, dist));
  vec3 n = normalize(vec3(g.x*chop, 1.0, g.y*chop));
  float F = 0.02 + 0.98*pow(1.0 - max(dot(n,V),0.0), 5.0);
  vec3 R = reflect(-V, n); R.y = abs(R.y) + 0.02; R = normalize(R);
  vec3 refl = textureCube(hzCube, R).rgb;
  float occ = 0.0; vec2 rd = normalize(R.xz + vec2(1e-5)); float sl = R.y / max(length(R.xz), 0.05);
  for(int i=1;i<=6;i++){ float s = 1.6*float(i*i); float hh = texture2D(hmap, (p + rd*s)/${EXT.toFixed(1)} + 0.5).r; hh += 3.0*smoothstep(1.5, 3.5, hh); occ = max(occ, smoothstep(0.0, 1.2, hh - s*sl)); }
  refl = mix(refl, uLand, occ*0.7);
  vec3 body = mix(vec3(0.17,0.60,0.50), vec3(0.036,0.30,0.40), smoothstep(0.2,4.2,depth)); body = mix(body, vec3(0.010,0.105,0.25), smoothstep(3.0,11.0,depth));
  body *= uSea * (0.92 + 0.16*vn(p*0.05 + t*0.03));
  vec3 Hh = normalize(V + uSunDir); float nh = max(dot(n, Hh), 0.0);
  vec3 spec = uSunCol * (pow(nh, 700.0)*6.0 + pow(nh, 90.0)*0.22) * smoothstep(0.2, 1.5, depth);
  float wob = 0.14*sin(t*0.9 + vn(p*0.25)*6.283);
  float foam = smoothstep(0.66+wob, 0.06+wob, depth) * (0.55 + 0.45*vn(p*1.9 + t*0.4));
  float lap = 0.5 + 0.5*sin(depth*8.0 - t*1.5 + vn(p*0.4)*5.0); foam = max(foam, smoothstep(1.7, 0.4, depth) * lap*lap * 0.4 * vn(p*1.3 - t*0.2));
  float a0 = 1.0 - exp(-max(depth, 0.0)*1.25);
  float A = F + (1.0 - F)*a0;
  vec3 col = (refl*F + body*(1.0 - F)*a0 + spec) / max(A, 0.02);
  col = mix(col, vec3(1.0,0.97,0.92)*uFoam, foam*0.75); A = max(A, foam*0.75);
  gl_FragColor = vec4(col, A * smoothstep(-0.06, 0.02, depth));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
{ const g = new THREE.PlaneGeometry(22000, 22000, 1, 1); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, seaMat); m.renderOrder = 1; m.frustumCulled = false; scene.add(m); noAO.push(m); }
let ripT0 = 0; const RIP_FADE = 600;   // the sea is a flat mirror until water_n.jpg is in, then the ripples rise over 0.6 s
TX.waterN.onFile = () => { if (REDUCED) seaMat.uniforms.uRip.value = 1; else ripT0 = performance.now(); };
// sky: the Preetham model from three's Sky.js driven by the sun, with clouds, the keyed twilight and night gradient, stars and the moon added;
// the same shader is captured into a small cube for the haze colour, the water reflection and (prefiltered) the environment light
const SKY_PARS = /* glsl */`
uniform vec3 hzSun; uniform vec3 hzCool; uniform vec3 hzWarm; uniform vec3 hzGlow; uniform vec3 skyLow; uniform vec3 skyZen; uniform vec3 cloudA; uniform vec3 cloudB; uniform vec3 uMoonDir;
uniform float uNight; uniform float uMoon; uniform float uGain; uniform float uDisc; uniform float uCap; uniform float uTime;
float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hsh(i),hsh(i+vec2(1,0)),f.x), mix(hsh(i+vec2(0,1)),hsh(i+vec2(1,1)),f.x), f.y); }
float fb(vec2 p){ float s=0.0,a=0.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(3.1,1.7); a*=0.5; } return s; }
vec3 lin(vec3 c){ return pow(max(c, vec3(0.0)), vec3(2.2)); }
vec3 keyedSky(vec3 d){ vec2 hd = normalize(d.xz + vec2(1e-4)); float b = dot(hd, normalize(hzSun.xz + vec2(1e-4)));
  vec3 hz = mix(hzCool, hzWarm, smoothstep(-0.6,0.7,b)); hz = mix(hz, hzGlow, pow(max(b,0.0),5.0)*0.9);
  float h = max(d.y,0.0); vec3 c = mix(hz, skyLow, smoothstep(0.0,0.10,h)); return lin(mix(c, skyZen, smoothstep(0.045,0.40,h))); }`;
const SKY_MAIN = /* glsl */`vec3 col = min(retColor * uGain, vec3(30.0)); vec3 d = direction; float h = d.y;
  col = mix(col, keyedSky(d), uNight);
  if(uNight > 0.01 && h > 0.0 && uCap < 0.5){ vec3 q = d*150.0; vec3 ci = floor(q); vec3 cf = fract(q)-0.5; float r = hsh(ci.xy + ci.z*37.7);
    col += vec3(0.86,0.90,1.0)*step(0.985, r)*smoothstep(0.34, 0.05, length(cf))*(0.5+0.9*fract(r*91.3))*uNight*smoothstep(0.02,0.22,h); }
  float md = max(dot(d, uMoonDir),0.0); col += (vec3(1.0,1.0,0.93)*smoothstep(0.99930,0.99955,md)*2.4*(1.0 - uCap) + vec3(0.16,0.2,0.32)*pow(md,260.0))*uMoon;
  if(h > 0.0){ vec2 p = d.xz/(h+0.15); float tt = uTime*0.0035; float c1 = fb(p*vec2(0.75,1.7)+vec2(3.1+tt,1.7)), c2 = fb(p*2.7+vec2(9.0-tt,4.0));
    float cov = smoothstep(0.43,0.74,c1*0.82 + c2*0.18)*smoothstep(0.012,0.07,h)*(1.0-smoothstep(0.30,0.78,h));
    vec3 cc = mix(lin(cloudA), lin(cloudB), pow(max(dot(d, hzSun),0.0),2.0)) * (0.72 + 0.5*smoothstep(0.25,0.8,c2));
    col = mix(col, cc, cov*0.8); }
  if(uCap > 0.5) col *= mix(vec3(0.30,0.31,0.26), vec3(1.0), smoothstep(-0.25,0.02,h));
  gl_FragColor = vec4(col, 1.0);`;
const skyU = { ...THREE.UniformsUtils.clone(Sky.SkyShader.uniforms), ...HZ, cloudA: v3(), cloudB: v3(), uMoonDir: v3(), uNight: { value: 0 }, uMoon: { value: 0 }, uGain: { value: 0.5 }, uDisc: { value: 1 }, uCap: { value: 0 }, uTime: { value: 0 } }; delete skyU.hzCube; delete skyU.hzDens;
const skyMat = new THREE.ShaderMaterial({ name: 'IslandSky', uniforms: skyU, vertexShader: Sky.SkyShader.vertexShader, side: THREE.BackSide, depthWrite: false, fog: false,
  fragmentShader: must(must(must(Sky.SkyShader.fragmentShader, 'uniform vec3 up;', 'uniform vec3 up;' + SKY_PARS), 'L0 += ( vSunE * 19000.0 * Fex ) * sundisk;', 'L0 += ( vSunE * 19000.0 * Fex ) * sundisk * uDisc;'), 'gl_FragColor = vec4( retColor, 1.0 );', SKY_MAIN) });
const sky = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), skyMat); sky.scale.setScalar(20000); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky); noAO.push(sky);
const skyCap = (() => { const sc = new THREE.Scene(), m = new THREE.Mesh(sky.geometry, skyMat); m.scale.setScalar(1000); m.frustumCulled = false; sc.add(m);
  const rt = new THREE.WebGLCubeRenderTarget(64, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(1, 4000, rt), pm = new THREE.PMREMGenerator(renderer); let env = null;
  undo.push(() => { rt.dispose(); pm.dispose(); if (env) env.dispose(); });
  HZ.hzCube.value = rt.texture;
  return () => { skyU.uDisc.value = 0; skyU.uCap.value = 1; cam.update(renderer, sc); skyU.uDisc.value = 1; skyU.uCap.value = 0; const e = pm.fromCubemap(rt.texture); scene.environment = e.texture; for (const m of ENVM) m.envMap = e.texture; if (env) env.dispose(); env = e; }; })();
scene.environmentIntensity = 0.55;

await stage('sea');
/* ---------------------------------------------------------------- night extras: lamp pools, lighthouse beam */
const poolMesh = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), color: new THREE.Color('#ffc87a'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const n = POOLS.length / 3, m = new THREE.InstancedMesh(g, mat, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.position.set(POOLS[i * 3], POOLS[i * 3 + 1], POOLS[i * 3 + 2]); o.scale.setScalar(5.6); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  m.frustumCulled = false; m.renderOrder = 0; m.visible = false; scene.add(m); return m; })();
const beam = (() => { const geos = []; for (const s of [1, -1]) { const g = new THREE.ConeGeometry(9, 150, 18, 1, true).toNonIndexed(); g.translate(0, -75, 0); g.rotateZ(s * Math.PI / 2); const p = g.attributes.position, c = new Float32Array(p.count * 4);
      for (let i = 0; i < p.count; i++) { const k = 1 - Math.abs(p.getX(i)) / 150; c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = 1; c[i * 4 + 3] = 0.34 * k * k; } g.setAttribute('color', new THREE.BufferAttribute(c, 4)); g.deleteAttribute('uv'); g.deleteAttribute('normal'); geos.push(g); }
  const m = new THREE.Mesh(mergeGeometries(geos, false), new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color('#ffe6ac'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.position.set(LH[0], 15.6, LH[1]); m.rotation.z = -0.03; m.renderOrder = 5; m.frustumCulled = false; m.visible = false; scene.add(m); return m; })();

/* ---------------------------------------------------------------- life on the water and in the air */
const lifeMat = new THREE.MeshLambertMaterial({ vertexColors: true });
const foamMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const wakeMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
const fishMat = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.85, depthWrite: false });
const gullMat = new THREE.MeshLambertMaterial({ color: 0xf6f3ec, side: THREE.DoubleSide });
const inst = (geo, mat, n, order = 0) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
const loopOf = pts => { const c = curve(pts, true); c.arcLengthDivisions = 400; return { c, L: c.getLength() }; };
// a closed lane that follows the shoreline `off` units outside the -4 m contour
function coastLoop(off, n = 30) { const pts = []; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, dx = Math.cos(a) * 262, dz = Math.sin(a) * 104; let s = 1.9; while (s > 0.3 && samp(H, ICX + dx * s, dz * s) < -4) s -= 0.01;
    const l = Math.hypot(dx, dz); pts.push([ICX + dx * s + dx / l * off, dz * s + dz / l * off]); } return loopOf(pts); }
const sailGeo = (() => { const S = new Builder(idFrame()); S.prism([[-0.9, 0.9], [0.9, 0.9], [0.55, -0.3], [-0.55, -0.3]], 3.2, '#f1ede3', 0, 0, 0, 0, 0.3); S.prism([[-0.9, 0.9], [0.9, 0.9], [0.0, -0.1]], 1.6, '#f1ede3', 0, 0, 2.2, 0, 0.3); S.box(1.5, 0.08, 3.0, 0, 0.84, 0, '#b98f62', 0, 0); S.box(1.0, 0.6, 1.2, 0, 0.9, -0.6, '#e6dccb');
  S.cyl(0.05, 0.06, 5.6, 0, 0.9, 0.5, '#6b4a35', 5, 0); S.prism([[0, 0], [0, 4.8], [2.5, 0.2]], 0.05, '#fbf6ea', 0.03, 1.5, 0.45, -Math.PI / 2, 0.05); S.prism([[0, 0], [0, 3.9], [-1.6, 0.2]], 0.05, '#f1e6d2', 0.03, 1.5, 0.6, -Math.PI / 2, 0.05); S.box(0.5, 0.35, 0.04, 0.03, 6.2, 0.3, '#c8553d', Math.PI / 2, 0); return S.merge(); })();
const motorGeo = (() => { const S = new Builder(idFrame()); S.prism([[-1.0, 0.95], [1.0, 0.95], [0.62, -0.3], [-0.62, -0.3]], 3.6, '#f4f0e6', 0, 0, 0, 0, 0.3); S.prism([[-1.0, 0.95], [1.0, 0.95], [0.0, -0.1]], 1.7, '#f4f0e6', 0, 0, 2.5, 0, 0.3); S.box(1.7, 0.08, 3.4, 0, 0.9, 0, '#b98f62', 0, 0); S.box(2.04, 0.16, 3.64, 0, 0.5, 0, '#c8553d', 0, 0);
  S.box(1.3, 0.95, 1.7, 0, 0.96, -0.3, '#fbf8f0'); S.box(1.34, 0.36, 1.74, 0, 1.36, -0.3, '#2c3a48', 0, 0); S.box(1.5, 0.1, 1.9, 0, 1.91, -0.3, '#d9d2c2', 0, 0); S.cyl(0.16, 0.2, 0.9, 0, 1.96, -0.9, '#c8553d', 8, 0); S.cyl(0.03, 0.03, 1.2, 0, 1.96, 0.3, '#3a3b40', 4, 0); return S.merge(); })();
const wakeGeo = (() => { const pos = [], col = [], q = (a, b, c, d) => { for (const v of [a, b, c, a, c, d]) { pos.push(v[0], 0.09, v[1]); col.push(1, 1, 1, v[2]); } };
  for (const s of [-1, 1]) { q([s * 0.25, 3.3, 0.0], [s * 1.0, 2.2, 0.85], [s * 4.6, -13, 0], [s * 2.6, -13, 0]); q([s * 0.25, 3.3, 0.0], [s * 2.6, -13, 0], [s * 1.4, -9, 0.0], [s * 0.3, 1.5, 0.35]); }
  q([-0.75, -1.7, 0.7], [0.75, -1.7, 0.7], [1.5, -11, 0], [-1.5, -11, 0]); q([-0.6, 3.5, 0.0], [0.6, 3.5, 0.0], [1.15, 2.4, 0.9], [-1.15, 2.4, 0.9]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.computeVertexNormals(); return g; })();
const BOATS = [
  { k: 'sail', path: coastLoop(36), v: 5.2, dir: 1, ph: 0.06, sc: 1.75, tint: '#ffffff' },
  { k: 'sail', path: coastLoop(62), v: 6.4, dir: -1, ph: 0.58, sc: 2.0, tint: '#fff2dc' },
  { k: 'motor', path: coastLoop(24), v: 11, dir: 1, ph: 0.33, sc: 1.2, tint: '#dfe9ee' },
  { k: 'motor', path: loopOf([[-190, 28], [-178, 44], [-171, 66], [-150, 100], [-70, 128], [40, 134], [120, 142], [150, 166], [100, 186], [-40, 176], [-150, 152], [-186, 114], [-189, 82], [-196, 52], [-198, 35]]), v: 8, dir: 1, ph: 0.0, sc: 2.5, tint: '#ffffff' },
  { k: 'motor', path: loopOf([[-182, 50], [-173, 74], [-170, 104], [-204, 140], [-272, 152], [-312, 112], [-288, 80], [-250, 104], [-206, 106], [-186, 80]]), v: 7, dir: 1, ph: 0.45, sc: 1.6, tint: '#f3dcb0' }];
const sailI = inst(sailGeo, solidMat, BOATS.filter(b => b.k === 'sail').length), motorI = inst(motorGeo, solidMat, BOATS.filter(b => b.k === 'motor').length), wakeI = inst(wakeGeo, wakeMat, BOATS.length, 3);
{ const n = { sail: 0, motor: 0 }; for (const b of BOATS) { b.i = n[b.k]++; (b.k === 'sail' ? sailI : motorI).setColorAt(b.i, _C.set(b.tint)); } }
// dolphins: two pods that leap in parabolas, each leap framed by a splash where it leaves and re-enters the water
const dolphinGeo = (() => { const S = new Builder(idFrame()), body = new THREE.LatheGeometry([[0.0, -1.7], [0.1, -1.55], [0.2, -1.2], [0.36, -0.6], [0.43, 0.0], [0.4, 0.6], [0.28, 1.15], [0.13, 1.5], [0.06, 1.74], [0.0, 1.8]].map(p => new THREE.Vector2(p[0], p[1])), 10);
  body.rotateX(Math.PI / 2); body.scale(0.92, 1, 1); S.push(body, '#6f8ea6', 0, 0, 0, 0, 0, 0, -0.42);
  const flat = pts => { const sh = new THREE.Shape(); pts.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false }); g.rotateX(Math.PI / 2); return g; };
  S.push(flat([[0, -1.55], [0.62, -2.0], [0.5, -2.12], [0, -1.86], [-0.5, -2.12], [-0.62, -2.0]]), '#587488', 0, 0.04, 0, 0, 0, 0, 0);
  for (const s of [-1, 1]) S.push(flat([[s * 0.3, 0.55], [s * 0.86, 0.2], [s * 0.8, 0.05], [s * 0.3, 0.2]]), '#587488', 0, -0.16, 0, 0, 0, s * 0.35, 0);
  S.prism([[-0.34, 0], [0.26, 0], [-0.3, 0.52]], 0.07, '#587488', 0, 0.36, 0.05, -Math.PI / 2, 0); return S.merge(); })();
const splashGeo = (() => { const S = new Builder(idFrame()), ring = new THREE.RingGeometry(0.55, 1.2, 16); ring.rotateX(-Math.PI / 2); S.push(ring, '#ffffff', 0, 0.06, 0, 0, 0, 0, 0);
  for (let k = 0; k < 9; k++) { const a = k * 0.698; S.sph(0.2, Math.cos(a) * 0.95, 0.5, Math.sin(a) * 0.95, '#ffffff', 1.5, 0); if (k % 2) S.sph(0.15, Math.cos(a + 0.3) * 0.45, 0.95, Math.sin(a + 0.3) * 0.45, '#ffffff', 1.6, 0); } return S.merge(); })();
const PODS = [{ path: loopOf([[-160, 142], [-100, 137], [-40, 146], [-66, 172], [-150, 172]]), v: 6.0, n: 4, P: 3.4, ph: 0 }, { path: loopOf([[60, -142], [130, -137], [196, -128], [176, -162], [90, -166]]), v: 5.4, n: 3, P: 3.9, ph: 0.4 }];
const DOLS = []; PODS.forEach((pod, pi) => { for (let i = 0; i < pod.n; i++) DOLS.push({ pod, back: i * 4.6 + (i % 2) * 1.5, side: (i % 2 ? 1 : -1) * (1.6 + i * 0.5), ph: h2(pi * 7 + i, 3) * 0.9 + i * 0.21, sc: 1.55 + 0.25 * h2(i, pi + 9) }); });
const dolI = inst(dolphinGeo, lifeMat, DOLS.length), splashI = inst(splashGeo, foamMat, DOLS.length * 2);
// fish schools circling in the shallows (drawn after the sea so they read as just under the surface)
const fishGeo = (() => { const b = new THREE.IcosahedronGeometry(1, 0); b.scale(0.17, 0.27, 0.62); const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.5, 0, 0.3, -1.0, 0, -0.3, -1.0, 0, 0, -0.5, 0, -0.3, -1.0, 0, 0.3, -1.0], 3)); t.computeVertexNormals(); b.deleteAttribute('uv'); return mergeGeometries([b, t], false); })();
const SCHOOLS = (() => { const out = [[-204, 50, 5.5]]; for (let k = 0; k < 44 && out.length < 6; k++) { const a = (k * 0.618 % 1) * Math.PI * 2, dx = Math.cos(a) * 262, dz = Math.sin(a) * 104; let s = 1.9; while (s > 0.3 && samp(H, ICX + dx * s, dz * s) < -2.2) s -= 0.004;
      const x = ICX + dx * s, z = dz * s, h = samp(H, x, z); if (h > -1.2 || h < -4 || (x < -125 && z > 0) || out.some(o => Math.hypot(o[0] - x, o[1] - z) < 95)) continue; out.push([x + dx / 262 * 3, z + dz / 104 * 3, 4.6 + 2.2 * h2(k, 4)]); } return out; })();
const FISH_N = 14, fishI = inst(fishGeo, fishMat, SCHOOLS.length * FISH_N, 3);
{ const pal = ['#ff8a3a', '#ffb04a', '#f2643a', '#ffe9d0', '#dfeef2', '#ff9d5c']; for (let i = 0; i < SCHOOLS.length * FISH_N; i++) fishI.setColorAt(i, _C.set(pal[(i * 7 + (i / FISH_N | 0)) % pal.length])); }
// gulls round the lighthouse and over the quay
const gullGeo = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.28, 0, 0, -0.3, -1.4, 0.34, -0.12, 0, 0, 0.28, 1.4, 0.34, -0.12, 0, 0, -0.3, -0.12, -0.02, 0.5, 0.12, -0.02, 0.5, 0, 0.02, -0.55], 3)); g.computeVertexNormals(); return g; })();
const GULLS = []; for (let i = 0; i < 10; i++) { const lh = i < 5; GULLS.push({ cx: lh ? LH[0] : (i % 2 ? -148 : -226) + 6 * h2(i, 2), cz: lh ? LH[1] : 12 + 8 * h2(i, 6), r: lh ? 7 + 15 * h2(i, 11) : 5 + 6 * h2(i, 11), y: lh ? 19 + 8 * h2(i, 17) : 9.5 + 2.5 * h2(i, 17), w: (0.32 + 0.3 * h2(i, 23)) * (i % 2 ? 1 : -1), ph: h2(i, 29) * 6.28 }); }
const gullI = inst(gullGeo, gullMat, GULLS.length);
const _o = new THREE.Object3D(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c3 = new THREE.Vector3(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0).setPosition(0, -60, 0);
noAO.push(wakeI, splashI, fishI, gullI, poolMesh, beam);

/* ---------------------------------------------------------------- helicopter: a light twin in civil white with a navy band (no lettering, no markings).
   Modelled in metres (main rotor radius 5.5) and drawn at HS; +z is the nose, +x the left side. It flies the opening approach once, lands on the pad and stays there. */
const HS = 0.8, H_R = 5.5, H_HUB = [0, 1.94, 0], H_TAIL = [-0.25, 1.5, -7.62], H_TR = 0.95, H_SKID = 1.645;   // scale, rotor radius, main hub, tail hub (right of the fin), tail rotor radius, skid sole below the origin
const heli = new THREE.Group(); heli.scale.setScalar(HS); scene.add(heli);
const heliGlassMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#4a5d70'), metalness: 0.6, roughness: 0.05, envMapIntensity: 2.6 });
ENVM.push(heliGlassMat);
const heliBlurMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });   // rotor discs at speed (vertex alpha)
const H_LIGHTS = [[1.38, 0.62, -5.8, 1, 0.07, 0.05], [-1.38, 0.62, -5.8, 0.08, 1, 0.3], [0, 1.0, -7.95, 1, 0.96, 0.88], [0, 1.42, -1.9, 1, 0.06, 0.04]];   // left red, right green, tail white, beacon red: x, y, z, r, g, b
const heliParts = (() => {
  const P = { pos: [], nor: [], col: [], uv: [] }, GZ = { pos: [], nor: [] }, c = new THREE.Color();
  const WHITE = ['#eef0ee', 0.3, 0.12], NAVY = ['#1b2d55', 0.3, 0.15], DARK = ['#2a2c30', 0.5, 0.6], GREY = ['#8d9197', 0.4, 0.75], VENT = ['#1d1f23', 0.7, 0.2], PIPE = ['#4a4640', 0.42, 0.85];
  const vtx = (T, p, n, sp) => { T.pos.push(p[0], p[1], p[2]); T.nor.push(n[0], n[1], n[2]); if (T.col) { const k = 0.84 + 0.16 * clamp(n[1] * 0.75 + 0.75, 0, 1); c.set(sp[0]); T.col.push(c.r * k, c.g * k, c.b * k); T.uv.push(sp[1], sp[2]); } };   // undersides a little darker
  const tri = (T, a, b, d, na, nb, nd, sp) => { vtx(T, a, na, sp); vtx(T, b, nb, sp); vtx(T, d, nd, sp); };
  const flat = (a, b, d) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(n[0], n[1], n[2]) || 1; return [n[0] / l, n[1] / l, n[2] / l]; };
  const quadF = (a, b, d, e, sp) => { const n = flat(a, b, d); tri(P, a, b, d, n, n, n, sp); tri(P, a, d, e, n, n, n, sp); };
  // a smooth skin lofted through closed sections [z, centre y, half width, half height, squareness]; what(z, q, i, k) names each panel: a paint, 'glass' or null. q: degrees above the waist line, either side
  const loft = (st, NR, what) => { const G = st.map(([z, cy, w, h, n]) => { const row = [], e = 2 / n; for (let k = 0; k < NR; k++) { const a = k / NR * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a); row.push([w * Math.sign(cs) * Math.abs(cs) ** e, cy + h * Math.sign(sn) * Math.abs(sn) ** e, z]); } return row; });
    const N = G.map((row, i) => row.map((p, k) => { const a = row[(k + 1) % NR], b = row[(k + NR - 1) % NR], f = G[Math.min(i + 1, G.length - 1)][k], g = G[Math.max(i - 1, 0)][k], ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = f[0] - g[0], vy = f[1] - g[1], vz = f[2] - g[2];
      const n = [vy * uz - vz * uy, vz * ux - vx * uz, vx * uy - vy * ux], l = Math.hypot(n[0], n[1], n[2]); return l < 1e-7 ? [0, 0, i ? -1 : 1] : [n[0] / l, n[1] / l, n[2] / l]; }));
    for (let i = 0; i < G.length - 1; i++) for (let k = 0; k < NR; k++) { const k1 = (k + 1) % NR, ang = (k + 0.5) / NR * 360, q = ang <= 180 ? 90 - Math.abs(ang - 90) : -(90 - Math.abs(ang - 270)), sp = what((st[i][0] + st[i + 1][0]) / 2, q, i, k); if (!sp) continue;
      const T = sp === 'glass' ? GZ : P; tri(T, G[i][k], G[i + 1][k], G[i + 1][k1], N[i][k], N[i + 1][k], N[i + 1][k1], sp); tri(T, G[i][k], G[i + 1][k1], G[i][k1], N[i][k], N[i + 1][k1], N[i][k1], sp); } };
  const tube = (a, b, r0, r1, sp, seg = 8, cap = 0) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(1, 0, 0); if (Math.abs(d.x) > 0.9) u.set(0, 1, 0); u.cross(d).normalize(); const w = new THREE.Vector3().crossVectors(d, u), R = [];
    for (let k = 0; k < seg; k++) { const t = k / seg * Math.PI * 2, n = [u.x * Math.cos(t) + w.x * Math.sin(t), u.y * Math.cos(t) + w.y * Math.sin(t), u.z * Math.cos(t) + w.z * Math.sin(t)]; R.push([n, [a[0] + n[0] * r0, a[1] + n[1] * r0, a[2] + n[2] * r0], [b[0] + n[0] * r1, b[1] + n[1] * r1, b[2] + n[2] * r1]]); }
    for (let k = 0; k < seg; k++) { const p = R[k], q = R[(k + 1) % seg]; tri(P, p[1], q[1], q[2], p[0], q[0], q[0], sp); tri(P, p[1], q[2], p[2], p[0], q[0], p[0], sp); if (cap) { const n = [d.x, d.y, d.z]; tri(P, b, p[2], q[2], n, n, n, cap); } } };
  const slab = (pts, n, th, sp) => { const T = pts.map(p => [p[0] + n[0] * th / 2, p[1] + n[1] * th / 2, p[2] + n[2] * th / 2]), B = pts.map(p => [p[0] - n[0] * th / 2, p[1] - n[1] * th / 2, p[2] - n[2] * th / 2]), m = [-n[0], -n[1], -n[2]];
    for (let i = 1; i < pts.length - 1; i++) { tri(P, T[0], T[i], T[i + 1], n, n, n, sp); tri(P, B[0], B[i + 1], B[i], m, m, m, sp); } for (let i = 0; i < pts.length; i++) { const j = (i + 1) % pts.length; quadF(T[i], B[i], B[j], T[j], sp); } };
  const blob = (r, sx, sy, sz, x, y, z, sp) => { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = [p.getX(i) / sx, p.getY(i) / sy, p.getZ(i) / sz], l = Math.hypot(n[0], n[1], n[2]); vtx(P, [x + p.getX(i) * sx, y + p.getY(i) * sy, z + p.getZ(i) * sz], [n[0] / l, n[1] / l, n[2] / l], sp); } g.dispose(); };
  // fuselage: glazed nose, cabin, and the pod drawn out into the tail boom. Stations fall on the window posts.
  const FUS = [[3.48, -0.34, 0.012, 0.012, 2], [3.4, -0.34, 0.24, 0.22, 2], [3.2, -0.32, 0.43, 0.4, 2.1], [2.9, -0.27, 0.6, 0.58, 2.2], [2.55, -0.2, 0.73, 0.72, 2.3], [2.15, -0.14, 0.82, 0.81, 2.5], [1.82, -0.11, 0.86, 0.84, 2.65], [1.7, -0.1, 0.87, 0.85, 2.7], [1.2, -0.1, 0.88, 0.85, 2.8], [0.75, -0.1, 0.88, 0.85, 2.8], [0.62, -0.1, 0.88, 0.85, 2.8],
    [0.1, -0.1, 0.88, 0.85, 2.8], [-0.45, -0.1, 0.875, 0.85, 2.8], [-0.6, -0.1, 0.87, 0.85, 2.8], [-1.2, -0.06, 0.84, 0.81, 2.6], [-1.8, 0.04, 0.74, 0.71, 2.4], [-2.4, 0.2, 0.56, 0.55, 2.2], [-2.9, 0.36, 0.38, 0.39, 2.1], [-3.4, 0.47, 0.26, 0.27, 2], [-4.4, 0.52, 0.22, 0.23, 2], [-5.6, 0.57, 0.185, 0.19, 2], [-6.8, 0.62, 0.15, 0.155, 2], [-7.55, 0.65, 0.12, 0.125, 2], [-7.7, 0.65, 0.012, 0.012, 2]];
  loft(FUS, 32, (z, q) => { if (z < 3.4 && z > 1.82 && q > 0 && q < 79) return 'glass';                 // windscreen, either side of the centre post
    if (z < 3.2 && z > 2.15 && q < -34 && q > -57) return 'glass';                                        // chin windows
    if (z < 1.7 && z > 0.75 && q > 0 && q < 57) return 'glass';                                           // cockpit doors
    if (z < 0.62 && z > -0.45 && q > 0 && q < 57) return 'glass';                                         // cabin doors
    if (z < -0.6 && z > -1.2 && q > 11 && q < 57) return 'glass';                                         // rear quarter lights
    return z < 2.9 && q < -11 && q > -34 ? NAVY : WHITE; });
  // engine cowl on the roof: intake screens at the front, two exhaust stubs at the back
  const COWL = [[1.6, 0.76, 0.012, 0.012, 2.4], [1.38, 0.77, 0.3, 0.2, 2.6], [0.95, 0.78, 0.52, 0.4, 3], [0.3, 0.78, 0.62, 0.52, 3.2], [-0.6, 0.78, 0.64, 0.55, 3.2], [-1.6, 0.78, 0.58, 0.5, 3], [-2.3, 0.78, 0.46, 0.4, 2.6], [-2.9, 0.77, 0.3, 0.24, 2.3], [-3.35, 0.76, 0.012, 0.012, 2]];
  loft(COWL, 20, (z, q) => q < -20 ? null : z < 1.38 && z > 0.3 && q > 8 && q < 56 ? VENT : WHITE);
  for (const s of [-1, 1]) { tube([s * 0.4, 1.0, -2.2], [s * 0.66, 1.14, -2.72], 0.115, 0.125, PIPE, 10, VENT);
    // skid, its upturned toe and the two bowed cross tubes
    const x = s * 1.08; tube([x, -1.6, -2.05], [x, -1.6, 1.85], 0.045, 0.045, DARK, 8); tube([x, -1.6, 1.85], [x, -1.53, 2.2], 0.045, 0.045, DARK, 8); tube([x, -1.53, 2.2], [x, -1.37, 2.42], 0.045, 0.04, DARK, 8, DARK); tube([x, -1.6, -2.05], [x, -1.6, -2.1], 0.045, 0.03, DARK, 8, DARK);
    for (const z of [1.0, -1.25]) { tube([x, -1.58, z], [s * 0.66, -1.06, z], 0.042, 0.042, DARK, 8); tube([s * 0.66, -1.06, z], [s * 0.28, -0.9, z], 0.042, 0.042, DARK, 8); }
    // stabiliser end plates
    slab([[s * 1.28, 0.3, -5.8], [s * 1.28, 0.98, -5.98], [s * 1.28, 0.98, -6.38], [s * 1.28, 0.3, -6.36]], [1, 0, 0], 0.045, NAVY); }
  slab([[-1.28, 0.6, -5.82], [1.28, 0.6, -5.82], [1.28, 0.6, -6.32], [-1.28, 0.6, -6.32]], [0, 1, 0], 0.055, WHITE);
  // fin (navy above), ventral fin with its tail skid, tail rotor gearbox
  slab([[0, 0.7, -6.3], [0, 1.6, -6.98], [0, 1.6, -7.886], [0, 0.55, -7.74]], [1, 0, 0], 0.1, WHITE); slab([[0, 1.6, -6.98], [0, 2.28, -7.5], [0, 2.28, -7.98], [0, 1.6, -7.886]], [1, 0, 0], 0.1, NAVY);
  slab([[0, 0.52, -6.9], [0, 0.52, -7.72], [0, -0.22, -7.95], [0, -0.22, -7.62]], [1, 0, 0], 0.07, WHITE); tube([0, -0.2, -7.8], [0, -0.44, -8.04], 0.025, 0.02, DARK, 6, DARK);
  blob(0.16, 1, 1, 1.3, -0.07, H_TAIL[1], H_TAIL[2], WHITE); tube([-0.05, H_TAIL[1], H_TAIL[2]], [H_TAIL[0] - 0.05, H_TAIL[1], H_TAIL[2]], 0.04, 0.04, GREY, 8, GREY);
  // rotor mast, swashplate, hub
  tube([0, 1.2, 0], [0, H_HUB[1], 0], 0.075, 0.075, GREY, 10); blob(1, 0.17, 0.045, 0.17, 0, 1.52, 0, DARK); blob(1, 0.2, 0.085, 0.2, 0, H_HUB[1] + 0.02, 0, GREY);
  // aerials, light housings, beacon dome
  slab([[0, 0.72, -4.3], [0, 1.02, -4.46], [0, 1.02, -4.6], [0, 0.74, -4.76]], [1, 0, 0], 0.025, WHITE); slab([[0, -0.94, 0.42], [0, -1.16, 0.3], [0, -1.16, 0.16], [0, -0.94, 0.0]], [1, 0, 0], 0.025, WHITE);
  blob(0.05, 1, 1, 1, 1.3, 0.62, -5.83, ['#c22a22', 0.25, 0.1]); blob(0.05, 1, 1, 1, -1.3, 0.62, -5.83, ['#1f9d4a', 0.25, 0.1]); blob(0.045, 1, 1, 1, 0, 1.0, -7.85, ['#f1efe6', 0.25, 0.1]); blob(0.075, 1, 1, 1, 0, 1.29, -1.9, ['#b3221c', 0.2, 0.1]);
  const geoOf = T => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(T.nor, 3)); if (T.col) { g.setAttribute('color', new THREE.Float32BufferAttribute(T.col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T.uv, 2)); } return g; };
  const body = geoOf(P), glass = geoOf(GZ);
  // one rotor blade along +x with its grip; it droops a little at rest. Instanced four times on the mast and, scaled down, twice on the tail
  P.pos.length = P.nor.length = P.col.length = P.uv.length = 0;
  { const BL = ['#2c2f34', 0.55, 0.2], TIP = ['#d6b23c', 0.5, 0.1], yAt = r => -0.2 * (r / H_R) ** 2, sec = (r, hc, ht) => { const y = yAt(r); return [[r, y + ht, hc], [r, y + ht, -hc], [r, y - ht, -hc], [r, y - ht, hc]]; };
    const span = (A, B, sp) => { for (let k = 0; k < 4; k++) quadF(A[k], B[k], B[(k + 1) % 4], A[(k + 1) % 4], sp); };
    span(sec(0.16, 0.07, 0.045), sec(0.78, 0.07, 0.045), GREY); const R = [0.78, 1.6, 2.6, 3.6, 4.5, 5.2, 5.5];
    for (let i = 0; i < R.length - 1; i++) span(sec(R[i], i ? 0.165 : 0.12, 0.02), sec(R[i + 1], i === R.length - 2 ? 0.13 : 0.165, 0.02), i === R.length - 2 ? TIP : BL);
    const e = sec(5.5, 0.13, 0.02); quadF(e[0], e[1], e[2], e[3], TIP); }
  const blade = geoOf(P);
  // rotor disc at speed: a faint haze with four smeared blades in it and a painted tip ring; dished upwards (coning)
  const disc = (R, nb, NS, rings, cone, tipFrom) => { const pos = [], col = [], ix = [], NRG = rings.length;
    for (let s = 0; s <= NS; s++) { const a = s / NS * Math.PI * 2; let d = ((a * nb / (Math.PI * 2)) % 1 + 1) % 1; d = (d > 0.5 ? d - 1 : d) * Math.PI * 2 / nb; const g = Math.exp(-((d / (d > 0 ? 0.42 : 0.14)) ** 2));
      rings.forEach(f => { const r = f * R, tip = f >= tipFrom; pos.push(Math.cos(a) * r, r * cone, -Math.sin(a) * r);
        if (tip) col.push(0.74, 0.62, 0.22, f >= 1 ? 0 : 0.2 + 0.3 * g); else col.push(0.075, 0.08, 0.09, f < 0.07 ? 0.7 : 0.2 + 0.55 * g * (0.5 + 0.5 * (1 - f))); }); }
    for (let s = 0; s < NS; s++) for (let k = 0; k < NRG - 1; k++) { const a = s * NRG + k, b = a + NRG; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(ix); return g; };
  return { body, glass, blade, mainDisc: disc(H_R, 4, 144, [0.03, 0.06, 0.18, 0.4, 0.65, 0.86, 0.955, 0.985, 1], 0.045, 0.955), tailDisc: disc(H_TR, 2, 48, [0.06, 0.3, 0.7, 0.93, 1], 0, 0.93) }; })();
const _hm = new THREE.Matrix4(), _hm2 = new THREE.Matrix4(), _hq = new THREE.Quaternion(), _hs1 = new THREE.Vector3(1, 1, 1), _hv = new THREE.Vector3(), _he = new THREE.Euler();
const heliBody = new THREE.InstancedMesh(heliParts.body, solidMat, 1); heliBody.setMatrixAt(0, _hm.identity());   // instanced like the cars, so the paint does not take the world-space grain
const heliGlass = new THREE.Mesh(heliParts.glass, heliGlassMat);
const heliBlades = new THREE.InstancedMesh(heliParts.blade, solidMat, 6);
const heliDisc = new THREE.Mesh(heliParts.mainDisc, heliBlurMat), heliTailDisc = new THREE.Mesh(heliParts.tailDisc, heliBlurMat);
heliDisc.position.fromArray(H_HUB); heliTailDisc.position.fromArray(H_TAIL); heliDisc.renderOrder = heliTailDisc.renderOrder = 6;
for (const m of [heliBody, heliGlass, heliBlades]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } heliDisc.frustumCulled = heliTailDisc.frustumCulled = false;
// navigation lights and the beacon: soft points that never shrink below a few pixels, so they still read from across the island
const heliLights = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.1, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.24, 'rgba(255,255,255,0.2)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.04)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(H_LIGHTS.flatMap(l => l.slice(0, 3)), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(H_LIGHTS.length * 3), 3));
  const mat = hook(new THREE.PointsMaterial({ size: 1.7, map: new THREE.CanvasTexture(cv), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 'helilight', sh => { sh.vertexShader = must(sh.vertexShader, '#include <fog_vertex>', '#include <fog_vertex>\n gl_PointSize = max(gl_PointSize, 3.5);'); });
  const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 7; return m; })();
heli.add(heliBody, heliGlass, heliBlades, heliDisc, heliTailDisc, heliLights); noAO.push(heliDisc, heliTailDisc);   // GTAOPass hides Points by itself, and listing them here as well would leave them hidden
// downwash on the water: three rings of ruffled spray spreading out under the rotor while it flies low over the sea
const washI = (() => { const NS = 72, pos = [], col = [], ix = []; for (let s = 0; s <= NS; s++) { const a = s / NS * Math.PI * 2, k = 0.35 + 0.65 * h2(s % NS, 7) * (0.6 + 0.4 * h2((s >> 2) % (NS >> 2), 11)); [[0.8, 0], [0.93, k], [1.0, k * 0.8], [1.12, 0]].forEach(([r, v]) => { pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); col.push(v, v, v); }); }
  for (let s = 0; s < NS; s++) for (let k = 0; k < 3; k++) { const a = s * 4 + k, b = a + 4; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix);
  const m = inst(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 3, 3); for (let i = 0; i < 3; i++) m.setColorAt(i, _C.setScalar(0)); m.visible = false; noAO.push(m); return m; })();
// the flight: in low over the open sea from the west-south-west, a left turn through the harbour mouth, across the basin and the east breakwater, a flare to the hover above the pad,
// a pedal turn while it lets down, touchdown, and the rotor running down. Everything is a function of the time since the opening began, so any moment can be drawn on its own.
const FLIGHT = (() => { const HOV = 6.2, V0 = 44, TA = 1.5, TH = 6.3, TDN = 6.6, TTD = 9.0, TSD = TTD + 0.8, DSD = 8, TSTOP = TSD + DSD, OMEGA = 39, YAWP = 1.22, y0 = PADY + 0.04 + H_SKID * HS;   // y0: the origin when the skids stand on the pad markings
  const pts = [[-640, 9, 250], [-420, 9, 190], [-300, 9, 150], [-218, 9, 118], [-176, 9.6, 80], [-152, 10.6, 52], [-133, 12.4, 36], [HPAD.x, y0 + HOV, HPAD.z]].map(p => new THREE.Vector3(...p));
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), DIV = 3000, LEN = c.getLengths(DIV), total = LEN[DIV];
  const at = (s, out) => { s = clamp(s, 0, total); let lo = 0, hi = DIV; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (LEN[m] <= s) lo = m; else hi = m; } return c.getPoint(Math.min(1, (lo + (s - LEN[lo]) / Math.max(1e-6, LEN[lo + 1] - LEN[lo])) / DIV), out); };
  // speed: steady, then eased to nothing between TA and TH (the flare)
  const X = t => clamp((t - TA) / (TH - TA), 0, 1), s0 = total - V0 * (TA + TH) / 2, dist = t => { const x = X(t); return s0 + V0 * (t - (TH - TA) * (x * x * x - x * x * x * x / 2) - Math.max(0, t - TH)); };
  const speed = t => { const x = X(t); return V0 * (1 - x * x * (3 - 2 * x)); }, accel = t => { const x = X(t); return -V0 * 6 * x * (1 - x) / (TH - TA); };
  const drop = t => { const u = 1 - (1 - clamp((t - TDN) / (TTD - TDN), 0, 1)) ** 1.5; return HOV * u * u * (3 - 2 * u); };
  // rotor: full speed until just after touchdown, then a long run-down; the angle is the integral, and the blades come to rest across the fuselage diagonals
  const spin = t => t < TSD ? 1 : t > TSTOP ? 0 : (1 - (t - TSD) / DSD) ** 2, turn = t => OMEGA * (Math.min(t, TSD) + DSD * (1 - (1 - clamp((t - TSD) / DSD, 0, 1)) ** 3) / 3), rest = Math.PI / 4 - turn(TSTOP);
  return { at, dist, speed, accel, drop, spin, angle: t => turn(t) + rest, total, HOV, V0, TH, TDN, TTD, TSTOP, OMEGA, YAWP, y0, PARK: TSTOP + 2 }; })();
const INTRO_T = 9.4, INTRO_BLEND = 6.3;
const H_TB = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1)).scale(new THREE.Vector3(H_TR / H_R, 0.7, 0.5)), heliEnv = { light: 1, wash: 0.5 };   // H_TB: a main blade turned and shrunk into a tail rotor blade
const _ha = new THREE.Vector3(), _hb = new THREE.Vector3(), HST = { p: new THREE.Vector3(), yaw: 0, pitch: 0, bank: 0, speed: 0, spin: 1, air: 1, t: 0 };
const wrapPi = a => ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
const pathYaw = s => { FLIGHT.at(s, _ha); FLIGHT.at(s + 2.5, _hb); return Math.atan2(_hb.x - _ha.x, _hb.z - _ha.z); };
// where the helicopter is and how it sits at time t: nose down with speed, nose up in the flare, banked into the turn, level again as it comes to the hover
function heliAt(t, o) { const F = FLIGHT, s = F.dist(t), v = F.speed(t), sa = Math.min(s, F.total - 3), D = Math.PI / 180;
  F.at(s, o.p); const h = F.HOV - F.drop(t), air = clamp(h / 1.2, 0, 1); o.p.y -= F.drop(t); if (t >= F.TTD) o.p.set(HPAD.x, F.y0, HPAD.z);
  const k = wrapPi(pathYaw(Math.min(sa + 10, F.total - 3)) - pathYaw(Math.max(0, sa - 6))) / 16, turnIn = sstep(F.TH - 1.8, F.TTD - 0.5, t);
  o.yaw = pathYaw(sa) + wrapPi(F.YAWP - pathYaw(sa)) * turnIn;
  const raw = 7 * v / F.V0 + 0.95 * F.accel(t) - 1.5 * (1 - sstep(0, 8, v)) * air;   // degrees, nose down positive
  o.pitch = (10 * Math.tanh(raw / 10) + 0.5 * air * Math.sin(t * 1.3)) * D; o.bank = (-19.5 * Math.tanh(Math.atan(v * v * k / 30) / D / 19.5) + 0.6 * air * Math.sin(t * 1.7 + 0.5)) * D;
  o.p.y += air * (0.16 * Math.sin(t * 1.2) + 0.07 * Math.sin(t * 2.9 + 1)); o.speed = v; o.spin = F.spin(t); o.air = air; o.t = t; return o; }

/* ---------------------------------------------------------------- traffic: cars on the spine road, both directions, keeping to the right */
const blobTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.95)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
const groundQuad = () => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); return g; };
SURF['#fefefe'] = [0.3, 0.35];   // car paint
const carGeo = kind => { const S = new Builder(idFrame()), P = '#fefefe', GL = '#27303a', TY = '#1f2023', DK = '#33363b';
  const taper = (w, h, d, y, z, col, kf, kb, kx = 0.86) => { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { const zz = p.getZ(i); p.setZ(i, zz > 0 ? zz - kf : zz + kb); p.setX(i, p.getX(i) * kx); } S.push(g, col, 0, y + h / 2, z, 0, 0, 0, 0.1); };
  const wheels = (zf, zr, hw, r = 0.22) => { for (const z of [zf, zr]) for (const s of [-1, 1]) S.push(new THREE.CylinderGeometry(r, r, 0.17, 10), TY, s * hw, r, z, 0, 0, Math.PI / 2, 0); };
  const trim = L => { S.box(1.13, 0.12, 0.08, 0, 0.17, L / 2 - 0.02, DK, 0, 0); S.box(1.13, 0.12, 0.08, 0, 0.17, -L / 2 + 0.02, DK, 0, 0); };
  if (kind === 'sedan') { S.box(1.1, 0.4, 2.6, 0, 0.16, 0, P, 0, 0.15); S.box(0.84, 0.045, 0.84, 0, 0.92, -0.17, P, 0, 0); S._cls = 2; taper(1.02, 0.37, 1.5, 0.56, -0.12, GL, 0.36, 0.28); wheels(0.82, -0.82, 0.5); trim(2.6); }
  else if (kind === 'van') { S.box(1.14, 0.42, 2.9, 0, 0.16, 0, P, 0, 0.15); taper(1.12, 0.68, 2.76, 0.58, -0.05, P, 0.52, 0.03, 0.93); S._cls = 2;
    for (const s of [-1, 1]) S.box(0.03, 0.27, 1.85, s * 0.545, 0.84, -0.28, GL, 0, 0); S.push(new THREE.BoxGeometry(0.9, 0.5, 0.03), GL, 0, 0.93, 1.085, -0.65, 0, 0, 0); S.box(0.8, 0.24, 0.03, 0, 0.86, -1.41, GL, 0, 0); wheels(0.92, -0.92, 0.52); trim(2.9); }
  else { S.box(1.14, 0.42, 3.0, 0, 0.2, 0, P, 0, 0.15); S.box(0.9, 0.045, 0.8, 0, 1.02, 0.28, P, 0, 0); for (const s of [-1, 1]) S.box(0.07, 0.22, 1.3, s * 0.535, 0.62, -0.83, P, 0, 0); S.box(1.14, 0.22, 0.07, 0, 0.62, -1.465, P, 0, 0); S._cls = 2;
    taper(1.06, 0.4, 1.2, 0.62, 0.36, GL, 0.3, 0.06); S.box(1.0, 0.02, 1.26, 0, 0.62, -0.83, DK, 0, 0); wheels(0.95, -0.95, 0.52, 0.26); trim(3.0); }
  S._cls = 0; return S.merge(); };
const CAR_KINDS = { sedan: { len: 2.6 }, van: { len: 2.9 }, pickup: { len: 3.0 } };
const CAR_PAINT = ['#d9dbdd', '#f3f2ee', '#26282c', '#b23a30', '#2f5f8f', '#e2b32f', '#3f6f52', '#8c9299', '#c8743c', '#ece6d6', '#5d3b6e', '#1f6f7a', '#a8adb3', '#7c2f2a'];
const TRAFFIC = (() => { const SP = spine.s, n = SP.length, L = spine.len, R = 0.85, M = 3.2, LS = L - 2 * M, UT = Math.PI * R, P = 2 * LS + 2 * UT, VC = 8.5, VT = 1.7, SLOW = 16, o = {};
  const roadAt = s => { const f = clamp(s / L, 0, 1) * (n - 1), i = Math.min(n - 2, f | 0), t = f - i, a = SP[i], b = SP[i + 1], i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 2); let tx = SP[i1].x - SP[i0].x, tz = SP[i1].z - SP[i0].z; const l = Math.hypot(tx, tz) || 1;
    o.x = lerp(a.x, b.x, t); o.y = lerp(a.ry, b.ry, t); o.z = lerp(a.z, b.z, t); o.tx = tx / l; o.tz = tz / l; o.sl = (SP[i1].ry - SP[i0].ry) / l; return o; };
  const speedAt = d => { const g = d < LS ? Math.min(d, LS - d) : d < LS + UT ? 0 : d < 2 * LS + UT ? Math.min(d - LS - UT, 2 * LS + UT - d) : 0; return lerp(VT, VC, sstep(0, SLOW, g)); };
  const NT = 2000, tt = new Float32Array(NT + 1); for (let i = 0; i < NT; i++) tt[i + 1] = tt[i] + (P / NT) / speedAt((i + 0.5) * P / NT); const T = tt[NT];
  const distAt = t => { t = ((t % T) + T) % T; let lo = 0, hi = NT; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tt[m] <= t) lo = m; else hi = m; } return (lo + (t - tt[lo]) / (tt[lo + 1] - tt[lo])) * P / NT; };
  // pose on the circuit: east along the south lane, a slow U-turn, west along the north lane, another U-turn
  const pose = (d, out) => { let ph;
    if (d < LS) { roadAt(M + d); out.x = o.x - o.tz * R; out.z = o.z + o.tx * R; out.yaw = Math.atan2(o.tx, o.tz); out.pitch = -Math.atan(o.sl); out.lane = 0; }
    else if (d < LS + UT) { roadAt(L - M); ph = (d - LS) / R; const c = Math.cos(ph), sn = Math.sin(ph); out.x = o.x - o.tz * R * c + o.tx * R * sn; out.z = o.z + o.tx * R * c + o.tz * R * sn; out.yaw = Math.atan2(o.tx, o.tz) + ph; out.pitch = 0; out.lane = 2; }
    else if (d < 2 * LS + UT) { roadAt(L - M - (d - LS - UT)); out.x = o.x + o.tz * R; out.z = o.z - o.tx * R; out.yaw = Math.atan2(-o.tx, -o.tz); out.pitch = Math.atan(o.sl); out.lane = 1; }
    else { roadAt(M); ph = (d - 2 * LS - UT) / R; const c = Math.cos(ph), sn = Math.sin(ph); out.x = o.x + o.tz * R * c - o.tx * R * sn; out.z = o.z - o.tx * R * c - o.tz * R * sn; out.yaw = Math.atan2(-o.tx, -o.tz) + ph; out.pitch = 0; out.lane = 3; }
    out.y = o.y; out.d = d; return out; };
  const kinds = ['sedan', 'van', 'sedan', 'pickup', 'sedan', 'van', 'pickup', 'sedan', 'van', 'sedan', 'pickup', 'sedan', 'van', 'pickup'], cnt = { sedan: 0, van: 0, pickup: 0 };
  const cars = kinds.map((k, i) => ({ k, i: cnt[k]++, ph: (i + 0.16 * (h2(i, 71) - 0.5)) / kinds.length, len: CAR_KINDS[k].len, col: CAR_PAINT[i % CAR_PAINT.length], p: {} }));
  return { cars, cnt, T, P, pose, distAt }; })();
const carI = {}; for (const k in CAR_KINDS) { carI[k] = inst(carGeo(k), solidMat, TRAFFIC.cnt[k]); noAO.push(carI[k]); }
for (const c of TRAFFIC.cars) carI[c.k].setColorAt(c.i, _C.set(c.col));
const NCAR = TRAFFIC.cars.length;
const carLightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const carLightI = (() => { const part = (x, y, z, w, h, r, g, b) => { const q = new THREE.BoxGeometry(w, h, 0.05).toNonIndexed(); q.translate(x, y, z); q.deleteAttribute('uv'); q.deleteAttribute('normal'); const c = new Float32Array(q.attributes.position.count * 3); for (let i = 0; i < c.length; i += 3) { c[i] = r; c[i + 1] = g; c[i + 2] = b; } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); return q; };
  const g = mergeGeometries([part(-0.37, 0.43, 1.3, 0.22, 0.1, 1, 0.95, 0.82), part(0.37, 0.43, 1.3, 0.22, 0.1, 1, 0.95, 0.82), part(-0.37, 0.45, -1.3, 0.24, 0.09, 1, 0.07, 0.04), part(0.37, 0.45, -1.3, 0.24, 0.09, 1, 0.07, 0.04)], false); const m = inst(g, carLightMat, NCAR); noAO.push(m); return m; })();
const carBeamI = (() => { const g = new THREE.PlaneGeometry(2.6, 6.5); g.rotateX(-Math.PI / 2); g.translate(0, 0.05, 4.4);
  const m = inst(g, new THREE.MeshBasicMaterial({ map: poolMesh.material.map, color: new THREE.Color('#fff0d2'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), NCAR); m.visible = false; noAO.push(m); return m; })();

/* ---------------------------------------------------------------- people: walkers on fixed routes plus the ones standing about the sites */
const WALK = (() => { const rect = (a0, a1, b0, b1, n, map) => { const pts = []; for (let i = 0; i <= n; i++) pts.push(map(lerp(a0, a1, i / n), b0)); for (let i = n; i >= 0; i--) pts.push(map(lerp(a0, a1, i / n), b1)); return loopOf(pts); };
  const id = (x, z) => [x, z], zx = (z, x) => [x, z], cf = (lx, lz) => siteWorld(SITES.coffeeting, lx, lz), cp = (lz, lx) => { const p = campusAt(lx, lz); return [p.x, p.z]; }, CY = SITES.coffeeting.h + 0.39;
  const routes = [
    { p: rect(-223, -147, 16.55, 14.85, 8, id), y: QY, n: 16, v: 1.25 },                    // quay promenade
    { p: rect(19.8, 44.2, -218.2, -219.4, 4, zx), y: QY - 0.25, n: 3, v: 1.05 },            // west pier
    { p: rect(19.8, 40.2, -157.2, -158.4, 4, zx), y: QY - 0.25, n: 3, v: 1.1 },             // east pier
    { p: rect(-18.5, 19, -2.1, -3.1, 6, cf), y: CY + 0.04, n: 6, v: 1.3 },                  // Coffeeting: cafe front walk
    { p: rect(-16.5, 19.5, 10.6, 9.75, 6, cf), y: CY, n: 6, v: 1.15 },                      // Coffeeting: seafront side of the terrace
    { p: rect(-11.5, 15.5, 0.4, -0.4, 4, cp), y: CAMPUS.h + 0.27, n: 4, v: 1.2 },         // campus lane between the two sites
    { p: rect(-12, 16.5, -45.6, -46.4, 4, cp), y: CAMPUS.h + 0.27, n: 3, v: 1.15 },       // campus lane between Moum and Coffeeting
    { p: rect(181, 223, -0.85, -1.65, 6, id), y: null, n: 3, v: 1.2 },                        // lab village: south verge
    { p: rect(181, 223, -6.35, -5.55, 6, id), y: null, n: 3, v: 1.3 }];                       // lab village: north verge
  const list = []; routes.forEach((r, ri) => { for (let k = 0; k < r.n; k++) list.push({ r, ph: (k + 0.5 * (h2(k, ri + 5) - 0.5)) / r.n, st: h2(k * 7 + ri, 19) * 6.283 }); }); return { routes, list }; })();
const SHIRTS = ['#c8553d', '#2f5f8f', '#e8dcc8', '#3f4a57', '#e2b32f', '#7f927b', '#b86a72', '#f3f2ee', '#4f6b8a', '#d9a05b', '#5d3b6e', '#2f7d6b', '#e58aa0', '#8c9299'], PANTS = ['#2b2f38', '#3f4a57', '#5b4636', '#1f2023', '#6b7078', '#c9b99a', '#2e4563'], SKIN = ['#e6c6a4', '#d8ae86', '#c69872', '#a87850', '#f0d4b8', '#8a5e3c'];
const NWALK = WALK.list.length, NPEOPLE = NWALK + STAND.length;
const pplI = (() => { const T = new Builder(idFrame()), Hd = new Builder(idFrame()), Lm = new Builder(idFrame());
  T.box(0.3, 0.42, 0.17, 0, 0.44, 0, '#ffffff', 0, 0.12); Hd.sph(0.105, 0, 0.985, 0, '#ffffff', 1.08, 1); Lm.box(0.1, 0.44, 0.1, 0, -0.44, 0, '#ffffff', 0, 0.1);
  const hg = Hd.merge(), hp = hg.attributes.position, hc = hg.attributes.color; for (let i = 0; i < hp.count; i++) { const k = hp.getY(i) > 1.02 || hp.getZ(i) < -0.035 ? 0.2 : 1; hc.setXYZ(i, k, k, k); }
  const t = inst(T.merge(), solidMat, NPEOPLE), h = inst(hg, solidMat, NPEOPLE), l = inst(Lm.merge(), solidMat, NPEOPLE * 4); noAO.push(t, h, l); return { t, h, l }; })();
const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
const blobI = inst(groundQuad(), blobMat, NCAR + NPEOPLE); noAO.push(blobI);
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _m3 = new THREE.Matrix4(), _sv = new THREE.Vector3();
// one person = torso + head + four limbs; swing is the walk-cycle angle (0 = standing)
function setPerson(i, x, y, z, yaw, swing, sit) { _m1.makeRotationY(yaw).setPosition(x, y, z); pplI.t.setMatrixAt(i, _m1); pplI.h.setMatrixAt(i, _m1);
  for (let k = 0; k < 4; k++) { const leg = k < 2, s = k % 2 ? 1 : -1; if (leg && sit) { pplI.l.setMatrixAt(i * 4 + k, HIDE); continue; }
    _m2.makeRotationX((leg ? 1 : -0.75) * s * swing).setPosition(leg ? s * 0.078 : s * 0.196, leg ? 0.45 : 0.85, 0); if (!leg) _m2.scale(_sv.set(0.78, 0.8, 0.78)); _m3.multiplyMatrices(_m1, _m2); pplI.l.setMatrixAt(i * 4 + k, _m3); }
  _m1.makeScale(0.62, 1, 0.62).setPosition(x, y + 0.03, z); blobI.setMatrixAt(NCAR + i, _m1); }
{ const c2 = new THREE.Color();
  for (let i = 0; i < NPEOPLE; i++) { const st = i >= NWALK ? STAND[i - NWALK] : null, shirt = st ? st.col : SHIRTS[(i * 5 + 3) % SHIRTS.length], pants = PANTS[(i * 3 + 1) % PANTS.length];
    pplI.t.setColorAt(i, _C.set(shirt)); pplI.h.setColorAt(i, c2.set(SKIN[(i * 7 + 2) % SKIN.length])); for (let k = 0; k < 4; k++) pplI.l.setColorAt(i * 4 + k, k < 2 ? c2.set(pants) : _C);
    if (st) setPerson(i, st.x, st.y, st.z, h2(i, 91) * 6.283, 0.12 * (h2(i, 33) - 0.5), st.sit); } }

function updateLife(t, planeT) {
  // boats and their wakes
  for (let i = 0; i < BOATS.length; i++) { const b = BOATS[i], u = (((b.ph + b.dir * t * b.v / b.path.L) % 1) + 1) % 1; b.path.c.getPointAt(u, _a); b.path.c.getPointAt((u + b.dir * 0.004 + 1) % 1, _b);
    const yaw = Math.atan2(_b.x - _a.x, _b.z - _a.z); _o.position.set(_a.x, 0.06 * Math.sin(t * 1.3 + i * 2.1) - 0.05, _a.z); _o.rotation.set(0.03 * Math.sin(t * 1.1 + i), yaw, (b.k === 'sail' ? 0.1 : 0) + 0.045 * Math.sin(t * 0.9 + i * 1.7), 'YXZ'); _o.scale.setScalar(b.sc); _o.updateMatrix();
    (b.k === 'sail' ? sailI : motorI).setMatrixAt(b.i, _o.matrix);
    _o.position.y = 0; _o.rotation.set(0, yaw, 0); const k = (0.6 + 0.4 * b.sc) * (0.7 + b.v / 26); _o.scale.set(k * (1 + 0.06 * Math.sin(t * 3 + i)), 1, k * (b.k === 'sail' ? 0.8 : 1.15)); _o.updateMatrix(); wakeI.setMatrixAt(i, _o.matrix); }
  sailI.instanceMatrix.needsUpdate = motorI.instanceMatrix.needsUpdate = wakeI.instanceMatrix.needsUpdate = true;
  // dolphins
  for (let i = 0; i < DOLS.length; i++) { const d = DOLS[i], pod = d.pod, L = pod.path.L, AIR = 0.36, cyc = t / pod.P + d.ph, u = cyc - Math.floor(cyc), sAlong = t * pod.v - d.back;
    const place = (s, out) => { const uu = (((s / L) % 1) + 1) % 1; pod.path.c.getPointAt(uu, out); pod.path.c.getPointAt((uu + 0.003) % 1, _c3); const tx = _c3.x - out.x, tz = _c3.z - out.z, l = Math.hypot(tx, tz) || 1; out.x += -tz / l * d.side; out.z += tx / l * d.side; return Math.atan2(tx, tz); };
    const yaw = place(sAlong, _a); let y = -1.5, pitch = 0;
    if (u < AIR) { const s = u / AIR; y = -0.7 + 3.7 * 4 * s * (1 - s) * d.sc / 1.6; pitch = Math.atan2(3.7 * 4 * (1 - 2 * s), pod.v * pod.P * AIR + 3); }
    _o.position.set(_a.x, y, _a.z); _o.rotation.set(-pitch, yaw, 0, 'YXZ'); _o.scale.setScalar(d.sc); _o.updateMatrix(); dolI.setMatrixAt(i, _o.matrix);
    for (let e = 0; e < 2; e++) { const u0 = e ? AIR - 0.03 : -0.02, k = (u - u0) / 0.22; if (k < 0 || k > 1) { splashI.setMatrixAt(i * 2 + e, HIDE); continue; }
      place(sAlong - (u - (e ? AIR : 0)) * pod.P * pod.v, _b); _o.position.set(_b.x, 0, _b.z); _o.rotation.set(0, i + e, 0); const w = d.sc * (0.7 + 1.5 * k); _o.scale.set(w, d.sc * (0.1 + 1.5 * Math.sin(Math.PI * k)), w); _o.updateMatrix(); splashI.setMatrixAt(i * 2 + e, _o.matrix); } }
  dolI.instanceMatrix.needsUpdate = splashI.instanceMatrix.needsUpdate = true;
  // fish
  for (let s = 0; s < SCHOOLS.length; s++) { const [cx, cz, R] = SCHOOLS[s], dir = s % 2 ? 1 : -1, ox = Math.cos(t * 0.11 + s) * 2.5, oz = Math.sin(t * 0.09 + s * 2) * 2.5;
    for (let j = 0; j < FISH_N; j++) { const a = dir * (t * 0.42 + j * 0.23) + s * 1.3 + 0.3 * Math.sin(t * 0.7 + j), r = R * (0.5 + 0.5 * h2(j, s + 40)) + 0.5 * Math.sin(t * 1.1 + j * 2.3);
      _o.position.set(cx + ox + Math.cos(a) * r, -0.32 + 0.08 * Math.sin(t * 2 + j), cz + oz + Math.sin(a) * r); _o.rotation.set(0, Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir) + 0.3 * Math.sin(t * 8 + j * 1.9), 0); _o.scale.setScalar(1.5 + 0.5 * h2(j, s + 3)); _o.updateMatrix(); fishI.setMatrixAt(s * FISH_N + j, _o.matrix); } }
  fishI.instanceMatrix.needsUpdate = true;
  // gulls
  for (let i = 0; i < GULLS.length; i++) { const g = GULLS[i], a = g.ph + t * g.w; _o.position.set(g.cx + Math.cos(a) * g.r, g.y + 1.2 * Math.sin(t * 0.6 + i), g.cz + Math.sin(a) * g.r); _o.rotation.set(0, Math.atan2(-Math.sin(a) * Math.sign(g.w), Math.cos(a) * Math.sign(g.w)), -0.3 * Math.sign(g.w), 'YXZ');
    _o.scale.set(1.25, 0.2 + 1.1 * Math.sin(t * 7 + i * 1.9), 1.25); _o.updateMatrix(); gullI.setMatrixAt(i, _o.matrix); }
  gullI.instanceMatrix.needsUpdate = true;
  // helicopter: pose, rotor (a blurred disc at speed, the blades themselves once it runs down), lights, downwash on the water
  { const o = heliAt(planeT, HST), F = FLIGHT, f = o.spin, ang = F.angle(planeT), slow = f < 0.55;
    heli.position.copy(o.p); heli.quaternion.setFromEuler(_he.set(o.pitch, o.yaw, o.bank, 'YXZ'));
    heliBlades.visible = slow; heliDisc.visible = heliTailDisc.visible = f > 0.2; heliBlurMat.opacity = sstep(0.2, 0.6, f);
    if (slow) { for (let j = 0; j < 4; j++) { _hm.makeRotationY(ang + j * Math.PI / 2).setPosition(H_HUB[0], H_HUB[1], H_HUB[2]); heliBlades.setMatrixAt(j, _hm); }
      for (let j = 0; j < 2; j++) { _hm.makeRotationX(ang * 4.9 + j * Math.PI).multiply(H_TB).setPosition(H_TAIL[0], H_TAIL[1], H_TAIL[2]); heliBlades.setMatrixAt(4 + j, _hm); } heliBlades.instanceMatrix.needsUpdate = true; }
    heliDisc.rotation.y = ang * 0.19; heliTailDisc.rotation.set(ang * 0.47, 0, Math.PI / 2);
    // the beacon flashes once a second while the rotor turns; the position lights drop to a glimmer once it has stopped
    const lc = heliLights.geometry.attributes.color, nav = heliEnv.light * lerp(1, 0.12, sstep(F.TSTOP, F.TSTOP + 1.5, planeT)), fl = planeT - Math.floor(planeT + 0.5), bc = f > 0 ? heliEnv.light * 1.7 * Math.exp(-((fl / 0.16) ** 2)) : 0;
    H_LIGHTS.forEach((l, i) => { const k = i < 3 ? nav : bc; lc.setXYZ(i, l[3] * k, l[4] * k, l[5] * k); }); lc.needsUpdate = true;
    const hs = o.p.y - H_SKID * HS, w = f > 0.5 ? sstep(24, 9, hs) * sstep(-0.3, -1.6, sampleH(o.p.x, o.p.z)) : 0; washI.visible = w > 0.01;
    if (washI.visible) { for (let i = 0; i < 3; i++) { const u = (t * 0.6 + i / 3) % 1, r = HS * H_R * (0.85 + 1.5 * u); _o.position.set(o.p.x, 0.08, o.p.z); _o.rotation.set(0, i * 2.1 + t * 0.25, 0); _o.scale.set(r, 1, r); _o.updateMatrix(); washI.setMatrixAt(i, _o.matrix); washI.setColorAt(i, _C.setScalar(w * heliEnv.wash * Math.sin(Math.PI * u) ** 1.5)); }
      washI.instanceMatrix.needsUpdate = washI.instanceColor.needsUpdate = true; } }
  // cars
  for (let i = 0; i < NCAR; i++) { const c = TRAFFIC.cars[i], p = TRAFFIC.pose(TRAFFIC.distAt(t + c.ph * TRAFFIC.T), c.p);
    _o.position.set(p.x, p.y, p.z); _o.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); _o.scale.setScalar(1); _o.updateMatrix(); carI[c.k].setMatrixAt(c.i, _o.matrix);
    _o.scale.set(1, 1, c.len / 2.6); _o.updateMatrix(); carLightI.setMatrixAt(i, _o.matrix);
    _o.rotation.set(0, p.yaw, 0); _o.scale.setScalar(1); _o.updateMatrix(); carBeamI.setMatrixAt(i, _o.matrix);
    _o.position.y = p.y + 0.03; _o.scale.set(1.6, 1, c.len * 1.14); _o.updateMatrix(); blobI.setMatrixAt(i, _o.matrix); }
  for (const k in carI) carI[k].instanceMatrix.needsUpdate = true; carLightI.instanceMatrix.needsUpdate = carBeamI.instanceMatrix.needsUpdate = true;
  // walkers: position from the route, stride from the distance covered
  for (let i = 0; i < NWALK; i++) { const w = WALK.list[i], r = w.r, L = r.p.L, d = t * r.v, u = (((w.ph + d / L) % 1) + 1) % 1; r.p.c.getPointAt(u, _a); r.p.c.getPointAt((u + 0.35 / L) % 1, _b);
    const ph = d * 6.83 + w.st, y = (r.y === null ? sampleH(_a.x, _a.z) + 0.03 : r.y) + 0.022 * Math.abs(Math.cos(ph));
    setPerson(i, _a.x, y, _a.z, Math.atan2(_b.x - _a.x, _b.z - _a.z), 0.62 * Math.sin(ph), false); w.x = _a.x; w.z = _a.z; w.sw = Math.sin(ph); }
  pplI.t.instanceMatrix.needsUpdate = pplI.h.instanceMatrix.needsUpdate = pplI.l.instanceMatrix.needsUpdate = blobI.instanceMatrix.needsUpdate = true;
  SWAY.value = t;
  if (beam.visible) beam.rotation.y = t * 0.55;
}

await stage('life');
/* ---------------------------------------------------------------- camera, flights */
const controls = new OrbitControls(camera, canvas);
undo.push(() => controls.dispose());
controls.enableDamping = true; controls.dampingFactor = 0.08; controls.rotateSpeed = 0.55; controls.zoomSpeed = 0.9; controls.enablePan = false;
controls.minPolarAngle = 0.18; controls.maxPolarAngle = 1.5; controls.minDistance = 40; controls.maxDistance = 1300;
const state = { t: new THREE.Vector3(), r: 400, th: 0, ph: 0.8, ox: 0, oy: 0 };
let current = null, tween = null, mode = null, userMoved = false, intro = null, introStatic = false, planeSkip = 0, tStart = null, skipClickUntil = 0;
const HELIVIEW = VIEW === 'heli' || VIEW === 'jet';   // close on the helicopter (the old name still works)
let lastKey = '', frames = 0, ready = false; const TM = { ready: 0, introEnd: 0, introClock: 0, lastFly: 0, assets: 0, stages: stageLog }; /* timings read by the checks */
const portrait = () => innerWidth / innerHeight < 0.9;
const HF = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const PANEL_W = 408;
function overviewState() { const asp = innerWidth / innerHeight; if (portrait()) return { t: new THREE.Vector3(-6, 3, 2), r: 118 / (HF * asp), th: -Math.PI / 2 + 0.3, ph: 0.6, ox: 0, oy: 0 };
  return { t: new THREE.Vector3(-5, 3, 8), r: Math.max(440, 266 / (HF * asp)), th: -0.06, ph: 0.86, ox: 0, oy: 0 }; }
function horizonState() { return { t: new THREE.Vector3(-20, 8, 0), r: portrait() ? 520 : 360, th: -0.5, ph: 1.468, ox: 0, oy: 0 }; }
const BILLC = new THREE.Vector3().setFromMatrixPosition(BILLM), _hp = new THREE.Vector3(), _hf = new THREE.Vector3();
function harbourState() { const asp = innerWidth / innerHeight, pt = portrait(), r = pt ? BILL.w / (2 * HF * asp * 0.8) : 80, ph = 1.5, EYE = 4.8;
  const s = { t: new THREE.Vector3(BILLC.x, EYE - r * Math.cos(ph), BILLC.z), r, th: BILL.ry - 0.02, ph, ox: 0, oy: 0 };
  // where the panel centre would fall on screen, then shift the frame so it lands at 43 % of the height
  camPosOf(s, _hp); _hf.subVectors(s.t, _hp).normalize(); const d = BILLC.clone().sub(_hp), fz = d.dot(_hf), up = new THREE.Vector3(0, 1, 0).addScaledVector(_hf, -_hf.y).normalize();
  s.oy = (0.5 - 0.5 * d.dot(up) / (fz * HF) - (pt ? 0.4 : 0.43)) * innerHeight; return s; }
function labState() { const asp = innerWidth / innerHeight; return { t: new THREE.Vector3(LABC.x - 1, LABC.h + 3, LABC.z + 1), r: portrait() ? 27 / (HF * asp) : 106, th: -0.42, ph: 0.9, ox: 0, oy: 0 }; }
function siteState(slug) { const s = SITES[slug], asp = innerWidth / innerHeight, pt = portrait();
  return { t: new THREE.Vector3(s.x, s.h + (s.top > 20 ? 8.5 : 3.5), s.z), r: pt ? Math.max(s.dist, (s.lab || s.small ? 17 : 31) / (HF * asp)) : s.dist, th: s.az + s.rot, ph: 0.98, ox: pt ? 0 : -(Math.min(PANEL_W, innerWidth * 0.4)) / 2, oy: pt ? innerHeight * 0.24 : 0 }; }
const homeState = () => mode === 'horizon' ? horizonState() : mode === 'harbor' ? harbourState() : current ? siteState(current) : mode === 'lab' ? labState() : overviewState();
const camPosOf = (s, out) => out.set(s.t.x + s.r * Math.sin(s.ph) * Math.sin(s.th), s.t.y + s.r * Math.cos(s.ph), s.t.z + s.r * Math.sin(s.ph) * Math.cos(s.th));
function applyState(s) { state.t.copy(s.t); state.r = s.r; state.th = s.th; state.ph = s.ph; state.ox = s.ox; state.oy = s.oy;
  controls.target.copy(s.t); camPosOf(s, camera.position); camera.lookAt(s.t);
  if (s.ox || s.oy) camera.setViewOffset(innerWidth, innerHeight, s.ox, s.oy, innerWidth, innerHeight); else camera.clearViewOffset(); camera.updateProjectionMatrix(); }
function readState() { const o = new THREE.Vector3().subVectors(camera.position, controls.target), sp = new THREE.Spherical().setFromVector3(o); state.t.copy(controls.target); state.r = sp.radius; state.th = sp.theta; state.ph = sp.phi; }
function fly(to, dur) { readState(); userMoved = false; if (REDUCED || dur === 0) { tween = null; applyState(to); controls.update(); invalidate(); return; }
  const from = { t: state.t.clone(), r: state.r, th: state.th, ph: state.ph, ox: state.ox, oy: state.oy }; let dth = to.th - from.th; dth = ((dth + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  tween = { from, to, dth, t0: performance.now(), dur }; controls.enabled = false; }
function stepTween(now) { if (!tween) return false; const k = clamp((now - tween.t0) / tween.dur, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, f = tween.from, to = tween.to;
  applyState({ t: new THREE.Vector3().lerpVectors(f.t, to.t, e), r: lerp(f.r, to.r, e) + Math.sin(Math.PI * e) * Math.min(60, f.t.distanceTo(to.t) * 0.25), th: f.th + tween.dth * e, ph: lerp(f.ph, to.ph, e), ox: lerp(f.ox, to.ox, e), oy: lerp(f.oy, to.oy, e) });
  if (k >= 1) { TM.lastFly = Math.round(now - tween.t0); tween = null; controls.enabled = true; controls.update(); } return true; }
controls.addEventListener('start', () => { tween = null; controls.enabled = true; userMoved = true; });
// opening flight: the camera follows behind and to the right of the helicopter, then lifts away into the overview as it lets down onto the pad
const _ip = new THREE.Vector3(), _it = new THREE.Vector3(), _io = new THREE.Vector3(), _i1 = new THREE.Vector3(), _ih = { p: new THREE.Vector3() };
function introPose(t) { const F = FLIGHT, back = Math.max(0, F.dist(t) - 21), ov = overviewState(), h = heliAt(t, _ih).p;
  F.at(back, _ip); F.at(back + 3, _i1); _i1.sub(_ip).setY(0).normalize();   // the direction of travel at the camera's place on the path
  _ip.x -= _i1.z * 7.5; _ip.z += _i1.x * 7.5; _ip.y = Math.max(_ip.y + 5.2, h.y + 3.6); _it.copy(h).addScaledVector(_i1, 5); _it.y += 0.4;
  const x = clamp((t - INTRO_BLEND) / (INTRO_T - INTRO_BLEND), 0, 1), w = x * x * x * (x * (x * 6 - 15) + 10);
  camera.position.lerpVectors(_ip, camPosOf(ov, _io), w); _it.lerp(ov.t, w); controls.target.copy(_it); camera.up.set(0, 1, 0); camera.lookAt(_it); camera.clearViewOffset(); camera.updateProjectionMatrix(); }
// skipping puts the helicopter on the pad with its rotor stopped
function endIntro() { if (!intro) return; const el = tStart === null ? 0 : (performance.now() - tStart) / 1000; TM.introEnd = performance.now(); TM.introClock = +el.toFixed(2); if (el < INTRO_T) { planeSkip = FLIGHT.PARK - el; skipClickUntil = performance.now() + 450; }
  intro = null; root.classList.remove('intro'); controls.enabled = true; applyState(overviewState()); controls.update(); invalidate(); }
for (const ev of ['pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(ev, () => { if (intro) endIntro(); }, { capture: true, passive: true });

/* ---------------------------------------------------------------- time of day -> lights, sky, sea, lamps */
let ENV = null, hourNow = 12, liveClock = HOURQ === null;
let envDirty = true, envStamp = -1e9; const SKYSUN = new THREE.Vector3(0, 1, 0);
function applyEnv(h) { hourNow = h; const e = ENV = envAt(h), b = bodyDirs(h), deep = h < 4.6 || h >= 20, moonIn = h >= 20 ? sstep(20, 20.4, h) : h < 4.6 ? sstep(4.6, 4.2, h) : 0, nt = e.night;
  LDIR.copy(b.isNight ? b.moonD : b.sunD); const minY = Math.sin(THREE.MathUtils.degToRad(17));
  if (LDIR.y < minY) { LDIR.y = 0; if (LDIR.lengthSq() < 1e-6) LDIR.set(-1, 0, 0); LDIR.normalize().multiplyScalar(Math.sqrt(1 - minY * minY)); LDIR.y = minY; }
  sun.color.setRGB(e.sun[0], e.sun[1], e.sun[2], THREE.SRGBColorSpace); sun.intensity = e.sunI * 0.92;
  hemi.color.setRGB(e.hs[0], e.hs[1], e.hs[2], THREE.SRGBColorSpace); hemi.groundColor.setRGB(e.hg[0], e.hg[1], e.hg[2], THREE.SRGBColorSpace); hemi.intensity = e.hI * lerp(0.42, 0.8, nt);
  scene.environmentIntensity = lerp(0.48, 1.0, nt);
  // the sky model's sun sits lower than the shadow-casting light in the warm hours, so the golden light keeps its long glow
  const el = Math.asin(clamp(b.sunD.y, -1, 1)), elS = el > 0 ? el * (1 - 0.72 * e.seaW) : el, hl = Math.hypot(b.sunD.x, b.sunD.z) || 1;
  SKYSUN.set(b.sunD.x / hl * Math.cos(elS), Math.sin(elS), b.sunD.z / hl * Math.cos(elS));
  HZ.hzSun.value.copy(deep ? b.moonD : SKYSUN); HZ.hzCool.value.fromArray(e.cool); HZ.hzWarm.value.fromArray(e.warm); HZ.hzGlow.value.fromArray(e.glow); HZ.skyLow.value.fromArray(e.low); HZ.skyZen.value.fromArray(e.zen); HZ.hzDisc.value.fromArray(e.disc);
  HZ.hzDens.value = 0.0009 + 0.0009 * e.seaW;
  const su = skyMat.uniforms, lowS = sstep(0.5, 0.03, elS); su.sunPosition.value.copy(SKYSUN); su.turbidity.value = lerp(2.6, 8.5, lowS); su.rayleigh.value = lerp(1.0, 2.7, lowS); su.mieCoefficient.value = lerp(0.004, 0.011, lowS); su.mieDirectionalG.value = 0.86;
  su.uGain.value = lerp(0.36, 0.42, lowS); su.cloudA.value.fromArray(e.cA); su.cloudB.value.fromArray(e.cB); su.uNight.value = nt; su.uMoon.value = moonIn; su.uMoonDir.value.copy(b.moonD);
  const wu = seaMat.uniforms, sk = e.glintK * (deep ? moonIn : 1); wu.uSea.value.fromArray(e.sea); wu.uSunDir.value.copy(deep ? b.moonD : SKYSUN); wu.uFoam.value = lerp(1, 0.3, nt);
  wu.uSunCol.value.set(sun.color.r, sun.color.g, sun.color.b).multiplyScalar(sk * lerp(3.2, 0.22, nt)); wu.uLand.value.set(0.05, 0.065, 0.04).multiplyScalar(lerp(1, 0.08, nt));
  glowMat.color.setRGB(e.win[0], e.win[1], e.win[2]); signMat.emissiveIntensity = lerp(0.34, 1.3, nt);
  WIN.value.set(2.4 * sstep(0.12, 0.7, nt), 0.62); BILLN.value = sstep(0.1, 0.6, nt); billMat.emissiveIntensity = lerp(0.45, 1.0, BILLN.value);
  screenLevel = lerp(1.0, 0.85, nt); for (const m of screenMats) paintScreen(m);
  foamMat.color.setScalar(lerp(1, 0.3, nt)); wakeMat.color.setScalar(lerp(1, 0.3, nt)); heliBlurMat.color.setScalar(lerp(1, 0.3, nt)); heliEnv.light = lerp(0.3, 2.6, sstep(0.05, 0.5, nt)); heliEnv.wash = lerp(0.5, 0.12, nt);
  poolMesh.visible = nt > 0.03; poolMesh.material.opacity = 0.55 * nt; beam.visible = nt > 0.3; beam.material.opacity = 0.4 * nt;
  carLightMat.color.setScalar(lerp(0.6, 3.4, sstep(0.05, 0.5, nt))); carBeamI.visible = nt > 0.25; carBeamI.material.opacity = 0.42 * nt;
  const dayK = (1 - nt) * clamp(e.sunI / 3, 0, 1); blobMat.opacity = 0.14 + 0.3 * dayK;
  if (post) post.bloom.strength = lerp(0.2, 0.55, nt);
  envDirty = true; lastKey = ''; invalidate(); }

/* ---------------------------------------------------------------- UI */
const $ = id => root.querySelector('#' + id), tabsEl = $('tabs'), labelsEl = $('labels'), panel = $('panel');
undo.push(() => { tabsEl.textContent = ''; labelsEl.textContent = ''; panel.textContent = ''; panel.className = 'panel'; root.classList.remove('intro', 'has-panel'); root.style.removeProperty('--sheet'); for (const k of ['ready', 'calls', 'tris', 'quality', 'error']) delete root.dataset[k]; });
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tabBtns = {}, labelEls = {}, LABN = ORDER.filter(k => SITES[k].lab).length;
function mkTab(key, text) { const b = document.createElement('button'); b.className = 'tab'; b.type = 'button'; b.setAttribute('role', 'tab'); b.innerHTML = (key ? '<i></i>' : '') + esc(text); b.addEventListener('click', () => select(key)); tabsEl.appendChild(b); tabBtns[key || ''] = b; }
function mkLabel(key, html, cls) { const l = document.createElement('button'); l.className = 'lab' + (cls ? ' ' + cls : ''); l.type = 'button'; l.innerHTML = html; l.addEventListener('click', () => select(key)); labelsEl.appendChild(l); labelEls[key] = l; }
mkTab(null, '전체 섬');
for (const k of ORDER) { const s = SITES[k]; if (!s.lab) mkTab(k, s.name); mkLabel(k, esc(s.name), s.lab ? 'mini' : ''); }
mkTab('lab', '개인 프로젝트'); mkLabel('lab', `개인 프로젝트<small>${LABN}</small>`, 'group');
const EXT_ICON = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 2.5h5v5M9.5 2.5 3 9"/></svg>';
function renderPanel(key) { const s = SITES[key], p = s.p, l = s.l, c = s.c;
  let h = `<button class="close" type="button" aria-label="닫기"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 3l8 8M11 3l-8 8"/></svg></button>`;
  if (p) { const short = p.facts.map(f => f.value.length <= 34), half = short.map(() => false); for (let i = 0; i < short.length - 1; i++) if (short[i] && short[i + 1] && !half[i]) { half[i] = half[i + 1] = true; i++; }
    const facts = p.facts.map((f, i) => `<div class="fact${half[i] ? '' : ' wide'}${f.label === '성과' ? ' key' : ''}"><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('');
    h += `<div class="cat"><b style="background:${esc(p.accent)}"></b>${esc(p.category)}</div>
  <h2>${esc(p.name)}${p.kind === 'independent' ? '<span class="badge">개인 프로젝트</span>' : ''}</h2>
  <p class="meta"><span>${esc(p.role)}</span><span>${esc(p.period)}</span></p>
  <p class="over">${esc(p.overview)}</p>
  <div class="thumb${p.screen.height > p.screen.width * 1.15 ? ' tall' : ''}"><img src="${esc(p.screen.src)}" width="${p.screen.width}" height="${p.screen.height}" alt="${esc(p.name)}"></div>
  <dl class="facts">${facts}</dl>
  ${typeof STORY !== 'undefined' && STORY[key] ? '<button class="more" type="button" aria-haspopup="dialog">더보기</button>' : ''}`; }
  else if (c) h += `<div class="cat"><b></b>${esc(c.company)}</div>
  <h2>${esc(c.name)}</h2>
  <p class="meta"><span>${esc(c.role)}</span><span>${esc(c.period)}</span></p>
  <p class="over">${esc(c.summary)}</p>
  <ul class="stack" aria-label="주요 내용">${c.highlights.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  else h += `<div class="cat"><b></b>개인 프로젝트</div>
  <h2>${esc(l.name)}</h2>
  <p class="meta"><span>${esc(l.year)}</span></p>
  <p class="over">${esc(l.tagline)}</p>
  <div class="thumb shot"><img src="${esc(l.screen.src)}" width="${l.screen.width}" height="${l.screen.height}" alt="${esc(l.name)} 화면"></div>`;
  if (l) { h += `<ul class="stack" aria-label="사용 기술">${l.stack.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    if (/^https?:\/\//.test(l.link)) h += `<a class="link" href="${esc(l.link)}" target="_blank" rel="noopener">${esc(l.link.replace(/^https?:\/\//, ''))}${EXT_ICON}</a>`; }
  panel.innerHTML = h; panel.querySelector('.close').addEventListener('click', () => select(null)); { const mb = panel.querySelector('.more'); if (mb) mb.addEventListener('click', () => openStory(key, mb)); } panel.scrollTop = 0;
  fitPanel(); }
function fitPanel() { panel.classList.remove('dense'); if (innerWidth > 700 && panel.scrollHeight > panel.clientHeight + 1) panel.classList.add('dense'); root.style.setProperty('--sheet', panel.offsetHeight + 'px'); }
const navIndex = () => current ? ORDER.indexOf(current) : mode === 'lab' ? ORDER.findIndex(k => SITES[k].lab) - 0.5 : -1;
function step(d) { const i = navIndex(), n = d < 0 ? Math.ceil(i) - 1 : Math.floor(i) + 1; if (n >= 0 && n < ORDER.length) select(ORDER[n]); }
function select(key, instant) { mode = key === 'lab' ? 'lab' : null; current = key && SITES[key] ? key : null;
  const tabKey = current ? (SITES[current].lab ? 'lab' : current) : mode === 'lab' ? 'lab' : '';
  for (const k in tabBtns) tabBtns[k].setAttribute('aria-selected', String(k === tabKey));
  for (const k in labelEls) labelEls[k].classList.toggle('on', k === current);
  if (current) { panel.classList.add('open'); root.classList.add('has-panel'); renderPanel(current); }
  else { panel.classList.remove('open'); root.classList.remove('has-panel'); }
  tabBtns[tabKey].scrollIntoView({ block: 'nearest', inline: 'center', behavior: instant || REDUCED ? 'auto' : 'smooth' });
  const i = navIndex(); $('prev').disabled = Math.ceil(i) - 1 < 0; $('next').disabled = Math.floor(i) + 1 >= ORDER.length;
  fly(homeState(), instant ? 0 : 1250); }
$('prev').addEventListener('click', () => step(-1)); $('next').addEventListener('click', () => step(1));
$('zin').addEventListener('click', () => { readState(); fly({ ...state, t: state.t.clone(), r: Math.max(controls.minDistance, state.r * 0.72) }, 380); userMoved = true; });
$('zout').addEventListener('click', () => { readState(); fly({ ...state, t: state.t.clone(), r: Math.min(controls.maxDistance, state.r * 1.38) }, 380); userMoved = true; });
$('zreset').addEventListener('click', () => select(null));
// ---- ask: POST /api/ask ({ question, history }) answers { answer, grounded, slugs }, or { error } with 4xx/5xx
const askForm = $('ask'), askTa = askForm.querySelector('textarea'), askBtn = askForm.querySelector('button[type=submit]'), ansEl = $('answer');
const ansQ = ansEl.querySelector('.aq'), ansT = ansEl.querySelector('.at'), ansS = ansEl.querySelector('.as');
const askHist = []; let askBusy = false;   // askHist: { question, answer } turns; the last four go with each question
function showAnswer(q, text, slugs, cls) {
  ansEl.hidden = false; ansEl.className = 'answer' + (cls ? ' ' + cls : ''); ansQ.textContent = q; ansT.textContent = text; ansS.textContent = '';
  for (const s of slugs) { const b = document.createElement('button'); b.type = 'button'; b.textContent = SITES[s].name + ' 현장 보기'; b.addEventListener('click', () => select(s)); ansS.appendChild(b); }
}
async function ask(q) {
  q = q.trim().slice(0, 300); if (!q || askBusy) return;
  askBusy = true; askBtn.disabled = true; showAnswer(q, '포트폴리오에서 찾는 중…', [], 'loading');
  try {
    const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: q, history: askHist.slice(-4) }), signal: AC.signal });
    const v = await r.json().catch(() => null);
    if (!r.ok) throw { status: r.status, text: v && typeof v.error === 'string' ? v.error : '' };
    const a = String((v && v.answer) || '').trim(), slugs = [...new Set((v && Array.isArray(v.slugs) ? v.slugs : []).filter(s => SITES[s] && !SITES[s].lab || s === 'touchpoint'))].slice(0, 3);
    if (!a) throw {};
    askHist.push({ question: q, answer: a }); askTa.value = ''; showAnswer(q, a, slugs, v.grounded === false ? 'miss' : '');
    if (slugs[0] && innerWidth > 700) select(slugs[0]);
  } catch (err) {
    if (dead) return;
    showAnswer(q, (err && err.text) || (err && err.status === 429 ? '질문이 몰렸어요. 잠시 후 다시 물어봐 주세요.' : '지금은 답할 수 없어요. 잠시 후 다시 시도해 주세요.'), [], 'miss');
  } finally { askBusy = false; askBtn.disabled = !askTa.value.trim(); }
}
askForm.addEventListener('submit', e => { e.preventDefault(); void ask(askTa.value); });
askTa.addEventListener('input', () => { askBtn.disabled = askBusy || !askTa.value.trim(); });
askTa.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); void ask(askTa.value); } });
ansEl.querySelector('.ax').addEventListener('click', () => { ansEl.hidden = true; askTa.focus(); });
// time control
const timeEl = $('time'), hourEl = $('hour'), hourOut = $('hourOut'), nowBtn = $('now'), timeToggle = $('timeToggle');
const nowHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
const fmtHour = h => { const m = Math.round(h * 60); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
function setHour(h, live) { liveClock = live; hourEl.value = String(Math.round(h * 4) / 4); hourOut.textContent = fmtHour(h); hourEl.setAttribute('aria-valuetext', fmtHour(h)); nowBtn.setAttribute('aria-pressed', String(live)); applyEnv(h); }
hourEl.addEventListener('input', () => setHour(parseFloat(hourEl.value), false));
nowBtn.addEventListener('click', () => setHour(nowHour(), true));
const setTimeOpen = o => { timeEl.classList.toggle('closed', !o); timeToggle.setAttribute('aria-expanded', String(o)); };
timeToggle.addEventListener('click', () => setTimeOpen(timeEl.classList.contains('closed')));
setTimeOpen(innerWidth > 700);
if (!STATIC) setInterval(() => { if (liveClock) setHour(nowHour(), true); }, 30000);
// picking
const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let down = null;
const pickAt = (x, y) => { ptr.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ptr, camera); const h = ray.intersectObjects(hit, false)[0]; return h ? h.object.userData.slug : null; };
canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener('pointerup', e => { if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null; if (moved < 6 && dt < 600 && performance.now() > skipClickUntil) { const s = pickAt(e.clientX, e.clientY); if (s && s !== current) select(s); } });
let hoverT = 0; canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons) return; const n = performance.now(); if (n - hoverT < 60) return; hoverT = n; canvas.style.cursor = pickAt(e.clientX, e.clientY) ? 'pointer' : 'grab'; });
addEventListener('keydown', e => { const tg = e.target; if (tg && tg.nodeType === 1 && (/^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName) || tg.isContentEditable)) return;
  if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } else if (e.key === 'Escape' && (current || mode === 'lab')) select(null); });

const _v = new THREE.Vector3(), _lc = new THREE.Vector3(LABC.x, LABC.h, LABC.z);
const BLOCKERS = [$('time'), root.querySelector('.ctl'), root.querySelector('.nav')];
function updateLabels() { const boxes = [], near = camera.position.distanceTo(_lc) < 330, blk = BLOCKERS.map(e => e.getBoundingClientRect());
  for (const a of anchors) { const el = labelEls[a.slug]; if ((a.lab && !near) || (a.group && near)) { el.style.display = 'none'; continue; }
    _v.copy(a.v).project(camera); const vis = _v.z < 1 && _v.z > -1; if (!vis) { el.style.display = 'none'; continue; } el.style.display = '';
    const x = (_v.x * 0.5 + 0.5) * innerWidth, y = (-_v.y * 0.5 + 0.5) * innerHeight - 12, pr = current && !portrait() ? panel.getBoundingClientRect().right : 0;
    if (x < Math.max(24, pr + 30) || x > innerWidth - 24 || y < 96 || y > innerHeight - (current && portrait() ? innerHeight * 0.52 : 80)) { el.style.display = 'none'; continue; }
    const w = el.offsetWidth, h = el.offsetHeight; boxes.push({ el, x, y, w, h, z: _v.z }); }
  boxes.sort((a, b) => a.y - b.y);
  for (let it = 0; it < 4; it++) for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i], b = boxes[j]; if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 6 && b.y - a.y < a.h + 5) { const push = (a.h + 5 - (b.y - a.y)) / 2; a.y -= push; b.y += push; } }
  for (const b of boxes) { const x = clamp(b.x, b.w / 2 + 6, innerWidth - b.w / 2 - 6);
    if (blk.some(r => x + b.w / 2 > r.left - 2 && x - b.w / 2 < r.right + 2 && b.y > r.top - 2 && b.y - b.h < r.bottom + 2)) { b.el.style.display = 'none'; continue; }
    b.el.style.transform = `translate(${Math.round(x - b.w / 2)}px,${Math.round(b.y - b.h)}px)`; } }

/* ---------------------------------------------------------------- quality: high = composer (AO, bloom, tone map, FXAA, grade); low = direct render with MSAA */
let post = null;
undo.push(() => { if (post) { post.composer.dispose(); post.scenePass.dispose(); post.gtao.dispose(); post.bloom.dispose(); post = null; } });
const GradeShader = { uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 q = vUv - 0.5; float v = smoothstep(0.86, 0.3, length(q * vec2(1.0, 0.82)));
  vec3 g = c.rgb * mix(0.8, 1.0, v); float l = dot(g, vec3(0.299, 0.587, 0.114)); g = mix(vec3(l), g, 1.14); g = g * g * (3.0 - 2.0 * g) * 0.22 + g * 0.78;
  gl_FragColor = vec4(g, c.a); }` };
// The scene is drawn once into its own multisampled target and resolved into the composer's plain buffers: multisampling both ping-pong targets cost about 10 ms a frame at 1440x900.
class ScenePass extends Pass { constructor(w, h, samples) { super(); this.needsSwap = false; this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples });
    this.quad = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: this.rt.texture } }, vertexShader: GradeShader.vertexShader, fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ gl_FragColor = texture2D(tDiffuse, vUv); }', depthTest: false, depthWrite: false })); }
  setSize(w, h) { this.rt.setSize(w, h); }
  render(r, writeBuffer, readBuffer) { r.setRenderTarget(this.rt); r.render(scene, camera); r.setRenderTarget(readBuffer); this.quad.render(r); }
  dispose() { this.rt.dispose(); this.quad.material.dispose(); this.quad.dispose(); } }
function makePost() { const dpr = renderer.getPixelRatio(), w = innerWidth, h = innerHeight;
  const rt = new THREE.WebGLRenderTarget(w * dpr, h * dpr, { type: THREE.HalfFloatType, depthBuffer: false }), composer = new EffectComposer(renderer, rt), scenePass = new ScenePass(w * dpr, h * dpr, dpr <= 1.5 ? 4 : 0);
  const gtao = new GTAOPass(scene, camera, w * dpr, h * dpr); gtao.updateGtaoMaterial({ radius: 2.4, distanceExponent: 1.3, thickness: 1.4, scale: 1.15, samples: 12, screenSpaceRadius: false }); gtao.blendIntensity = 0.95;
  { const ov = gtao.overrideVisibility.bind(gtao), rv = gtao.restoreVisibility.bind(gtao), vis = [];   // keep water, sky, leaf cards, glows and the moving figures out of the AO depth pass
    gtao.overrideVisibility = () => { ov(); for (let i = 0; i < noAO.length; i++) { vis[i] = noAO[i].visible; noAO[i].visible = false; } };
    gtao.restoreVisibility = () => { rv(); for (let i = 0; i < noAO.length; i++) noAO[i].visible = vis[i]; }; }
  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.25, 0.6, 1.0), fxaa = new ShaderPass(FXAAShader), grade = new ShaderPass(GradeShader);
  composer.addPass(scenePass); composer.addPass(gtao); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(fxaa); composer.addPass(grade);
  const p = { composer, gtao, bloom, fxaa, scenePass, size() { const d = renderer.getPixelRatio(); composer.setPixelRatio(d); composer.setSize(innerWidth, innerHeight); fxaa.material.uniforms.resolution.value.set(1 / (innerWidth * d), 1 / (innerHeight * d)); gtao.setSize(Math.round(innerWidth * d * 0.5), Math.round(innerHeight * d * 0.5)); } };   // AO at half resolution: the full-resolution crop was indistinguishable
  p.size(); return p; }
function setQuality(q) { if (q === quality && (q === 'low' || post)) return; quality = q; if (ready) root.dataset.quality = q; renderer.setPixelRatio(pixelRatio()); renderer.setSize(innerWidth, innerHeight, false);
  if (post) { post.composer.dispose(); post.scenePass.dispose(); post.gtao.dispose(); post.bloom.dispose(); post = null; }
  if (q === 'high') { post = makePost(); if (ENV) post.bloom.strength = lerp(0.2, 0.55, ENV.night); }
  else if (sun.shadow.mapSize.x > 2048) { sun.shadow.mapSize.setScalar(2048); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  lastKey = ''; invalidate(); }
let bench = null, autoQ = null, heliShadowDone = false;
window.__gfx = { get post() { return post; }, renderer, sun, setQuality, movers: [...Object.values(carI), carLightI, carBeamI, ...Object.values(pplI), blobI], redraw: () => invalidate() };   // handles for the measurements
window.__bench = (n = 300) => new Promise(res => { readState(); bench = { n, dt: [], cpu: [], last: 0, th0: state.th, res }; });
undo.push(() => { for (const k of ['__gfx', '__bench', '__stats', '__dbg']) delete window[k]; });

/* ---------------------------------------------------------------- render loop */
scene.traverse(o => { const m = o.material; if (m && !m.isShaderMaterial && !m.userData.hz) { m.userData.hz = 1; m.onBeforeCompile = sh => { Object.assign(sh.uniforms, HZ); }; } });
function fitShadow() { const d = camera.position.distanceTo(controls.target), half = intro || introStatic ? 250 : clamp(d * 0.62, 50, 272), t = controls.target, el = LDIR.y, ce = Math.sqrt(Math.max(0, 1 - el * el));
  sun.target.position.set(Math.round(t.x / 4) * 4, 0, Math.round(t.z / 4) * 4); sun.position.copy(sun.target.position).addScaledVector(LDIR, 700); sun.target.updateMatrixWorld();
  const c = sun.shadow.camera; c.left = -half; c.right = half; c.top = half * el + 62 * ce + 6; c.bottom = -half * el - 10; c.updateProjectionMatrix(); }
function frame(now) { if (dead) return; requestAnimationFrame(frame);
  let tL = 12, tP = 31, live = false;   // still pictures show the helicopter long since parked
  if (!STATIC && !REDUCED) { const nowP = performance.now(); if (tStart === null && frames > 0) tStart = nowP;   // the clock starts once the first (slow, shader-compiling) frame is on screen
    const el = tStart === null ? 0 : (nowP - tStart) / 1000; tL = 12 + el; tP = el + planeSkip; live = true; if (intro) { if (el >= INTRO_T) endIntro(); else introPose(el); } dirty = true; }
  else if (INTROQ !== null) { tL = 12 + INTROQ; tP = INTROQ; }
  if (bench) { if (bench.last) bench.dt.push(now - bench.last); bench.last = now; tween = null; applyState({ ...state, t: state.t.clone(), th: bench.th0 + bench.dt.length * 0.006 }); dirty = true; }
  if (!intro && !introStatic && !HELIVIEW) { if (stepTween(now)) dirty = true; else if (controls.update()) dirty = true; }
  if (autoQ && !bench) { autoQ.n++; const el = performance.now() - autoQ.t0; if (el >= 3000) { const avg = el / autoQ.n; TM.autoAvg = +avg.toFixed(1); autoQ = null; if (avg > 25) setQuality('low'); } }
  if (screenFades.length) { const nowF = performance.now(); for (let i = screenFades.length - 1; i >= 0; i--) { const f = screenFades[i], k = clamp((nowF - f.t0) / SCREEN_FADE, 0, 1); f.mat.userData.on = k * k * (3 - 2 * k); paintScreen(f.mat); if (k >= 1) screenFades.splice(i, 1); } dirty = true; }
  if (ripT0) { const k = clamp((performance.now() - ripT0) / RIP_FADE, 0, 1); seaMat.uniforms.uRip.value = k * k * (3 - 2 * k); if (k >= 1) ripT0 = 0; dirty = true; }
  if (!dirty) return; dirty = false;
  updateLife(tL, tP);
  if (HELIVIEW) { const p = HST.p, sy = Math.sin(HST.yaw), cy = Math.cos(HST.yaw);   // three-quarter view from ahead on its right, a little above the cabin
    camera.position.set(p.x + sy * 12.5 - cy * 9.5, p.y + 4.3, p.z + cy * 12.5 + sy * 9.5); _it.set(p.x - sy * 0.9, p.y + 0.1, p.z - cy * 0.9); controls.target.copy(_it); camera.up.set(0, 1, 0); camera.lookAt(_it); }
  const d = camera.position.distanceTo(controls.target), cosP = clamp((camera.position.y - controls.target.y) / d, 0, 1);
  if (intro || introStatic) { scene.fog.near = 60; scene.fog.far = lerp(900, 2600, cosP * cosP); } else { scene.fog.near = d * lerp(0.42, 0.8, cosP); scene.fog.far = lerp(620, 2600, cosP * cosP); }
  sky.position.copy(camera.position);
  const key = `${camera.position.x.toFixed(1)},${camera.position.y.toFixed(1)},${camera.position.z.toFixed(1)},${controls.target.x.toFixed(1)},${controls.target.z.toFixed(1)}`;
  if (key !== lastKey) { lastKey = key; fitShadow(); renderer.shadowMap.needsUpdate = true; }
  // its shadow follows it in over the land and down, and the blades round until they stop. Out at sea nothing takes the shadow, and from far off the blades' shadow is too small to see: one last update once they have stopped is enough
  if (live && !heliShadowDone) { const near = tP < FLIGHT.TTD + 0.3 || camera.position.distanceTo(heli.position) < 140; if (tP >= FLIGHT.TSTOP + 0.3) { heliShadowDone = true; renderer.shadowMap.needsUpdate = true; } else if (tP > 2.6 && near) renderer.shadowMap.needsUpdate = true; }
  seaMat.uniforms.time.value = tL; skyMat.uniforms.uTime.value = tL;
  if (envDirty && now - envStamp > 120) { skyCap(); envDirty = false; envStamp = now; }
  renderer.info.reset(); const r0 = bench ? performance.now() : 0;
  if (post) post.composer.render(); else renderer.render(scene, camera);
  if (bench) { renderer.getContext().finish(); bench.cpu.push(performance.now() - r0); if (bench.dt.length >= bench.n) { const md = a => { const q = a.slice().sort((x, y) => x - y); return +q[q.length >> 1].toFixed(2); }, q90 = a => { const q = a.slice().sort((x, y) => x - y); return +q[Math.floor(q.length * 0.9)].toFixed(2); };
      const r = renderer.info.render, out = { frames: bench.dt.length, median: md(bench.dt), p90: q90(bench.dt), mean: +(bench.dt.reduce((a, b) => a + b, 0) / bench.dt.length).toFixed(2), renderMedian: md(bench.cpu), renderP90: q90(bench.cpu), calls: r.calls, tris: r.triangles, quality, dpr: renderer.getPixelRatio(), size: [innerWidth, innerHeight] }; const done = bench.res; bench = null; done(out); } }
  updateLabels(); frames++;
  if (ASSET.done && !TM.assets && !screenFades.length && !ripT0) { TM.assets = performance.now(); root.dataset.assets = 'done'; }   // every file is in the picture that was just drawn
  if (!ready) { ready = true; TM.ready = performance.now(); const i = renderer.info.render, cg = SITES.coffeeting, ma = SITES['matching-admin'], labA = Math.max(...ORDER.filter(k => SITES[k].lab).map(k => SITES[k].w * SITES[k].d)), carA = Math.min(...ORDER.filter(k => !SITES[k].lab && !SITES[k].small).map(k => SITES[k].w * SITES[k].d));
    window.__stats = { calls: i.calls, tris: i.triangles, trees: TREES, bushes: veg.bu.length, seg: SEG, elements: ELEMENTS, textures: renderer.info.memory.textures, hour: hourNow,
      order: ORDER.map(k => [k, +SITES[k].x.toFixed(1)]), campusGap: +(Math.hypot(ma.x - cg.x, ma.z - cg.z) - (cg.w + ma.w) / 2).toFixed(2), moumGap: +(Math.hypot(cg.x - SITES.moum.x, cg.z - SITES.moum.z) - (cg.w + SITES.moum.w) / 2).toFixed(2), labAreaRatio: +(labA / carA).toFixed(3), boats: BOATS.length, pods: PODS.length, dolphins: DOLS.length, schools: SCHOOLS.length, fish: SCHOOLS.length * FISH_N, gulls: GULLS.length, lamps: POOLS.length / 3, screens: screenMats.length, get screensWithImage() { return screenMats.filter(m => m.userData.img).length; }, roads: roads.length, spineFromTo: [spine.s[0], spine.s[spine.s.length - 1]].map(p => [+p.x.toFixed(1), +p.z.toFixed(1)]), spineMonotonicX: spine.s.every((p, i) => !i || p.x > spine.s[i - 1].x), gateToRoad: ORDER.map(k => { const st = SITES[k], g = siteWorld(st, st.gate[0], st.gate[1]); let d = 1e9; for (const r of roads) for (const p of r.s) d = Math.min(d, Math.hypot(p.x - g[0], p.z - g[1])); return +d.toFixed(1); }), cars: NCAR, carKinds: TRAFFIC.cnt, walkers: NWALK, standing: STAND.length, people: NPEOPLE, palms: veg.pm.length, tufts: veg.tf.length, billboard: { w: BILL.w, h: BILL.h, x: BILL.x, z: BILL.z }, introT: INTRO_T, touchdown: FLIGHT.TTD, rotorStop: FLIGHT.TSTOP, pad: { x: HPAD.x, y: PADY, z: HPAD.z, r: HPAD.r }, quality };
    window.__dbg = () => { const r = renderer.info.render; return { quality, post: !!post, intro: !!intro, flying: !!tween, current, mode, hour: hourNow, live: liveClock, night: +ENV.night.toFixed(2), sunI: +sun.intensity.toFixed(2), beam: beam.visible, pools: poolMesh.visible, signGlow: +signMat.emissiveIntensity.toFixed(2), calls: r.calls, tris: r.triangles, frames, tm: { ...TM, start: tStart, now: performance.now() },
      plane: heli.position.toArray().map(v => +v.toFixed(1)), heli: { t: +HST.t.toFixed(3), pos: heli.position.toArray().map(v => +v.toFixed(3)), pitch: +(HST.pitch * 180 / Math.PI).toFixed(2), bank: +(HST.bank * 180 / Math.PI).toFixed(2), yaw: +(HST.yaw * 180 / Math.PI).toFixed(1), speed: +HST.speed.toFixed(2), rotor: +(HST.spin * FLIGHT.OMEGA).toFixed(2), skidGap: +(heli.position.y - H_SKID * HS - PADY).toFixed(3), padDist: +Math.hypot(heli.position.x - HPAD.x, heli.position.z - HPAD.z).toFixed(3), blades: heliBlades.visible, disc: heliDisc.visible }, win: +WIN.value.x.toFixed(2), billGlow: +billMat.emissiveIntensity.toFixed(2), carLights: +carLightMat.color.r.toFixed(2),
      cars: TRAFFIC.cars.map(c => [+c.p.x.toFixed(2), +c.p.z.toFixed(2), c.p.lane, +c.p.d.toFixed(2), c.len, c.k]), carLoop: +TRAFFIC.P.toFixed(1),
      walkers: WALK.list.map(w => [+w.x.toFixed(2), +w.z.toFixed(2), +w.sw.toFixed(2)]),
      bill: (() => { const hw = (BILL.w - 0.5) / 2, hh = (BILL.h - 0.3) / 2, P = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => { const v = new THREE.Vector3(x, y, 0).applyMatrix4(BILLM).project(camera); return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight, v.z]; });
        const xs = P.map(q => q[0]), ys = P.map(q => q[1]), hL = Math.abs(P[3][1] - P[0][1]), hR = Math.abs(P[2][1] - P[1][1]);
        return { x0: +Math.min(...xs).toFixed(1), x1: +Math.max(...xs).toFixed(1), y0: +Math.min(...ys).toFixed(1), y1: +Math.max(...ys).toFixed(1), widthPx: +(Math.max(...xs) - Math.min(...xs)).toFixed(1), widthPct: +((Math.max(...xs) - Math.min(...xs)) / innerWidth * 100).toFixed(2), glyphPx: +(BILLTXT.glyph * Math.min(hL, hR)).toFixed(1), glyphCanvasPx: Math.round(BILLTXT.glyph * 640), fontPx: Math.round(BILLTXT.px), squeeze: +BILLTXT.sx.toFixed(3), front: P.every(q => q[2] < 1 && q[2] > -1) }; })(), cam: camera.position.toArray().map(v => +v.toFixed(1)), target: controls.target.toArray().map(v => +v.toFixed(1)), boat0: (() => { const m = new THREE.Matrix4(); sailI.getMatrixAt(0, m); return [+m.elements[12].toFixed(1), +m.elements[14].toFixed(1)]; })(),
      life: (() => { const m = new THREE.Matrix4(), at = (I, i) => { I.getMatrixAt(i, m); return [+m.elements[12].toFixed(1), +m.elements[13].toFixed(2), +m.elements[14].toFixed(1)]; }; return { boats: BOATS.map(b => at(b.k === 'sail' ? sailI : motorI, b.i)), dolphinY: DOLS.map((d, i) => at(dolI, i)[1]), splashes: DOLS.reduce((n, d, i) => n + (at(splashI, i * 2)[1] > -1 ? 1 : 0) + (at(splashI, i * 2 + 1)[1] > -1 ? 1 : 0), 0), fish: SCHOOLS.map((sc, i) => at(fishI, i * FISH_N)), gull0: at(gullI, 0), beamRot: +beam.rotation.y.toFixed(2) }; })() }; };
    Object.defineProperty(window.__dbg, 'quality', { get: () => quality });
    if (!STATIC && !REDUCED && !QFORCED && quality === 'high') autoQ = { t0: performance.now(), n: 0 };
    Object.assign(root.dataset, { ready: '1', firstFrameMs: String(Math.round(TM.ready)), calls: String(i.calls), tris: String(i.triangles), quality });
    fileGate = 3; pumpFiles(); } }   // the page title stays the site's; checks read these
const onResize = () => { renderer.setSize(innerWidth, innerHeight, false); if (post) post.size(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (current) fitPanel(); if (tween || intro || HELIVIEW) return;
  if (introStatic) { introPose(INTROQ); invalidate(); return; }
  const home = homeState();
  if (userMoved) { readState(); applyState({ ...state, t: state.t.clone(), ox: home.ox, oy: home.oy }); } else applyState(home); controls.update(); invalidate(); };
addEventListener('resize', onResize);
controls.addEventListener('change', invalidate);
if (document.fonts && document.fonts.ready) void document.fonts.ready.then(() => { if (current) fitPanel(); });

// initial view
if (quality === 'high') post = makePost();
setHour(HOURQ !== null ? HOURQ : nowHour(), HOURQ === null);
if (VIEW === 'horizon') { select(null, true); mode = 'horizon'; applyState(horizonState()); }
else if (VIEW === 'harbor') { select(null, true); mode = 'harbor'; applyState(harbourState()); }
else if (HELIVIEW) { select(null, true); root.classList.add('intro'); controls.enabled = false; }
else if (VIEW === 'lab') select('lab', true);
else if (VIEW && SITES[VIEW]) select(VIEW, true);
else select(null, true);
controls.update();
if (INTROQ !== null && !VIEW && INTROQ < INTRO_T) { introStatic = true; root.classList.add('intro'); introPose(INTROQ); }
else if (!STATIC && !REDUCED) { intro = { on: true }; root.classList.add('intro'); controls.enabled = false; introPose(0); }
/* ---------------------------------------------------------------- R4 story sheet: 더보기 -> slide deck + story */
// `var`, not `const`: renderPanel reads STORY during the initial select() above, before this line runs. A const would still be in its temporal dead zone there and throw.
var STORY = { butlerlee: {}, moum: {}, coffeeting: {}, 'matching-admin': {}, snode: {}, touchpoint: {} };   // slug -> data.story entry (filled just below)
var storyUI = null;
function openStory(key, opener) { if (storyUI) storyUI.open(key, opener); }
storyUI = (() => {
  const byId = id => root.querySelector('#' + id), dlg = byId('story');
  if (!dlg || !dlg.showModal) { for (const k in STORY) delete STORY[k]; return null; }
  const scroller = byId('stScroll'), xBtn = byId('stClose'), lb = byId('stLb'), lbX = byId('stLbClose'), lbImg = byId('stLbImg'), lbCap = byId('stLbCap');
  const SITE = '/work/';
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches, narrow = () => innerWidth <= 700;
  const n2 = i => String(i + 1).padStart(2, '0');
  const ARROW = d => `<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  let openKey = null, opener = null, lbFrom = null, deck = null, io = null, ro = null, closeT = 0, fid = 0;

  const loaded = Promise.resolve(data.story)
    .then(d => { for (const k in STORY) { if (d[k]) STORY[k] = d[k]; else delete STORY[k]; } return true; })
    .catch(() => { for (const k in STORY) delete STORY[k]; if (dlg.open) dlg.close(); if (current) renderPanel(current); return false; });

  /* ---- markup ---- */
  // the picture's description is the button's name, kept as text so the image keeps its alt and a screen reader reads it once
  const zoom = m => { const id = 'stf' + (++fid);
    return `<button class="st-zoom" type="button" aria-labelledby="${id}" data-src="${esc(m.src)}" data-cap="${esc(m.caption || '')}" style="--ar:${(m.width / m.height).toFixed(4)}"><img src="${esc(m.src)}" alt="${esc(m.alt)}" width="${m.width}" height="${m.height}" loading="lazy" decoding="async"><span class="sr" id="${id}">${esc(m.alt)} 크게 보기</span></button>`; };
  const mediaGrid = list => !list || !list.length ? '' : `<div class="st-media">${list.map(m => `<figure class="st-rv" style="--span:${m.span || (list.length === 1 ? 12 : list.length === 3 ? 4 : 6)}">${zoom(m)}${m.caption ? `<figcaption>${esc(m.caption)}</figcaption>` : ''}</figure>`).join('')}</div>`;
  const paras = list => (list || []).map(t => `<p class="st-p">${esc(t)}</p>`).join('');
  const shift = (sh, cls) => !sh ? '' : `<div class="${cls}"><dl><dt>${esc(sh.from.label)}</dt><dd>${esc(sh.from.value)}</dd></dl><i aria-hidden="true"></i><dl class="st-to"><dt>${esc(sh.to.label)}</dt><dd>${esc(sh.to.value)}</dd></dl></div>`;
  const chapter = (key, s, c, i, id) => `<section class="st-ch" id="${id}">
    <div class="st-rv"><p class="st-lab">${i === null ? '' : `<span>${n2(i)}</span>`}${esc(c.label)}</p><h3>${esc(c.title)}</h3>${c.lead ? `<p class="st-lead">${esc(c.lead)}</p>` : ''}${paras(c.body)}</div>
    ${c.quotes && c.quotes.length ? `<ul class="st-quotes">${c.quotes.map(q => `<li class="st-rv">${esc(q)}</li>`).join('')}</ul>` : ''}
    ${c.groups && c.groups.length ? `<div class="st-groups">${c.groups.map(g => `<section class="st-group st-rv"><h4>${esc(g.title)}</h4><ul>${g.items.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>`).join('')}</div>` : ''}
    ${mediaGrid(c.media)}
    ${s.hasDiagram && c.id ? `<a class="st-link st-rv" href="${SITE}${encodeURIComponent(key)}#${encodeURIComponent(c.id)}" target="_blank" rel="noopener">하네스 구조도는 사이트에서 보기${EXT_ICON}</a>` : ''}
  </section>`;
  const chSlide = (c, i) => { const m = c.media && c.media[0], kind = !m ? 'st-plain' : m.width / m.height < 1.9 ? 'st-side' : 'st-stack';
    return `<div class="st-sl st-cs ${kind}${!m && !c.lead && !(c.groups && c.groups.length) ? ' st-solo' : ''}"><div class="st-tx"><p class="st-ey">${i === null ? '' : `<span>${n2(i)}</span>`}${esc(c.label)}</p><p class="st-t">${esc(c.title)}</p>${c.lead ? `<p class="st-ld">${esc(c.lead)}</p>` : ''}</div>${
      m ? `<div class="st-fig">${zoom(m)}</div>` : c.groups && c.groups.length ? `<ul class="st-gs">${c.groups.map((g, j) => `<li><span>${j + 1}</span>${esc(g.title)}</li>`).join('')}</ul>` : ''}</div>`; };

  function render(key, startSlide) { const s = STORY[key], acc = SITES[key] && SITES[key].p && SITES[key].p.accent, o = s.outcome, tk = s.takeaways || [], ex = s.expansion;
    dlg.style.setProperty('--ac', acc || '#1b1c20'); fid = 0;
    const slides = [
      `<div class="st-sl st-cover"><div class="st-tx"><p class="st-nm">${esc(s.name)}</p><p class="st-hl">${esc(s.headline)}</p></div><div class="st-fig">${zoom(s.hero)}</div></div>`,
      `<div class="st-sl st-fs"><p class="st-ey">핵심 사실</p><dl class="st-fgrid">${s.facts.map(f => `<div class="st-fc${f.label === '성과' ? ' st-key' : ''}${f.value.length > (f.label === '성과' ? 36 : 70) ? ' st-long' : ''}"><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}</dl></div>`,
      ...s.chapters.map(chSlide),
      `<div class="st-sl st-os${!o.shift && !(o.media && o.media[0]) ? ' st-solo' : ''}"><p class="st-ey">성과</p><p class="st-t">${esc(o.title)}</p>${shift(o.shift, 'st-sh')}${o.media && o.media[0] ? `<div class="st-fig" style="--ar:${(o.media[0].width / o.media[0].height).toFixed(4)}">${zoom(o.media[0])}</div>` : ''}</div>`,
      ...(tk.length ? [`<div class="st-sl st-ts"><p class="st-ey">배운 점</p><ol class="st-tl">${tk.map((t, j) => `<li><span>${n2(j)}</span>${esc(t.title)}</li>`).join('')}</ol></div>`] : []),
      ...(ex ? [chSlide(ex, null)] : [])];
    const toc = [...s.chapters.map((c, i) => ['st-c' + i, n2(i), c.label]), ['st-out', '', '성과'], ...(tk.length ? [['st-take', '', '배운 점']] : []), ...(ex ? [['st-exp', '', ex.label]] : [])];
    scroller.innerHTML = `<div class="st-wrap">
  <header class="st-head">
    <div><p class="st-meta"><b></b><span>${esc(s.period)}</span><i></i><span>${esc(s.role)}</span></p><h2 id="stTitle">${esc(s.name)}</h2><a class="st-full" href="${SITE}${encodeURIComponent(key)}">전체 페이지로 보기</a></div>
    <div><p class="st-headline">${esc(s.headline)}</p><p class="st-tagline">${esc(s.tagline)}</p></div>
  </header>
  <section class="st-deck" aria-roledescription="carousel" aria-labelledby="stDeckLab">
    <h3 class="st-dl" id="stDeckLab">장표</h3>
    <p class="st-count" aria-hidden="true"><b>1</b> / ${slides.length}</p>
    <button class="st-arrow st-prev" type="button" aria-label="이전 장">${ARROW('M12.5 4.5 7 10l5.5 5.5')}</button>
    <button class="st-arrow st-next" type="button" aria-label="다음 장">${ARROW('M7.5 4.5 13 10l-5.5 5.5')}</button>
    <div class="st-track" tabindex="0" role="group" aria-label="장표">${slides.map((h, i) => `<div class="st-slide" role="group" aria-roledescription="slide" aria-label="${i + 1} / ${slides.length}">${h}</div>`).join('')}</div>
    <p class="sr" role="status" aria-live="polite"></p>
    <nav class="st-dots" aria-label="장 고르기">${slides.map((_, i) => `<button type="button" aria-label="${i + 1} / ${slides.length}"></button>`).join('')}</nav>
  </section>
  <div class="st-body">
    <nav class="st-toc" aria-label="목차"><p>스토리</p><ol>${toc.map(t => `<li><button type="button" data-to="${t[0]}">${t[1] ? `<span>${t[1]}</span>` : ''}${esc(t[2])}</button></li>`).join('')}</ol></nav>
    <article class="st-story">
      ${s.chapters.map((c, i) => chapter(key, s, c, i, 'st-c' + i)).join('')}
      <section class="st-ch" id="st-out"><div class="st-rv"><p class="st-lab">성과</p><h3>${esc(o.title)}</h3>${paras(o.detail)}</div>${shift(o.shift, 'st-shift st-rv')}${o.note ? `<p class="st-note st-rv">${esc(o.note)}</p>` : ''}${mediaGrid(o.media)}</section>
      ${tk.length ? `<section class="st-ch" id="st-take"><h3 class="st-lab">배운 점</h3><ol class="st-takes">${tk.map(t => `<li class="st-rv"><h4>${esc(t.title)}</h4>${paras(t.body)}</li>`).join('')}</ol></section>` : ''}
      ${ex ? chapter(key, s, ex, null, 'st-exp') : ''}
    </article>
  </div>
</div>`;
    scroller.scrollTop = 0; wireDeck(startSlide); wireStory(); }

  /* ---- deck: native scroll-snap track, buttons and dots only start a scroll ---- */
  function wireDeck(startSlide) { const q = s => scroller.querySelector(s), track = q('.st-track'), sl = [...track.children], n = sl.length, prev = q('.st-prev'), next = q('.st-next'),
      dots = [...q('.st-dots').children], count = q('.st-count b'), status = q('.st-deck [role=status]');
    let cur = -1, target = null, settled = -1, raf = 0, idle = 0;
    const leftOf = i => sl[i].offsetLeft - (track.clientWidth - sl[i].offsetWidth) / 2;
    const nearest = () => { const c = track.scrollLeft + track.clientWidth / 2; let b = 0, bd = Infinity; sl.forEach((e, i) => { const d = Math.abs(e.offsetLeft + e.offsetWidth / 2 - c); if (d < bd) { bd = d; b = i; } }); return b; };
    const fitH = () => { if (cur >= 0) track.style.height = sl[cur].offsetHeight + 'px'; };   // a slide whose text does not fit 16:9 grows; the track follows the slide in view
    const paint = i => { if (i === cur) return; cur = i; sl.forEach((e, j) => e.classList.toggle('st-on', j === i)); dots.forEach((d, j) => { if (j === i) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current'); });
      count.textContent = i + 1; const a = document.activeElement; prev.disabled = i === 0; next.disabled = i === n - 1; if (a === prev && prev.disabled) next.focus(); else if (a === next && next.disabled) prev.focus(); fitH(); };
    const settle = () => { target = null; paint(nearest()); if (settled !== cur) { if (settled >= 0) status.textContent = `${cur + 1} / ${n}`; settled = cur; } };
    const go = (i, instant) => { i = Math.max(0, Math.min(n - 1, i)); const left = leftOf(i); paint(i); clearTimeout(idle);
      if (Math.abs(left - track.scrollLeft) < 1) { settle(); return; } target = i; track.scrollTo({ left, behavior: instant || reduced() ? 'auto' : 'smooth' }); idle = setTimeout(settle, 2500); };   // the timer only covers a scroll that never reports its end
    track.addEventListener('scroll', () => { if (target === null && !raf) raf = requestAnimationFrame(() => { raf = 0; if (target === null) paint(nearest()); });
      if (!('onscrollend' in window)) { clearTimeout(idle); idle = setTimeout(settle, 140); } else if (target !== null) { clearTimeout(idle); idle = setTimeout(settle, 1500); } }, { passive: true });
    track.addEventListener('scrollend', () => { clearTimeout(idle); settle(); });
    prev.addEventListener('click', () => go((target === null ? cur : target) - 1)); next.addEventListener('click', () => go((target === null ? cur : target) + 1));
    dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
    ro = new ResizeObserver(() => { fitH(); if (target === null && cur >= 0) track.scrollLeft = leftOf(cur); }); sl.forEach(e => ro.observe(e));
    paint(0); settled = 0; if (startSlide > 1) { go(startSlide - 1, true); settled = cur; }
    // slides off to the side are outside the lazy-loading range until they scroll in; fetch them once the sheet has settled so a swipe never lands on an empty frame
    setTimeout(() => { if (track.isConnected) track.querySelectorAll('img[loading=lazy]').forEach(im => { if (im.complete && im.naturalWidth) return; im.addEventListener('load', () => { im.loading = 'lazy'; }, { once: true }); im.loading = 'eager'; }); }, 1200);
    deck = { step: d => go((target === null ? cur : target) + d), index: () => cur, count: n }; }

  /* ---- story: reveal on scroll, table of contents ---- */
  function wireStory() { const secs = [...scroller.querySelectorAll('.st-ch')], tocEl = scroller.querySelector('.st-toc'), list = tocEl.querySelector('ol'), btns = [...list.querySelectorAll('button')];
    let act = -1, raf = 0;
    const lead = () => narrow() ? tocEl.offsetHeight + 16 : 28;
    const topOf = e => e.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    const mark = () => { raf = 0; let a = 0; secs.forEach((e, i) => { if (topOf(e) <= lead() + 60) a = i; }); if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) a = secs.length - 1; if (a === act) return; act = a;
      btns.forEach((b, i) => { if (i === a) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      if (narrow()) list.scrollTo({ left: btns[a].offsetLeft - list.offsetLeft - 16, behavior: reduced() ? 'auto' : 'smooth' }); };
    scroller.onscroll = () => { if (!raf) raf = requestAnimationFrame(mark); };
    btns.forEach((b, i) => b.addEventListener('click', () => scroller.scrollTo({ top: scroller.scrollTop + topOf(secs[i]) - lead(), behavior: reduced() ? 'auto' : 'smooth' })));
    mark();
    scroller.classList.remove('st-anim');
    if ('IntersectionObserver' in window && !reduced()) { scroller.classList.add('st-anim');
      io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('st-seen'); io.unobserve(e.target); } }, { root: scroller, rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
      scroller.querySelectorAll('.st-rv').forEach(e => io.observe(e)); } }

  /* ---- lightbox, inside the sheet ---- */
  function openLb(btn) { const im = btn.querySelector('img'); lbFrom = btn; lbImg.src = btn.dataset.src; lbImg.alt = im.alt; lbImg.style.setProperty('--ar', btn.style.getPropertyValue('--ar'));
    lbCap.textContent = btn.dataset.cap; lbCap.hidden = !btn.dataset.cap; lb.hidden = false; xBtn.inert = scroller.inert = true; lbX.focus(); }
  function closeLb() { if (lb.hidden) return; lb.hidden = true; xBtn.inert = scroller.inert = false; lbImg.removeAttribute('src'); const b = lbFrom; lbFrom = null; if (b && b.isConnected) b.focus({ preventScroll: true }); }
  dlg.addEventListener('click', e => { const z = e.target.closest('.st-zoom'); if (z) { openLb(z); return; }
    if (e.target === lb || e.target.classList.contains('st-lbi')) { closeLb(); return; }
    if (e.target === dlg) { const r = dlg.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) close(); } });   // the backdrop reports the dialog as its target
  lbX.addEventListener('click', closeLb); xBtn.addEventListener('click', () => close());

  /* ---- open / close ---- */
  function open(key, op, startSlide) { if (!STORY[key]) return; clearTimeout(closeT); dlg.classList.remove('closing'); opener = op || null; openKey = key; teardown(); scroller.innerHTML = '';
    if (!dlg.open) dlg.showModal();   // modal: the page behind is inert, focus stays in the sheet
    void loaded.then(ok => { if (ok && openKey === key && dlg.open && STORY[key]) { render(key, startSlide || 1); dlg.dataset.ready = key; } }); }
  function close() { if (!dlg.open || dlg.classList.contains('closing')) return; closeLb(); if (reduced()) { dlg.close(); return; } dlg.classList.add('closing'); closeT = setTimeout(() => dlg.close(), 300); }
  function teardown() { if (io) io.disconnect(); if (ro) ro.disconnect(); io = ro = deck = null; scroller.onscroll = null; delete dlg.dataset.ready; }
  dlg.addEventListener('close', () => { dlg.classList.remove('closing'); teardown(); scroller.innerHTML = ''; openKey = null; const o = opener && opener.isConnected ? opener : panel.querySelector('.more'); opener = null; if (o) o.focus(); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); if (!lb.hidden) closeLb(); else close(); });   // back gesture and other close requests

  /* ---- keys and wheel: while the sheet is open they belong to the sheet, not to the island (capture, so e_ui's listeners never see them) ---- */
  const tabbables = root => [...root.querySelectorAll('a[href],button:not([disabled]),[tabindex="0"]')].filter(e => !e.closest('[inert],[hidden]') && e.getClientRects().length);
  addEventListener('keydown', e => { if (!dlg.open) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!lb.hidden) closeLb(); else close(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.stopPropagation(); if (e.altKey || e.ctrlKey || e.metaKey) return; e.preventDefault(); if (lb.hidden && deck) deck.step(e.key === 'ArrowLeft' ? -1 : 1); }
    else if (e.key === 'Tab') { const f = tabbables(lb.hidden ? dlg : lb), a = document.activeElement; if (!f.length) { e.preventDefault(); return; }
      if (e.shiftKey ? a === f[0] || !dlg.contains(a) : a === f[f.length - 1] || !dlg.contains(a)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } } }, true);
  addEventListener('wheel', e => { if (dlg.open) e.stopPropagation(); }, { capture: true, passive: true });

  undo.push(() => { clearTimeout(closeT); teardown(); if (dlg.open) dlg.close(); dlg.classList.remove('closing'); scroller.innerHTML = ''; });
  return { open, close, loaded, deck: () => deck };
})();
if (storyUI) {
  if (current && STORY[current]) renderPanel(current);   // the first panel was drawn before STORY existed: draw it again so 더보기 is there
  if (QS.get('story') === '1' && VIEW && STORY[VIEW]) storyUI.open(VIEW, panel.querySelector('.more'), Math.max(1, parseInt(QS.get('slide'), 10) || 1));   // checks: ?view=<slug>&story=1[&slide=n]
}
await stage('view');
/* ---------------------------------------------------------------- first frame */
// What used to make the first frame one long task is done here in separate ones: the sky capture, the large texture uploads,
// then every program compiled and linked in the background where the driver allows it.
skyMat.uniforms.uTime.value = 12 + (INTROQ || 0); skyCap(); envDirty = false; envStamp = performance.now();
await pause();
for (const t of [groundTex, detailTex, splatTex, hTex, leafMat.map, signTex, billTex]) renderer.initTexture(t);
await pause();
{ renderer.setRenderTarget(post ? post.scenePass.rt : null); const mats = [...renderer.compile(scene, camera)]; renderer.setRenderTarget(null);
  if (renderer.extensions.has('KHR_parallel_shader_compile')) for (const until = performance.now() + 4000; performance.now() < until && mats.some(m => !renderer.properties.get(m).currentProgram.isReady());) { await new Promise(r => window.setTimeout(r, 16)); if (dead) throw STOP; } }   // at most 4 s; the frame below links whatever is left
await stage('shaders');
{ const sz = renderer.getSize(new THREE.Vector2()); if (sz.x !== innerWidth || sz.y !== innerHeight) onResize(); }   // the window changed size while the world was being built
lastKey = ''; invalidate(); frame(performance.now());

  };
  // `done` resolves when the first frame is drawn or the island was disposed before that; it rejects when the world cannot be built (no WebGL2 context, a shader patch that missed)
  const done = build().catch(err => { if (err === STOP) return; teardown(); fail(err && err.message || err); throw err; });
  return { dispose: teardown, done };
}
