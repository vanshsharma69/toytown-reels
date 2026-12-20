// Toy Town kit: own characters, houses and street props, all plain three.js (no downloaded models).
import * as THREE from 'three';
import {BRAND} from './config';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Look = 'plastic' | 'vinyl' | 'clay';
export type V3 = [number, number, number];
let LOOK: Look = 'plastic';
const mats = new Map<string, THREE.Material>();
const geos = new Map<string, THREE.BufferGeometry>();
export const setLook = (l: Look) => { LOOK = l; };

export const tex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};
// deterministic random: every render worker must build the same town
let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const reseed = (s: number) => { seed = s; };

let clayBump: THREE.Texture | null = null;
const bump = () => {
  if (clayBump) return clayBump;
  clayBump = tex(256, 256, (g) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const v = (100 + rnd() * 60) | 0;
      g.fillStyle = `rgba(${v},${v},${v},.25)`;
      g.beginPath(); g.ellipse(rnd() * 256, rnd() * 256, 4 + rnd() * 16, 2 + rnd() * 6, rnd() * 3, 0, 7); g.fill();
    }
  }, [1, 1]);
  clayBump.colorSpace = THREE.NoColorSpace;
  return clayBump;
};
export const mat = (color: string, o: {rough?: number; metal?: number; glow?: number; alpha?: number; coat?: number} = {}) => {
  const k = LOOK + color + JSON.stringify(o);
  const hit = mats.get(k);
  if (hit) return hit as THREE.MeshPhysicalMaterial;
  const base = LOOK === 'plastic' ? {roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.35}
    : LOOK === 'vinyl' ? {roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3} : {roughness: 0.92, clearcoat: 0};
  const m = new THREE.MeshPhysicalMaterial({color, ...base});
  if (o.rough !== undefined) m.roughness = o.rough;
  if (o.metal !== undefined) m.metalness = o.metal;
  if (o.coat !== undefined) m.clearcoat = o.coat;
  if (o.glow) { m.emissive = new THREE.Color(color); m.emissiveIntensity = o.glow; }
  if (o.alpha !== undefined) { m.transparent = true; m.opacity = o.alpha; }
  if (LOOK === 'clay' && !o.glow) { m.bumpMap = bump(); m.bumpScale = 0.6; }
  mats.set(k, m);
  return m;
};
const geo = <T extends THREE.BufferGeometry>(k: string, f: () => T) => {
  let g = geos.get(k);
  if (!g) { g = f(); geos.set(k, g); }
  return g as T;
};
type M = string | THREE.Material;
const mk = (g: THREE.BufferGeometry, m: M) => {
  const x = new THREE.Mesh(g, typeof m === 'string' ? mat(m) : m);
  x.castShadow = x.receiveShadow = true;
  return x;
};
export const box = (w: number, h: number, d: number, m: M, r = 0.04) => {
  const q = Math.min(r * (LOOK === 'clay' ? 1.8 : 1), w / 2.02, h / 2.02, d / 2.02);
  return mk(geo(`b${w},${h},${d},${q}`, () => new RoundedBoxGeometry(w, h, d, q <= 0.035 ? 1 : q < 0.1 ? 2 : 4, q)), m);
};
export const cyl = (r1: number, r2: number, h: number, m: M, n = 28) => mk(geo(`c${r1},${r2},${h},${n}`, () => new THREE.CylinderGeometry(r1, r2, h, n)), m);
export const sph = (r: number, m: M, sx = 1, sy = 1, sz = 1) => {
  const x = mk(geo(`s${r}`, () => (r < 0.16 ? new THREE.SphereGeometry(r, 18, 12) : new THREE.SphereGeometry(r, 32, 22))), m);
  x.scale.set(sx, sy, sz);
  return x;
};
export const cap = (r: number, l: number, m: M) => mk(geo(`p${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 8, 20)), m);
export const tor = (r: number, t: number, m: M, arc = Math.PI * 2) => mk(geo(`t${r},${t},${arc}`, () => new THREE.TorusGeometry(r, t, 12, 40, arc)), m);
export const lathe = (pts: [number, number][], m: M, n = 36) => { // list the points bottom to top; a list that starts at the top is turned round
  const q = pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts;
  return mk(new THREE.LatheGeometry(q.map((p) => new THREE.Vector2(...p)), n), m);
};
export const tube = (pts: V3[], r: number, m: M) => mk(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 40, r, 8), m);
export const extrude = (pts: [number, number][], depth: number, m: M, bevel = 0.04, smooth = false) => {
  const s = new THREE.Shape();
  if (smooth) { s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map((p) => new THREE.Vector2(...p))); }
  else pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p)));
  const g = new THREE.ExtrudeGeometry(s, {depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 24});
  g.translate(0, 0, -depth / 2);
  return mk(g, m);
};
export const at = <T extends THREE.Object3D>(p: THREE.Object3D, o: T, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz); p.add(o);
  return o;
};
export const G = () => new THREE.Group();
const PI = Math.PI;

// ---------------------------------------------------------------- signs
export const sign = (w: number, h: number, text: string, bg: string, fg: string, o: {sub?: string; border?: string; size?: number; glow?: boolean} = {}) => {
  const g = G();
  const W = Math.round(w * 420), H = Math.round(h * 420);
  const t = tex(W, H, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    if (o.border) { c.strokeStyle = o.border; c.lineWidth = H * 0.05; c.strokeRect(H * 0.07, H * 0.07, W - H * 0.14, H - H * 0.14); }
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
    const fit = (s0: number, tx: string, y: number) => {
      let s = s0;
      const f = () => { c.font = `800 ${s}px PoppinsXB, "Nirmala UI", sans-serif`; };
      f();
      while (c.measureText(tx).width > W * 0.85 && s > 8) { s *= 0.95; f(); }
      c.fillText(tx, W / 2, y);
    };
    fit(H * (o.size ?? (o.sub ? 0.46 : 0.6)), text, o.sub ? H * 0.4 : H * 0.54);
    if (o.sub) fit(H * 0.2, o.sub, H * 0.77);
  });
  at(g, box(w + 0.08, h + 0.08, 0.08, '#3b2a22', 0.03));
  const m = new THREE.MeshStandardMaterial({map: t, roughness: 0.6, ...(o.glow ? {emissive: new THREE.Color('#fff'), emissiveMap: t, emissiveIntensity: 0.12} : {})});
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  p.receiveShadow = true;
  at(g, p, 0, 0, 0.046);
  return g;
};
export const imgBoard = (w: number, h: number, t: THREE.Texture, pad = 0.12) => {
  const g = G();
  const white = new THREE.MeshBasicMaterial({color: '#f1f1ee', fog: false}); // unlit: a sunlit white board blooms and washes out the logo
  at(g, box(w + 0.16, h + 0.16, 0.08, BRAND.primary, 0.05), 0, 0, -0.03); at(g, box(w, h, 0.1, white, 0.05));
  const im = t.image as HTMLImageElement, a = im.width / im.height;
  let iw = w - pad * 2, ih = iw / a;
  if (ih > h - pad * 2) { ih = h - pad * 2; iw = ih * a; }
  at(g, new THREE.Mesh(new THREE.PlaneGeometry(iw, ih), new THREE.MeshBasicMaterial({map: t, transparent: true, fog: false})), 0, 0, 0.056);
  return g;
};

// ---------------------------------------------------------------- characters
export type Pose = {la?: V3; ra?: V3; ll?: number; rl?: number; kl?: number; kr?: number; head?: V3; lean?: number};
export type Person = {
  skin: string; hair: string; hairStyle: 'messy' | 'side' | 'slick' | 'bald' | 'none'; /* none: no hair of its own, for hats and custom hair */ top: string; pants: string; shoe: string; top2?: string; pattern?: 'check' | 'stripe' | 'flower';
  belly?: number; mustache?: string; glasses?: 'clear' | 'dark' | 'onhead'; chain?: boolean; kurta?: boolean; vest?: string; bag?: string; height?: number;
  mood: 'smile' | 'awkward' | 'confident' | 'grin' | 'surprised' | 'kind' | 'annoyed'; look?: [number, number]; pose?: Pose;
};
const pat = (kind: string | undefined, a: string, b: string) => {
  if (!kind) return null;
  const k = 'pat' + LOOK + kind + a + b;
  const hit = mats.get(k);
  if (hit) return hit;
  const t = tex(256, 256, (g) => {
    g.fillStyle = a; g.fillRect(0, 0, 256, 256); g.fillStyle = b;
    if (kind === 'check') { g.globalAlpha = 0.55; for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 26, 256); g.fillRect(0, i * 64, 256, 26); } }
    if (kind === 'stripe') for (let i = 0; i < 4; i++) g.fillRect(0, i * 64, 256, 30);
    if (kind === 'flower') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 64 + (j % 2) * 32 + 16, y = j * 64 + 32;
      g.fillStyle = b;
      for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + Math.cos(q * 1.257) * 10, y + Math.sin(q * 1.257) * 10, 8, 0, 7); g.fill(); }
      g.fillStyle = '#ffd54a'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
    }
  }, [1, 1]);
  const m = new THREE.MeshPhysicalMaterial({map: t, roughness: LOOK === 'clay' ? 0.92 : 0.6});
  mats.set(k, m);
  return m;
};
const FS = 512;
export type Mood = Person['mood'];
/** One face texture per (person, mood, mouth level, blink, gaze): cached, so animation only swaps maps. */
export const faceTex = (p: Person, mood: Mood, talk = 0, blink = false, look: [number, number] = p.look ?? [0, 0], stub = 0) => {
  const k = `${p.skin}${p.hair}${p.glasses}${p.mustache}|${mood}|${talk}|${blink}|${look}|${stub}`;
  const hit = faces.get(k);
  if (hit) return hit;
  const t = tex(FS, FS, (g) => {
    g.scale(FS / 768, FS / 768);
    const L = 235, R = 533, Y = 360;
    const [lx, ly] = look;
    g.lineCap = 'round'; g.lineJoin = 'round';
    const wide = mood === 'surprised' ? 1.18 : mood === 'confident' || mood === 'kind' ? 0.86 : 1;
    const sleepy = mood === 'confident' || mood === 'annoyed';
    for (const x of [L, R]) {
      const s = x === L ? -1 : 1;
      if (p.glasses !== 'dark' && blink) {
        g.strokeStyle = '#3a211a'; g.lineWidth = 18; g.beginPath(); g.moveTo(x - 58, Y + 6); g.quadraticCurveTo(x, Y + 40, x + 58, Y + 6); g.stroke();
      } else if (p.glasses !== 'dark') {
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, Y, 68, 82 * wide, 0, 0, 7); g.fill();
        g.fillStyle = '#2a1a16'; g.beginPath(); g.ellipse(x + lx * 22, Y + ly * 24, 44, 56 * Math.min(1, wide), 0, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x + lx * 22 - 14, Y + ly * 24 - 20, 15, 0, 7); g.fill();
        if (sleepy) {
          g.fillStyle = p.skin; g.fillRect(x - 76, Y - 96, 152, 52);
          g.strokeStyle = '#4a2c20'; g.lineWidth = 12; g.beginPath(); g.moveTo(x - 66, Y - 42); g.lineTo(x + 66, Y - 42); g.stroke();
        }
      }
      g.strokeStyle = p.hairStyle === 'bald' ? '#e4e4de' : p.hair; g.lineWidth = 30; g.beginPath();
      const [a, b] = mood === 'awkward' ? [-4, -44] : mood === 'surprised' ? [-46, -58] : mood === 'annoyed' ? [-40, 2]
        : mood === 'confident' ? (s > 0 ? [-44, -34] : [-14, -6]) : [-24, -22];
      g.moveTo(x + s * 62, Y - 108 + a); g.quadraticCurveTo(x, Y - 132 + (a + b) / 2, x - s * 58, Y - 108 + b); g.stroke();
    }
    const my = p.mustache ? 600 : 560;
    g.strokeStyle = '#5a2320'; g.lineWidth = 20;
    if (talk) {
      const big = talk === 2, hh = big ? 62 : 30, ww = big ? 92 : 62;
      g.fillStyle = '#6b1f24'; g.beginPath(); g.ellipse(390, my + 6, ww, hh, 0, 0, 7); g.fill();
      g.save(); g.beginPath(); g.ellipse(390, my + 6, ww - 6, hh - 5, 0, 0, 7); g.clip(); g.fillStyle = '#fff'; g.fillRect(290, my - 70, 200, big ? 42 : 46); if (big) { g.fillStyle = '#ff7c86'; g.beginPath(); g.ellipse(390, my + 62, 54, 26, 0, 0, 7); g.fill(); } g.restore();
    } else {
    if (mood === 'smile' || mood === 'kind') { g.beginPath(); g.arc(384, my - 62, 88, 0.5, PI - 0.5); g.stroke(); }
    if (mood === 'confident') { g.beginPath(); g.moveTo(300, my); g.quadraticCurveTo(400, my + 50, 474, my - 30); g.stroke(); }
    if (mood === 'awkward') {
      g.fillStyle = '#fff'; g.lineWidth = 14; g.beginPath(); g.roundRect(292, my - 34, 184, 66, 26); g.fill(); g.stroke();
      g.lineWidth = 8; g.beginPath(); g.moveTo(292, my); g.lineTo(476, my);
      for (const x of [338, 384, 430]) { g.moveTo(x, my - 32); g.lineTo(x, my + 30); }
      g.stroke();
      g.fillStyle = '#8fd3ff'; g.beginPath(); g.moveTo(668, 190); g.quadraticCurveTo(706, 270, 668, 280); g.quadraticCurveTo(628, 270, 668, 190); g.fill();
    }
    if (mood === 'surprised') { g.fillStyle = '#6b1f24'; g.beginPath(); g.ellipse(384, my + 10, 46, 62, 0, 0, 7); g.fill(); }
    if (mood === 'annoyed') { g.beginPath(); g.moveTo(310, my + 14); g.quadraticCurveTo(384, my - 26, 458, my + 14); g.stroke(); }
    if (mood === 'grin') {
      g.fillStyle = '#6b1f24'; g.beginPath(); g.moveTo(272, my - 40); g.quadraticCurveTo(384, my - 16, 496, my - 40);
      g.quadraticCurveTo(470, my + 84, 384, my + 84); g.quadraticCurveTo(298, my + 84, 272, my - 40); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(288, my - 32); g.quadraticCurveTo(384, my - 10, 480, my - 32); g.lineTo(470, my + 6); g.quadraticCurveTo(384, my + 24, 298, my + 6); g.fill();
      g.fillStyle = '#ff7c86'; g.beginPath(); g.ellipse(384, my + 66, 44, 18, 0, 0, 7); g.fill();
    }
    }
    if (mood === 'awkward' && talk) { g.fillStyle = '#8fd3ff'; g.beginPath(); g.moveTo(668, 190); g.quadraticCurveTo(706, 270, 668, 280); g.quadraticCurveTo(628, 270, 668, 190); g.fill(); }
    if (stub) { g.fillStyle = `rgba(52,36,30,${0.3 * stub})`; for (let q = 0; q < 420; q++) { const x = 110 + ((q * 137.5) % 548), y = 520 + ((q * 71.3) % 230); if (Math.hypot((x - 384) / 290, (y - 470) / 290) < 1 && !(Math.abs(x - 384) < 110 && Math.abs(y - my) < 46)) { g.beginPath(); g.arc(x, y, 5.5, 0, 7); g.fill(); } } g.fillRect(0, 0, 0, 0); }
    g.fillStyle = 'rgba(255,110,90,.22)';
    for (const x of [150, 618]) { g.beginPath(); g.ellipse(x, 486, 50, 32, 0, 0, 7); g.fill(); }
  });
  faces.set(k, t);
  return t;
};
const faces = new Map<string, THREE.Texture>();
const facePlane = (p: Person, w: number) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshStandardMaterial({map: faceTex(p, p.mood), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2}));
  m.receiveShadow = true; m.renderOrder = 2; m.name = 'face';
  return m;
};

/** Toy person, feet on y=0, facing +z. round = big-headed vinyl/clay body, otherwise a block body. Joints are named so the reel can animate them. */
export const person = (p: Person, round = false) => {
  const root = G(), body = G(), P = p.pose ?? {};
  root.add(body); root.scale.setScalar(p.height ?? 1);
  const top: THREE.Material = pat(p.pattern, p.top, p.top2 ?? '#fff') ?? mat(p.top);
  const skin = mat(p.skin), hair = mat(p.hair, {rough: 0.5}), pants = mat(p.pants), shoe = mat(p.shoe), gold = mat('#f2c14e', {metal: 0.75, rough: 0.25});
  const H = round ? {leg: 0.5, torso: 0.72, hw: 0.64, hh: 0.58, hd: 0.57, aw: 0.13, lw: 0.16, sx: 0.36} : {leg: 0.78, torso: 0.82, hw: 0.84, hh: 0.78, hd: 0.76, aw: 0.3, lw: 0.37, sx: 0.54};
  const belly = p.belly ?? 0;
  const leg = (x: number, rot: number, knee: number, name: string) => {
    const l = G(), k = G(), up = H.leg * 0.5;
    l.name = name; k.name = name + 'K';
    at(body, l, x, H.leg, 0, rot);
    if (round) {
      at(l, cap(H.lw, up * 0.7, pants), 0, -up * 0.5, 0); at(l, k, 0, -up, 0, knee);
      at(k, cap(H.lw * 0.95, up * 0.55, pants), 0, -up * 0.35, 0); at(k, sph(0.2, shoe, 0.95, 0.62, 1.35), 0, -up + 0.11, 0.07);
    } else {
      at(l, box(H.lw, up + 0.06, H.lw + 0.02, pants, 0.06), 0, -up * 0.5, 0); at(l, k, 0, -up, 0, knee);
      at(k, box(H.lw - 0.01, up - 0.06, H.lw, pants, 0.05), 0, -up * 0.42, 0); at(k, box(H.lw + 0.03, 0.18, H.lw + 0.16, shoe, 0.07), 0, -up + 0.09, 0.05);
      at(k, box(H.lw + 0.04, 0.05, H.lw + 0.17, '#f4f1ea', 0.02), 0, -up + 0.025, 0.05);
    }
  };
  const lx0 = H.lw * (round ? 1.02 : 0.54);
  leg(-lx0, P.rl ?? 0, P.kr ?? 0, 'legR'); leg(lx0, P.ll ?? 0, P.kl ?? 0, 'legL');

  const torso = G();
  torso.name = 'torso'; at(body, torso, 0, H.leg, 0, P.lean ?? 0);
  if (round) {
    const b = belly, kd = p.kurta ? -0.3 : -0.06;
    const t = lathe([[0.001, kd], [0.3 + b * 0.4, kd], [0.35 + b * 0.6, kd + 0.05], [0.36 + b, 0.16], [0.33 + b * 0.7, 0.4], [0.25, 0.6], [0.15, 0.7], [0.001, 0.72]], top);
    t.scale.z = 0.86; torso.add(t);
    if (p.vest) {
      const v = lathe([[0.33 + b * 0.4, 0], [0.375 + b * 0.6, 0.03], [0.385 + b, 0.18], [0.35 + b * 0.7, 0.42], [0.27, 0.6], [0.2, 0.655]], p.vest);
      v.scale.z = 0.87; torso.add(v); at(torso, box(0.1, 0.56, 0.06, top, 0.03), 0, 0.3, 0.31 + b * 0.8, -0.12);
    }
    if (p.kurta) for (let i = 0; i < 3; i++) at(torso, sph(0.022, gold), 0, 0.5 - i * 0.1, 0.27 + i * 0.035 + b * 0.5);
  } else {
    at(torso, box(0.84 + belly * 0.5, H.torso, 0.46, top, 0.09), 0, H.torso / 2, 0);
    if (belly) { at(torso, box(0.84 + belly * 0.5, 0.7, 0.5, top, 0.2), 0, H.torso * 0.42, 0.04 + belly * 0.5); at(torso, box(0.87 + belly * 0.5, 0.1, 0.5, mat('#3a2a22'), 0.04), 0, 0.02, 0); }
    if (p.kurta) at(torso, box(0.88, 0.5, 0.5, top, 0.06), 0, -0.12, 0);
    if (p.vest) {
      at(torso, box(0.9, H.torso * 0.92, 0.5, p.vest, 0.08), 0, H.torso * 0.52, 0); at(torso, box(0.26, H.torso * 0.9, 0.52, top, 0.03), 0, H.torso * 0.53, 0.006);
      for (let i = 0; i < 3; i++) at(torso, sph(0.028, gold), 0.2, 0.62 - i * 0.2, 0.26);
    }
    at(torso, box(0.5, 0.12, 0.5, top, 0.05), 0, H.torso - 0.02, 0);
  }
  if (p.chain) for (let i = 0; i < 15; i++) {
    const a = PI * (i / 14), x = Math.cos(a) * (round ? 0.17 : 0.22), y = (round ? 0.6 : 0.8) - Math.sin(a) * (round ? 0.2 : 0.3);
    at(torso, sph(round ? 0.026 : 0.032, gold), x, y, round ? 0.86 * (0.34 - (y - 0.3) * 0.42 + belly * 0.5) : belly ? (y < 0.73 ? 0.26 + belly * 0.5 + 0.045 : 0.25) : 0.24);
  }
  if (p.bag) {
    at(torso, box(round ? 0.46 : 0.62, round ? 0.5 : 0.66, 0.26, p.bag, 0.1), 0, round ? 0.34 : 0.44, -0.36);
    at(torso, box(round ? 0.32 : 0.44, 0.24, 0.1, p.bag, 0.05), 0, round ? 0.24 : 0.3, -0.51);
    for (const x of [-1, 1]) at(torso, box(0.09, round ? 0.5 : 0.72, round ? 0.62 : 0.56, p.bag, 0.04), x * (round ? 0.2 : 0.27), round ? 0.4 : 0.48, -0.02);
  }
  const arm = (sd: number, r: V3 | undefined, name: string) => {
    const [fx, out, el] = r ?? [0, 0.08, -0.12];
    const a = G(), e = G(), hand = G(), fore: M = p.kurta ? top : skin;
    a.name = name; e.name = name + 'E'; hand.name = name + 'H';
    at(torso, a, sd * (H.sx + belly * 0.2), round ? 0.55 : H.torso - 0.1, 0, fx, 0, sd * out);
    if (round) {
      at(a, cap(H.aw, 0.2, top), 0, -0.14, 0); at(a, e, 0, -0.3, 0, el);
      at(e, cap(H.aw * 0.88, 0.16, fore), 0, -0.12, 0); at(e, sph(0.135, skin), 0, -0.28, 0);
    } else {
      at(a, box(H.aw, 0.46, 0.34, top, 0.07), 0, -0.17, 0); at(a, e, 0, -0.38, 0, el);
      at(e, box(H.aw - 0.03, 0.36, 0.3, fore, 0.06), 0, -0.14, 0); at(e, box(H.aw - 0.01, 0.16, 0.32, skin, 0.07), 0, -0.36, 0);
    }
    at(e, hand, 0, round ? -0.32 : -0.4, 0);
  };
  arm(-1, P.ra, 'armR'); arm(1, P.la, 'armL');

  const head = G(), h = G();
  head.name = 'head';
  const [rx, ry, rz] = P.head ?? [0, 0, 0];
  at(torso, head, 0, H.torso + (round ? -0.04 : 0.02), 0, rx, ry, rz);
  const {hw, hh, hd} = H;
  at(head, h, 0, round ? hh : hh / 2 + 0.04, 0);
  if (round) {
    at(h, sph(1, skin, hw, hh, hd));
    const z = (x: number, y: number) => hd * Math.sqrt(Math.max(0, 1 - (x / hw) ** 2 - (y / hh) ** 2));
    const [lx, ly] = p.look ?? [0, 0];
    for (const sd of [-1, 1]) {
      at(h, sph(0.13, skin, 0.55, 1, 0.8), sd * (hw - 0.01), -0.03, 0);
      const ex = sd * 0.225, ey = -0.02;
      if (p.glasses !== 'dark') {
        const eh = p.mood === 'surprised' ? 1.3 : p.mood === 'confident' ? 0.82 : 1.12, e = G();
        at(h, e, ex, ey, z(ex, ey) - 0.018, 0, ex * 1.25);
        at(e, sph(0.095, mat('#231511', {rough: 0.15, coat: 1}), 0.92, eh, 0.42), lx * 0.02, ly * 0.02, 0);
        at(e, sph(0.03, mat('#ffffff', {glow: 0.5})), -0.028 + lx * 0.02, 0.045 * eh, 0.04);
        if (p.mood === 'confident') at(e, sph(0.12, skin, 1, 0.55, 0.5), 0, 0.085, 0);
      }
      const bx = sd * 0.23, by = 0.16 + (p.mood === 'surprised' || p.mood === 'grin' ? 0.05 : 0);
      const tilt = p.mood === 'awkward' ? sd * -0.35 : p.mood === 'confident' ? (sd > 0 ? 0.2 : -0.12) : p.mood === 'annoyed' ? sd * 0.4 : p.mood === 'grin' ? sd * -0.28 : sd * -0.08;
      at(h, cap(0.026, 0.13, p.hairStyle === 'bald' ? '#e8e8e2' : hair), bx, by + (p.mood === 'confident' && sd > 0 ? 0.04 : 0), z(bx, by) + 0.006, 0, bx * 0.9, PI / 2 + tilt);
      at(h, sph(0.09, mat('#ff8a75', {alpha: 0.38}), 1, 0.62, 0.3), sd * 0.37, -0.17, z(0.37, -0.17) - 0.012, 0, sd * 0.75);
    }
    at(h, sph(0.062, skin, 1.05, 0.9, 0.95), 0, -0.1, z(0, -0.1) + 0.015);
    const my = p.mustache ? -0.3 : -0.25, red = mat('#6b1f24', {rough: 0.4});
    if (p.mood === 'surprised') at(h, sph(0.1, red, 0.75, 1, 0.4), 0, my - 0.02, z(0, my) - 0.02, 0.45);
    else if (p.mood === 'grin') {
      const s = new THREE.Shape(); s.absarc(0, 0, 0.165, PI, PI * 2, false); s.lineTo(-0.165, 0);
      const mg = new THREE.ExtrudeGeometry(s, {depth: 0.03, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 3, curveSegments: 24}), m = G();
      at(h, m, 0, my + 0.055, z(0, my) - 0.012, 0.4); at(m, mk(mg, red)); at(m, box(0.29, 0.05, 0.03, '#ffffff', 0.014), 0, -0.024, 0.04); at(m, sph(0.07, mat('#ff7c86'), 1, 0.5, 0.35), 0, -0.115, 0.034);
    } else if (p.mood === 'awkward') at(h, tor(0.075, 0.016, red, PI * 0.8), 0, my - 0.06, z(0, my) - 0.004, 0.42, 0, PI * 0.1);
    else at(h, tor(0.11, 0.018, red, PI * 0.7), p.mood === 'confident' ? 0.04 : 0, my + 0.07, z(0, my) + 0.016, 0.42, 0, PI * 1.15 + (p.mood === 'confident' ? 0.25 : 0));
    if (p.mood === 'awkward') at(h, sph(0.05, mat('#8fd3ff', {rough: 0.1, coat: 1}), 0.8, 1.25, 0.6), 0.47, 0.2, 0.36);
    if (p.mustache) for (const sd of [-1, 1]) at(h, cap(0.045, 0.12, p.mustache), sd * 0.085, -0.195, z(0.08, -0.19) + 0.025, 0, sd * 0.25, PI / 2 + sd * -0.28);
    if (p.glasses === 'clear' || p.glasses === 'dark') {
      for (const sd of [-1, 1]) {
        const gx = sd * 0.23;
        if (p.glasses === 'dark') at(h, sph(0.15, mat('#15161c', {rough: 0.1, coat: 1}), 1.1, 0.9, 0.25), gx, -0.01, z(gx, 0) + 0.04, 0, gx * 0.9);
        at(h, tor(0.15, 0.018, mat(p.glasses === 'dark' ? '#d8b04a' : '#2b2b33', {rough: 0.3})), gx, -0.01, z(gx, 0) + 0.045, 0, gx * 0.9);
      }
      at(h, cap(0.015, 0.1, '#2b2b33'), 0, 0.01, hd + 0.045, 0, 0, PI / 2);
    }
    if (p.glasses === 'onhead') for (const sd of [-1, 1]) at(h, sph(0.15, mat('#15161c', {rough: 0.1, coat: 1}), 1.1, 0.85, 0.3), sd * 0.18, 0.56, 0.3, -0.75, sd * 0.2);
    const crown = (f: number, th: number, tl: number) => {
      const q = mk(geo(`hc${th}`, () => new THREE.SphereGeometry(1, 40, 24, 0, PI * 2, 0, th)), hair);
      q.scale.set(hw * f, hh * f, hd * f); at(h, q, 0, 0.015, -0.02, tl);
    };
    if (p.hairStyle === 'messy') {
      crown(1.075, 1.36, -0.32);
      const tf: [number, number, number, number, number][] = [[-0.34, 0.42, 0.28, 0.5, 0.5], [-0.12, 0.5, 0.38, 0.2, 0.25], [0.12, 0.52, 0.36, 0.1, -0.2], [0.34, 0.44, 0.26, 0.3, -0.5], [0, 0.64, 0.08, 0, 0.1], [-0.25, 0.62, 0.02, 0, 0.4], [0.27, 0.6, 0, 0, -0.45], [-0.45, 0.34, 0.02, 0, 0.9], [0.46, 0.32, 0.02, 0, -0.9]];
      tf.forEach(([x, y, z2, ax, az]) => at(h, lathe([[0.001, -0.14], [0.13, -0.1], [0.16, 0], [0.12, 0.13], [0.055, 0.25], [0.001, 0.3]], hair, 18), x * 0.95, y * 0.95, z2, ax, 0, az));
    }
    if (p.hairStyle === 'slick') { crown(1.07, 1.4, -0.42); at(h, sph(0.3, hair, 1.35, 0.62, 1), 0.04, 0.5, 0.12, -0.2); for (const sd of [-1, 1]) at(h, sph(0.12, hair, 0.4, 1.3, 0.8), sd * 0.6, 0.02, 0.12); }
    if (p.hairStyle === 'side') { crown(1.06, 1.32, -0.4); at(h, sph(0.26, hair, 1.5, 0.5, 0.9), 0.1, 0.46, 0.24, 0.2, 0, -0.2); for (const sd of [-1, 1]) at(h, sph(0.12, '#8d8a86', 0.42, 1.3, 0.9), sd * 0.6, 0.02, 0.08); }
    if (p.hairStyle === 'bald') { for (const sd of [-1, 1]) { at(h, sph(0.2, hair, 0.6, 1, 1.5), sd * 0.55, 0.02, -0.16); at(h, sph(0.15, hair, 0.6, 1, 1), sd * 0.58, -0.06, -0.02); } at(h, sph(0.34, hair, 1.4, 0.72, 0.6), 0, -0.02, -0.4); }
  } else {
    at(h, box(hw, hh, hd, skin, 0.2)); at(h, facePlane(p, hw * 0.86), 0, -0.02, hd / 2 + 0.004); at(h, box(0.13, 0.12, 0.1, skin, 0.05), 0, -0.1, hd / 2 + 0.02);
    for (const sd of [-1, 1]) at(h, box(0.1, 0.2, 0.18, skin, 0.05), sd * (hw / 2 + 0.02), -0.04, 0);
    if (p.mustache) for (const sd of [-1, 1]) at(h, box(0.2, 0.085, 0.09, p.mustache, 0.04), sd * 0.09, -0.19, hd / 2 + 0.03, 0, 0, sd * -0.22);
    const specs = (y: number, z: number, ax: number, dark: boolean) => {
      const q = G(), fr = mat(dark ? '#d8b04a' : '#2b2b33', {rough: 0.3});
      at(h, q, 0, y, z, ax);
      for (const sd of [-1, 1]) {
        if (dark) at(q, box(0.3, 0.21, 0.05, mat('#15161c', {rough: 0.08, coat: 1}), 0.06), sd * 0.18, 0, 0); else at(q, tor(0.135, 0.02, fr), sd * 0.165, 0, 0.01);
        at(q, box(0.03, 0.03, 0.5, fr, 0.01), sd * (hw / 2 + 0.015), 0.02, -0.25);
      }
      at(q, box(0.1, 0.03, 0.03, fr, 0.01), 0, 0.02, 0.01);
    };
    if (p.glasses === 'clear') specs(0.035, hd / 2 + 0.05, 0, false);
    if (p.glasses === 'dark') specs(0.03, hd / 2 + 0.045, 0, true);
    if (p.glasses === 'onhead') specs(hh / 2 + 0.16, hd / 2 - 0.08, -0.55, true);
    if (p.hairStyle !== 'bald' && p.hairStyle !== 'none') { at(h, box(hw + 0.07, 0.26, hd + 0.07, hair, 0.11), 0, hh / 2 - 0.03, -0.01); at(h, box(hw + 0.06, 0.5, 0.24, hair, 0.09), 0, 0.12, -hd / 2 + 0.06); }
    if (p.hairStyle === 'messy') {
      const b: [number, number, number, number, number, number][] = [[-0.3, 0.34, 0.34, 0.3, 0.3, 0.35], [-0.06, 0.37, 0.39, 0.34, 0.1, -0.2], [0.21, 0.35, 0.36, 0.32, -0.15, 0.3], [0.36, 0.4, 0.1, 0.3, -0.4, 0.1], [-0.36, 0.42, 0.08, 0.3, 0.45, -0.1], [-0.16, 0.52, 0.14, 0.34, 0.25, 0.1], [0.12, 0.54, 0.1, 0.36, -0.2, 0.15], [0, 0.5, -0.2, 0.36, 0.1, -0.2], [0.3, 0.46, -0.2, 0.3, -0.3, 0.3], [-0.3, 0.47, -0.2, 0.3, 0.3, 0.1]];
      b.forEach(([x, y, z, w, az, ay]) => at(h, box(w, 0.22, 0.24, hair, 0.08), x, y, z, 0, ay, az));
      for (const sd of [-1, 1]) at(h, box(0.1, 0.3, 0.3, hair, 0.04), sd * (hw / 2 + 0.015), 0.16, -0.02);
    }
    if (p.hairStyle === 'slick') { at(h, box(hw - 0.05, 0.22, 0.5, hair, 0.1), 0, hh / 2 + 0.13, 0.06, 0.22); at(h, box(hw - 0.2, 0.16, 0.36, hair, 0.08), 0, hh / 2 + 0.25, 0, 0.25); for (const sd of [-1, 1]) at(h, box(0.09, 0.34, 0.2, hair, 0.03), sd * (hw / 2 + 0.012), 0.08, 0.08); }
    if (p.hairStyle === 'side') { at(h, box(hw - 0.02, 0.16, 0.56, hair, 0.07), 0.05, hh / 2 + 0.1, 0.06, 0.05, 0, -0.08); at(h, box(0.46, 0.14, 0.16, hair, 0.06), 0.14, hh / 2 - 0.02, hd / 2 - 0.01, 0.2, 0, -0.1); for (const sd of [-1, 1]) at(h, box(0.09, 0.3, 0.34, '#8d8a86', 0.03), sd * (hw / 2 + 0.012), 0.05, -0.04); }
    if (p.hairStyle === 'bald') { at(h, box(hw + 0.06, 0.34, 0.3, hair, 0.12), 0, -0.02, -hd / 2 + 0.1); for (const sd of [-1, 1]) at(h, box(0.12, 0.28, 0.4, hair, 0.05), sd * (hw / 2 + 0.01), 0.03, -0.12); }
  }
  return root;
};
/** Two-bone arm reach: put a hand at `target` (torso space), elbow bending toward `pole`. Works for stills and every animated frame. */
export const reach = (who: THREE.Object3D, side: 'R' | 'L', target: V3, pole: V3) => {
  const a = who.getObjectByName('arm' + side)!, e = who.getObjectByName('arm' + side + 'E')!, hd = who.getObjectByName('arm' + side + 'H')!;
  const l1 = -e.position.y, l2 = -hd.position.y, S = a.position, T = new THREE.Vector3(...target), D = T.clone().sub(S), dn = new THREE.Vector3(0, -1, 0);
  const d = Math.min(Math.max(D.length(), Math.abs(l1 - l2) + 0.02), l1 + l2 - 0.005); D.normalize();
  const P = new THREE.Vector3(...pole); P.addScaledVector(D, -P.dot(D)).normalize();
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), u = D.clone().multiplyScalar(c).addScaledVector(P, Math.sqrt(Math.max(0, 1 - c * c)));
  const f = D.clone().multiplyScalar(d).addScaledVector(u, -l1).normalize();
  a.quaternion.setFromUnitVectors(dn, u); e.quaternion.setFromUnitVectors(dn, f.applyQuaternion(a.quaternion.clone().invert()));
};
export const part = (o: THREE.Object3D, n: string) => o.getObjectByName(n)!;

/** Merge a static group into one mesh per material: thousands of small parts become a few dozen draw calls. */
export const bake = (src: THREE.Object3D) => {
  src.updateMatrixWorld(true);
  const inv = src.matrixWorld.clone().invert(), by = new Map<string, {m: THREE.Material; c: boolean; r: boolean; o: number; g: THREE.BufferGeometry[]}>();
  src.traverse((o) => {
    const x = o as THREE.Mesh;
    if (!x.isMesh) return;
    const m = x.material as THREE.Material, k = `${m.uuid}${x.castShadow}${x.receiveShadow}${x.renderOrder}`;
    let g = x.geometry.index ? x.geometry.toNonIndexed() : x.geometry.clone();
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    g.morphAttributes = {}; g.clearGroups(); g = g.applyMatrix4(inv.clone().multiply(x.matrixWorld));
    if (!by.has(k)) by.set(k, {m, c: x.castShadow, r: x.receiveShadow, o: x.renderOrder, g: []});
    by.get(k)!.g.push(g);
  });
  const out = new THREE.Group(); out.position.copy(src.position);
  for (const b of by.values()) { const q = new THREE.Mesh(mergeGeometries(b.g, false)!, b.m); b.g.forEach((z) => z.dispose()); q.castShadow = b.c; q.receiveShadow = b.r; q.renderOrder = b.o; out.add(q); }
  return out;
};

// ---------------------------------------------------------------- hand props
export const phone = (screen?: THREE.Texture, color = '#1d2330') => {
  const g = G();
  at(g, box(0.2, 0.4, 0.04, mat(color, {rough: 0.3}), 0.03));
  at(g, new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.35), new THREE.MeshBasicMaterial(screen ? {map: screen} : {color: '#bfe6ff'})), 0, 0, 0.022);
  return g;
};
export const teaGlass = (k = 1) => {
  const g = G();
  g.scale.setScalar(k);
  at(g, cyl(0.066, 0.054, 0.12, mat('#b9713a', {rough: 0.25})), 0, 0.075, 0); at(g, cyl(0.066, 0.066, 0.012, '#d99a5e'), 0, 0.138, 0);
  at(g, lathe([[0.001, 0], [0.055, 0], [0.06, 0.02], [0.075, 0.17]], mat('#d8f3f7', {alpha: 0.26, rough: 0.05, coat: 1})));
  return g;
};
export const newspaper = () => {
  const t = tex(512, 640, (g) => {
    g.fillStyle = '#f3efe2'; g.fillRect(0, 0, 512, 640); g.fillStyle = '#222'; g.font = '800 64px PoppinsXB'; g.fillText('TOWN NEWS', 60, 80); g.fillRect(30, 100, 452, 6);
    g.fillStyle = '#b9b2a0'; g.fillRect(30, 126, 210, 170); g.fillStyle = '#8c8778';
    for (let i = 0; i < 24; i++) g.fillRect(i < 8 ? 262 : 30, 130 + (i < 8 ? i : i + 1) * 20, i < 8 ? 220 : 452 - (i % 3) * 60, 8);
  });
  const g = G();
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.68), new THREE.MeshStandardMaterial({map: t, side: THREE.DoubleSide, roughness: 0.9}));
    p.castShadow = true; at(g, p, s * 0.25, 0, 0, 0, s * -0.28);
  }
  return g;
};

// ---------------------------------------------------------------- buildings
export type House = {
  w: number; floors: number; d?: number; wall: string; trim: string; accent: string; shop?: {name: string; bg: string; fg: string; awn: [string, string]; sub?: string};
  balcony?: number[]; tank?: boolean; board?: string; plants?: boolean; night?: boolean; cloth?: boolean; ac?: boolean; dish?: boolean;
};
export const FH = 2.9;
export const plaster = (c: string) => {
  const k = 'pl' + LOOK + c;
  const hit = mats.get(k);
  if (hit) return hit;
  const t = tex(512, 512, (g) => {
    g.fillStyle = c; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 260; i++) { g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(60,30,10,.03)'; g.beginPath(); g.ellipse(rnd() * 512, rnd() * 512, 20 + rnd() * 70, 10 + rnd() * 30, rnd() * 3, 0, 7); g.fill(); }
  }, [1, 1]);
  const m = new THREE.MeshStandardMaterial({map: t, roughness: 0.88});
  mats.set(k, m);
  return m;
};
export const plant = (k = 1, pot = '#c8643c', leaf = '#3f9a4d') => {
  const g = G();
  g.scale.setScalar(k);
  at(g, lathe([[0.001, 0], [0.12, 0], [0.17, 0.24], [0.19, 0.24], [0.19, 0.29], [0.15, 0.29]], mat(pot, {rough: 0.9})));
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.05 + rnd() * 0.12; at(g, sph(0.12, leaf, 0.5, 1.35, 0.5), Math.cos(a) * r, 0.42 + rnd() * 0.16, Math.sin(a) * r, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); }
  return g;
};
export const house = (o: House) => {
  const g = G(), d = o.d ?? 4, h = o.floors * FH, zf = d / 2;
  const wall = plaster(o.wall), trim = mat(o.trim, {rough: 0.75, coat: 0}), acc = mat(o.accent, {rough: 0.5});
  at(g, box(o.w, h, d, wall, 0.05), 0, h / 2, 0); at(g, box(o.w + 0.12, 0.35, d + 0.12, mat('#8d8078', {rough: 0.95, coat: 0}), 0.04), 0, 0.175, 0);
  for (let f = 1; f <= o.floors; f++) at(g, box(o.w + 0.16, 0.16, d + 0.16, trim, 0.04), 0, f * FH, 0);
  for (const [w2, d2, x, z] of [[o.w + 0.1, 0.16, 0, zf], [o.w + 0.1, 0.16, 0, -zf], [0.16, d, o.w / 2, 0], [0.16, d, -o.w / 2, 0]]) { at(g, box(w2, 0.75, d2, wall, 0.04), x, h + 0.42, z); at(g, box(w2 + 0.08, 0.1, d2 + 0.08, trim, 0.03), x, h + 0.82, z); }
  const glass = o.night ? mat('#ffa63d', {glow: 0.55}) : mat('#37597d', {rough: 0.12, coat: 1});
  const win = (x: number, y: number, w = 1, hh = 1.15) => {
    at(g, box(w + 0.18, hh + 0.18, 0.12, trim, 0.03), x, y, zf + 0.02); at(g, box(w, hh, 0.1, glass, 0.02), x, y, zf + 0.05);
    for (let i = 1; i < 4; i++) at(g, box(0.035, hh, 0.035, trim, 0.01), x - w / 2 + (w / 4) * i, y, zf + 0.12);
    at(g, box(w, 0.035, 0.035, trim, 0.01), x, y, zf + 0.12);
    for (const s of [-1, 1]) {
      const sh = G();
      at(g, sh, x + s * (w / 2 + 0.06), y, zf + 0.1, 0, s * -0.55); at(sh, box(w * 0.46, hh, 0.06, acc, 0.02), s * w * 0.23, 0, 0);
      for (let i = 0; i < 5; i++) at(sh, box(w * 0.34, 0.04, 0.03, trim, 0.01), s * w * 0.23, -hh * 0.36 + i * hh * 0.18, 0.04);
    }
    at(g, box(w + 0.7, 0.09, 0.55, trim, 0.03), x, y + hh / 2 + 0.22, zf + 0.25); at(g, box(w + 0.3, 0.08, 0.24, trim, 0.02), x, y - hh / 2 - 0.12, zf + 0.1);
  };
  const n = Math.max(2, Math.round(o.w / 2.3));
  for (let f = 0; f < o.floors; f++) {
    const y = f * FH + 1.6, bal = o.balcony?.includes(f);
    if (f === 0 && o.shop) {
      const sw = o.w - 0.7, awn = o.shop.awn.map((c) => mat(c, {rough: 0.8, coat: 0}));
      at(g, box(sw, 2.05, 0.1, '#2a211d', 0.02), 0, 1.2, zf + 0.01); at(g, box(sw - 0.1, 0.55, 0.12, mat('#9aa3ab', {metal: 0.4, rough: 0.5}), 0.03), 0, 2.0, zf + 0.06);
      for (let i = 0; i < 5; i++) at(g, box(sw - 0.12, 0.03, 0.03, '#7b848c', 0.01), 0, 1.78 + i * 0.11, zf + 0.13);
      const cols = ['#e8503a', '#f2b632', '#3c9d5a', '#3a78c9', '#f08aa8', '#ffffff'];
      for (let r = 0; r < 3; r++) {
        at(g, box(sw - 0.3, 0.05, 0.34, '#a9744a', 0.01), 0, 0.62 + r * 0.42, zf + 0.1);
        for (let i = 0; i < Math.floor(sw / 0.24) - 2; i++) at(g, rnd() > 0.5 ? box(0.17, 0.28, 0.16, cols[(i * 3 + r * 2) % 6], 0.03) : cyl(0.08, 0.08, 0.25, cols[(i + r) % 6], 14), -sw / 2 + 0.4 + i * 0.24, 0.78 + r * 0.42, zf + 0.14);
      }
      at(g, box(sw, 0.95, 0.5, mat('#a9744a', {rough: 0.8}), 0.04), 0, 0.48, zf + 0.55); at(g, box(sw + 0.1, 0.08, 0.62, '#d8a56b', 0.03), 0, 0.98, zf + 0.55);
      const ns = Math.round(sw / 0.42), aw = sw / ns;
      for (let i = 0; i < ns; i++) { const x = -sw / 2 + (i + 0.5) * aw; at(g, box(aw, 0.05, 1.35, awn[i % 2], 0.015), x, 2.42, zf + 0.72, 0.34); at(g, cyl(aw / 2, aw / 2, 0.045, awn[i % 2], 20), x, 2.14, zf + 1.37, PI / 2); }
      at(g, sign(o.w - 0.5, 0.74, o.shop.name, o.shop.bg, o.shop.fg, {sub: o.shop.sub, border: o.shop.fg}), 0, FH + 0.12, zf + 0.16);
      continue;
    }
    if (f === 0) {
      const dx = -o.w / 4;
      at(g, box(1.3, 2.3, 0.14, trim, 0.03), dx, 1.35, zf + 0.02); at(g, box(1.06, 2.1, 0.12, acc, 0.03), dx, 1.3, zf + 0.07);
      for (const [px, py] of [[-0.25, 0.55], [0.25, 0.55], [-0.25, -0.35], [0.25, -0.35]]) at(g, box(0.36, py > 0 ? 0.6 : 0.8, 0.05, trim, 0.02), dx + px, 1.3 + py, zf + 0.13);
      at(g, sph(0.05, mat('#e9bd52', {metal: 0.7, rough: 0.3})), dx + 0.42, 1.2, zf + 0.18);
      at(g, box(1.7, 0.16, 0.8, mat('#b9aea3', {rough: 0.95, coat: 0}), 0.03), dx, 0.08, zf + 0.45); at(g, box(1.7, 0.1, 0.7, trim, 0.03), dx, 2.68, zf + 0.3);
      for (let i = 0; i < 9; i++) at(g, sph(0.075, i % 2 ? '#ff9d1e' : '#ffcf33'), dx - 0.6 + i * 0.15, 2.5 - Math.sin((i / 8) * PI) * 0.18, zf + 0.2);
      win(o.w / 4, 1.55, 0.95, 1.05);
      if (o.plants) { at(g, plant(1.1), dx + 1, 0, zf + 0.5); at(g, plant(0.8, '#3a78c9'), dx - 1, 0, zf + 0.45); }
      continue;
    }
    for (let i = 0; i < n; i++) {
      const x = -o.w / 2 + ((i + 0.5) * o.w) / n;
      if (bal && i === Math.floor(n / 2)) {
        at(g, box(1.15, 2.1, 0.12, trim, 0.03), x, f * FH + 1.15, zf + 0.02); at(g, box(0.92, 1.95, 0.1, o.night ? mat('#ffb04a', {glow: 0.5}) : mat('#5b3a28'), 0.02), x, f * FH + 1.1, zf + 0.06);
        at(g, box(0.46, 1.95, 0.06, acc, 0.02), x - 0.62, f * FH + 1.1, zf + 0.22, 0, -0.9);
      } else win(x, y);
    }
    if (bal) {
      const bw = o.w - 0.3, y0 = f * FH, nb = Math.round(bw / 0.24);
      at(g, box(bw, 0.18, 1.35, trim, 0.04), 0, y0 + 0.06, zf + 0.68); for (const s of [-1, 1]) at(g, box(0.16, 0.5, 0.9, trim, 0.04), s * (bw / 2 - 0.5), y0 - 0.22, zf + 0.42, 0.35);
      for (let i = 0; i <= nb; i++) at(g, cyl(0.028, 0.028, 0.85, acc, 10), -bw / 2 + 0.05 + (i * (bw - 0.1)) / nb, y0 + 0.56, zf + 1.28);
      for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) at(g, cyl(0.028, 0.028, 0.85, acc, 10), s * (bw / 2 - 0.05), y0 + 0.56, zf + 0.2 + i * 0.25); at(g, box(0.12, 0.09, 1.3, acc, 0.04), s * (bw / 2 - 0.04), y0 + 1.0, zf + 0.65); }
      at(g, box(bw + 0.06, 0.09, 0.12, acc, 0.04), 0, y0 + 1.0, zf + 1.28);
      if (o.plants) for (const s of [-1, 1]) at(g, plant(0.85, s > 0 ? '#c8643c' : '#f0b429'), s * (bw / 2 - 0.35), y0 + 0.14, zf + 1.0);
      if (o.cloth) { at(g, tube([[-bw / 2, y0 + 2.2, zf + 1.1], [0, y0 + 2.05, zf + 1.1], [bw / 2, y0 + 2.2, zf + 1.1]], 0.015, '#555555')); ['#ff7aa2', '#ffffff', '#4aa3df', '#ffd23f'].forEach((c, i) => at(g, box(0.46, 0.6 + (i % 2) * 0.2, 0.03, mat(c, {rough: 0.95, coat: 0}), 0.015), -bw / 2 + 0.55 + i * 0.58, y0 + 1.76 - (i % 2) * 0.08, zf + 1.1, 0, 0, i % 2 ? 0.04 : -0.03)); }
    }
  }
  if (o.ac) { const x = o.w / 2 - 0.75, y = (o.floors - 1) * FH + 0.62; at(g, box(0.95, 0.62, 0.42, '#eef0ee', 0.05), x, y, zf + 0.25); at(g, tor(0.2, 0.02, '#9aa0a3'), x - 0.13, y, zf + 0.47); }
  if (o.tank) {
    const t = G(), k = mat('#22252c', {rough: 0.5});
    at(g, t, -o.w / 4, h + 0.1, -0.4);
    for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) at(t, box(0.1, 0.8, 0.1, '#7c6a5c', 0.02), x, 0.4, z);
    at(t, box(1.4, 0.1, 1.4, '#7c6a5c', 0.02), 0, 0.82, 0); at(t, cyl(0.72, 0.72, 1.15, k), 0, 1.44, 0); for (let i = 0; i < 4; i++) at(t, tor(0.725, 0.03, k), 0, 1.06 + i * 0.25, 0, PI / 2);
    at(t, cyl(0.3, 0.68, 0.25, k), 0, 2.14, 0); at(t, cyl(0.26, 0.26, 0.1, '#14161a'), 0, 2.3, 0);
  }
  if (o.dish) { const t = G(); at(g, t, o.w / 3, h + 0.8, 0.6, 0, 0.5); at(t, cyl(0.035, 0.035, 0.9, '#8d9499', 8), 0, 0.3, 0); at(t, sph(0.42, '#e9ecec', 1, 1, 0.3), 0, 0.8, 0.05, -0.6); }
  if (o.board) { const f = o.balcony?.[0] ?? 0; at(g, sign(1.5, 0.78, o.board, '#fff7df', '#d33a2c', {border: '#d33a2c'}), o.w / 4 - 0.1, f ? f * FH + 0.56 : 2.5, zf + (f ? 1.4 : 0.42), 0, 0, -0.05); }
  return g;
};

// ---------------------------------------------------------------- street props
export const tree = (k = 1, c1 = '#4fb04f', c2 = '#3c9a46', blocky = false) => {
  const g = G(), tr = mat('#8a5a3a', {rough: 0.95, coat: 0});
  g.scale.setScalar(k);
  at(g, cyl(0.2, 0.32, 2.2, tr, 12), 0, 1.1, 0); at(g, cyl(0.09, 0.14, 1.1, tr, 10), 0.4, 2.1, 0, 0, 0, -0.8);
  const b: [number, number, number, number][] = [[0, 3.2, 0, 1.25], [0.95, 2.85, 0.2, 0.85], [-0.95, 2.95, -0.1, 0.9], [0.3, 3.95, -0.2, 0.9], [-0.4, 3.7, 0.5, 0.8], [0.2, 2.8, 0.85, 0.7], [-0.2, 2.9, -0.9, 0.8]];
  b.forEach(([x, y, z, r], i) => { const m = mat(i % 2 ? c1 : c2, {rough: 0.92, coat: 0}); at(g, blocky ? box(r * 1.75, r * 1.5, r * 1.7, m, r * 0.42) : sph(1, m, r, r * 0.88, r), x, y, z, 0, i * 0.7, 0); });
  return g;
};
export const pole = (h = 6.4) => {
  const g = G();
  at(g, cyl(0.09, 0.13, h, mat('#a9a59c', {rough: 0.9, coat: 0}), 12), 0, h / 2, 0); at(g, box(1.7, 0.1, 0.1, '#7a5a42', 0.02), 0, h - 0.5, 0); at(g, box(1.2, 0.1, 0.1, '#7a5a42', 0.02), 0, h - 1.05, 0);
  for (const x of [-0.7, -0.25, 0.25, 0.7]) at(g, cyl(0.05, 0.07, 0.16, '#e8e2d4'), x, h - 0.37, 0);
  at(g, box(0.42, 0.6, 0.3, '#7f8a90', 0.04), 0, h - 2, 0.2);
  return g;
};
export const wires = (a: V3, b: V3, n = 5, sag = 0.7) => {
  const g = G(), m = mat('#24262c');
  for (let i = 0; i < n; i++) { const o = (i - n / 2) * 0.16, s = sag * (0.6 + rnd() * 0.8); g.add(tube([[a[0] + o, a[1], a[2]], [(a[0] + b[0]) / 2 + o, (a[1] + b[1]) / 2 - s, (a[2] + b[2]) / 2 + o], [b[0] + o, b[1], b[2]]], 0.016, m)); }
  return g;
};
export const bulbs = (a: V3, b: V3, n = 12, sag = 0.6, glow = 2.4) => {
  const g = G(), mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag, (a[2] + b[2]) / 2];
  g.add(tube([a, mid, b], 0.014, '#2b2b2b'));
  const c = new THREE.CatmullRomCurve3([a, mid, b].map((p) => new THREE.Vector3(...p)));
  for (let i = 0; i < n; i++) { const p = c.getPoint((i + 0.5) / n); at(g, sph(0.07, mat(['#ffd27a', '#ff9e6b', '#fff1b8'][i % 3], {glow}), 1, 1.2, 1), p.x, p.y - 0.08, p.z); }
  return g;
};
export const scooter = (c = '#2fa39a') => {
  const g = G(), m = mat(c, {rough: 0.25, coat: 1}), cr = mat('#e6e9ec', {metal: 0.8, rough: 0.2}), bk = mat('#1f2126', {rough: 0.8});
  for (const z of [-0.72, 0.78]) { at(g, tor(0.27, 0.105, bk), 0, 0.36, z, 0, PI / 2); at(g, cyl(0.19, 0.19, 0.14, cr), 0, 0.36, z, 0, 0, PI / 2); }
  at(g, extrude([[-0.42, 0], [-0.5, 0.3], [-0.36, 0.52], [0, 0.6], [0.5, 0.56], [0.56, 0.2], [0.42, -0.02], [0, -0.06]], 0.4, m, 0.1, true), 0, 0.46, -0.55, 0, PI / 2);
  at(g, box(0.46, 0.1, 0.72, m, 0.04), 0, 0.36, 0.2); for (let i = 0; i < 3; i++) at(g, box(0.34, 0.02, 0.05, bk, 0.01), 0, 0.42, 0.04 + i * 0.14);
  const fr = G();
  at(g, fr, 0, 0.4, 0.62, -0.2); at(fr, box(0.56, 0.98, 0.12, m, 0.1), 0, 0.4, 0); at(fr, box(0.3, 0.5, 0.1, m, 0.06), 0, 0.12, 0.12); at(g, sph(0.3, m, 0.62, 0.55, 1), 0, 0.6, 0.8);
  at(g, box(0.34, 0.28, 0.3, m, 0.1), 0, 1.36, 0.48); at(g, sph(0.13, mat('#fff6cf', {glow: 0.6}), 1, 1, 0.5), 0, 1.36, 0.64); at(g, tor(0.135, 0.022, cr), 0, 1.36, 0.64); at(g, cap(0.03, 0.66, cr), 0, 1.42, 0.42, 0, 0, PI / 2);
  for (const s of [-1, 1]) { at(g, cap(0.05, 0.12, bk), s * 0.4, 1.42, 0.4, 0, 0, PI / 2); at(g, cyl(0.012, 0.012, 0.3, cr, 8), s * 0.3, 1.58, 0.46, 0, 0, s * -0.3); at(g, sph(0.1, cr, 1, 0.7, 0.25), s * 0.36, 1.74, 0.46); }
  at(g, box(0.42, 0.16, 0.98, mat('#5b3427', {rough: 0.6}), 0.08), 0, 1.12, -0.5); at(g, box(0.3, 0.18, 0.03, '#f5d94a', 0.02), 0, 0.68, -1.2); at(g, sph(0.07, mat('#e3342f', {glow: 0.5}), 1.5, 1, 0.6), 0, 0.92, -1.16);
  return g;
};
export const auto = () => {
  const g = G(), y = mat('#f7c52b', {rough: 0.3, coat: 0.8}), gr = mat('#1f8a4c', {rough: 0.3, coat: 0.8}), bk = mat('#1f2126', {rough: 0.8}), w = 1.35, seat = mat('#33404f');
  for (const [x, z] of [[0, 1.15], [-0.58, -0.75], [0.58, -0.75]]) { at(g, tor(0.25, 0.1, bk), x, 0.34, z, 0, PI / 2); at(g, cyl(0.17, 0.17, 0.13, mat('#d8dcdf', {metal: 0.6, rough: 0.3})), x, 0.34, z, 0, 0, PI / 2); }
  at(g, extrude([[-1.25, 0.35], [-1.25, 1.0], [-0.35, 1.0], [-0.25, 0.5], [0.5, 0.5], [0.62, 1.05], [1.2, 0.95], [1.42, 0.55], [1.35, 0.35]], w - 0.1, gr, 0.06), 0, 0, 0, 0, -PI / 2);
  at(g, extrude([[-1.3, 1.9], [-1.15, 2.12], [0.3, 2.16], [0.75, 2.05], [0.98, 1.72], [0.9, 1.7], [0.65, 1.95], [-1.05, 1.95], [-1.15, 1.1], [-1.3, 1.1]], w, y, 0.05), 0, 0, 0, 0, -PI / 2);
  at(g, box(w - 0.1, 0.75, 0.04, mat('#bfe3f2', {alpha: 0.45, rough: 0.05}), 0.02), 0, 1.38, 0.82, -0.3); for (const s of [-1, 1]) at(g, cyl(0.035, 0.035, 1.0, y, 10), s * (w / 2 - 0.05), 1.45, 0.8, -0.3);
  at(g, box(w - 0.2, 0.45, 0.6, seat, 0.1), 0, 0.95, -0.7); at(g, box(w - 0.2, 0.7, 0.18, seat, 0.08), 0, 1.35, -1.0);
  at(g, sph(0.12, mat('#fff6cf', {glow: 0.7}), 1, 1, 0.5), 0, 0.82, 1.42); at(g, box(0.5, 0.14, 0.03, '#f5d94a', 0.02), 0, 0.55, 1.47);
  return g;
};
export const cow = () => {
  const g = G(), h = G(), w = mat('#f4ece2'), b = mat('#b98560');
  at(g, box(0.75, 0.68, 1.35, w, 0.22), 0, 0.95, 0); at(g, box(0.5, 0.34, 0.5, b, 0.14), 0.16, 1.16, 0.2);
  for (const [x, z] of [[-0.24, -0.45], [0.24, -0.45], [-0.24, 0.45], [0.24, 0.45]]) { at(g, box(0.2, 0.62, 0.22, w, 0.07), x, 0.32, z); at(g, box(0.21, 0.12, 0.23, '#5b4438', 0.04), x, 0.06, z); }
  at(g, h, 0, 1.35, 0.85); at(h, box(0.46, 0.46, 0.48, w, 0.14)); at(h, box(0.4, 0.24, 0.18, '#f1b7a5', 0.09), 0, -0.12, 0.28);
  for (const s of [-1, 1]) { at(h, sph(0.05, mat('#231511', {rough: 0.1, coat: 1})), s * 0.15, 0.06, 0.23); at(h, box(0.26, 0.12, 0.07, b, 0.04), s * 0.32, 0.06, -0.05, 0, 0, s * -0.25); at(h, cap(0.035, 0.12, '#d9c9a8'), s * 0.15, 0.3, -0.05, 0, 0, s * -0.35); }
  for (let i = 0; i < 12; i++) at(g, sph(0.07, i % 2 ? '#ff9d1e' : '#ffd23f'), Math.cos((i / 12) * 6.28) * 0.3, 1.1 + Math.sin((i / 12) * 6.28) * 0.33, 0.62);
  at(g, tube([[0, 1.2, -0.68], [0.05, 1.0, -0.85], [0.02, 0.6, -0.86]], 0.035, w));
  return g;
};
export const stall = (name = 'TEA STALL') => {
  const g = G(), wd = mat('#b9783f', {rough: 0.75, coat: 0}), dk = mat('#7d4b28', {rough: 0.8, coat: 0}), kt = mat('#d7dde0', {metal: 0.85, rough: 0.22});
  at(g, box(3, 0.95, 1.15, mat('#2f8f83', {rough: 0.6}), 0.05), 0, 0.95, 0); at(g, box(3.16, 0.1, 1.32, wd, 0.03), 0, 1.47, 0); for (let i = 0; i < 6; i++) at(g, box(0.06, 0.9, 0.04, dk, 0.01), -1.4 + i * 0.56, 0.95, 0.58);
  for (const [x, z] of [[-1.1, 0.6], [1.1, 0.6], [-1.1, -0.6], [1.1, -0.6]]) { at(g, tor(0.34, 0.05, '#23252a'), x, 0.38, z); for (let i = 0; i < 4; i++) at(g, cyl(0.018, 0.018, 0.64, dk, 6), x, 0.38, z, 0, 0, (i * PI) / 4); }
  for (const [x, z] of [[-1.45, 0.5], [1.45, 0.5], [-1.45, -0.5], [1.45, -0.5]]) at(g, cyl(0.045, 0.045, 1.75, dk, 10), x, 2.3, z);
  for (let i = 0; i < 9; i++) { const m = mat(i % 2 ? '#fff4dc' : '#e4572e', {rough: 0.85, coat: 0}); at(g, box(0.385, 0.06, 1.95, m, 0.02), -1.54 + i * 0.385, 3.2, 0.05, 0.1); at(g, cyl(0.19, 0.19, 0.05, m, 20), -1.54 + i * 0.385, 3.04, 1.01, PI / 2); }
  at(g, sign(2.9, 0.78, name, '#3c2a6e', '#ffd54a', {border: '#ffd54a', size: 0.54, glow: true}), 0, 3.72, 0.45); for (const x of [-1, 1]) at(g, cyl(0.04, 0.04, 0.5, dk, 8), x, 3.35, 0.4);
  at(g, cyl(0.28, 0.28, 0.16, mat('#3b3f46', {metal: 0.5, rough: 0.4})), -0.85, 1.6, 0.05); at(g, cyl(0.2, 0.2, 0.03, mat('#ff8b2e', {glow: 2.2})), -0.85, 1.69, 0.05);
  at(g, lathe([[0.001, 0], [0.26, 0], [0.3, 0.1], [0.27, 0.3], [0.15, 0.42], [0.06, 0.45], [0.001, 0.5]], kt), -0.85, 1.71, 0.05); at(g, cap(0.04, 0.26, kt), -0.53, 1.96, 0.05, 0, 0, -0.9); at(g, tor(0.2, 0.025, '#23252a', PI), -0.85, 2.06, 0.05);
  for (let i = 0; i < 3; i++) { const x = 0.2 + i * 0.38; at(g, cyl(0.13, 0.13, 0.26, mat(['#e0a458', '#c9783c', '#f1cf8a'][i], {rough: 0.9})), x, 1.66, -0.2); at(g, cyl(0.15, 0.15, 0.36, mat('#d9f0f4', {alpha: 0.38, rough: 0.05, coat: 1})), x, 1.7, -0.2); at(g, cyl(0.155, 0.155, 0.07, ['#e4572e', '#3c2a6e', '#2f8f83'][i]), x, 1.9, -0.2); }
  return g;
};
export const bench = (w = 2) => { const g = G(), m = mat('#a8693a', {rough: 0.8, coat: 0}); at(g, box(w, 0.1, 0.55, m, 0.03), 0, 0.62, 0); for (const s of [-1, 1]) at(g, box(0.1, 0.6, 0.48, m, 0.02), s * (w / 2 - 0.2), 0.3, 0); return g; };
export const cloud = (k = 1, c = '#ffffff') => {
  const g = G(), m = new THREE.MeshStandardMaterial({color: c, roughness: 1, emissive: new THREE.Color(c), emissiveIntensity: 0.28});
  g.scale.setScalar(k);
  [[0, 0, 0, 1.3], [1.3, -0.2, 0.1, 0.95], [-1.35, -0.25, 0, 1], [0.5, 0.65, -0.2, 0.95], [-0.6, 0.5, 0.1, 0.85], [2.2, -0.45, 0, 0.6], [-2.3, -0.5, 0.1, 0.62]].forEach(([x, y, z, r]) => { const s = sph(1, m, r, r * 0.8, r * 0.8); s.castShadow = s.receiveShadow = false; at(g, s, x, y, z); });
  return g;
};
export const kite = (a: string, b: string) => {
  const g = G();
  for (const [c, s] of [[a, 1], [b, -1]] as [string, number][]) { const sh = new THREE.Shape(); sh.moveTo(0, 0.5); sh.lineTo(s * 0.42, 0); sh.lineTo(0, -0.5); g.add(new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({color: c, side: THREE.DoubleSide, emissive: new THREE.Color(c), emissiveIntensity: 0.25}))); }
  g.add(tube([[0, -0.5, 0], [0.15, -0.9, 0], [-0.1, -1.3, 0], [0.1, -1.7, 0]], 0.02, a));
  return g;
};
export const pin = (c: string, label: string) => {
  const g = G(), m = mat(c, {rough: 0.3, coat: 1});
  at(g, sph(0.5, m), 0, 1.05, 0); at(g, cyl(0.43, 0.02, 0.95, m), 0, 0.42, 0); at(g, cyl(0.4, 0.4, 0.14, '#ffffff'), 0, 1.07, 0.46, PI / 2);
  const t = tex(256, 256, (x) => { x.fillStyle = c; x.textAlign = 'center'; x.textBaseline = 'middle'; let s = 92; x.font = `800 ${s}px PoppinsXB`; while (x.measureText(label).width > 226) { s -= 4; x.font = `800 ${s}px PoppinsXB`; } x.fillText(label, 128, 134); });
  at(g, new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.76), new THREE.MeshBasicMaterial({map: t, transparent: true, fog: false})), 0, 1.07, 0.54);
  return g;
};

// ---------------------------------------------------------------- the cast of the example story. One clear colour per person.
export const CAST: Record<'leo' | 'mayor' | 'baker', Person> = {
  leo: {skin: '#e0a47c', hair: '#8a3f22', hairStyle: 'messy', top: '#2fb4a8', pants: '#3b4470', shoe: '#ffffff', bag: '#ff9d2e', mood: 'smile'},
  mayor: {skin: '#f0bf9c', hair: '#e9e6df', hairStyle: 'side', top: '#5b3fa0', pants: '#33294f', shoe: '#20182e', belly: 0.14, mustache: '#e9e6df', mood: 'confident'},
  baker: {skin: '#8f5a3c', hair: '#23140f', hairStyle: 'none', top: '#ffffff', pants: '#c9584a', shoe: '#4a3026', mood: 'annoyed'},
};
