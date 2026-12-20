// Sets of the example story. Every set is a baked static group at its own origin; moving things are returned separately.
// Eight more places, with their own light, are in worlds.ts.
import * as THREE from 'three';
import {G, V3, at, bake, bench, box, cloud, cyl, extrude, house, imgBoard, mat, plant, reseed, rnd, scooter, sign, sph, tex, tor, tree, tube} from './kit';

const PI = Math.PI;
export const O = {square: 0, town: 400} as const;

// ------------------------------------------------------------ building blocks
export const ground = (w: number, d: number, base: string, specks: [string, string], rep: number) => {
  const t = tex(1024, 1024, (g) => {
    g.fillStyle = base; g.fillRect(0, 0, 1024, 1024);
    let s = 99; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 2600; i++) { g.fillStyle = specks[i % 2]; g.globalAlpha = 0.02 + r() * 0.05; g.beginPath(); g.ellipse(r() * 1024, r() * 1024, 2 + r() * 16, 2 + r() * 9, r() * 3, 0, 7); g.fill(); }
  }, [rep, rep * (d / w)]);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({map: t, roughness: 0.95}));
  m.rotation.x = -PI / 2; m.receiveShadow = true;
  const g = G(); g.add(m);
  return g;
};
/** Cheap background house: painted windows on a box, pitched roof or flat roof with a tank. */
const WALLS = ['#ff9db0', '#ffd25e', '#8fd0f2', '#f7b27a', '#7fd6b0', '#c9a7ee', '#ff9a6b', '#ffe08a', '#f2f0dc', '#9fd68c'];
const facades = new Map<string, THREE.Material>();
const facade = (c: string, floors: number, acc: string) => {
  const k = c + floors + acc, hit = facades.get(k);
  if (hit) return hit;
  const t = tex(256, 128 * floors, (g) => {
    g.fillStyle = c; g.fillRect(0, 0, 256, 128 * floors);
    for (let f = 0; f < floors; f++) {
      g.fillStyle = '#fff6e6'; g.fillRect(0, f * 128, 256, 7);
      for (let i = 0; i < 3; i++) { const x = 22 + i * 78, y = f * 128 + 34; g.fillStyle = '#fff6e6'; g.fillRect(x - 5, y - 5, 66, 66); g.fillStyle = '#3b5f86'; g.fillRect(x, y, 56, 56); g.fillStyle = acc; g.fillRect(x - 5, y, 15, 56); g.fillRect(x + 46, y, 15, 56); g.fillStyle = '#fff6e6'; g.fillRect(x + 26, y, 4, 56); }
    }
  });
  const m = new THREE.MeshStandardMaterial({map: t, roughness: 0.85});
  facades.set(k, m);
  return m;
};
const ROOFS = ['#d9573a', '#b8433f', '#4a6fa8', '#8a5a9c', '#3f8f7a'];
export const mini = (i: number, w = 4.6, floors = 2, d = 4.4) => {
  const g = G(), h = floors * 2.7, c = WALLS[i % WALLS.length], b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facade(c, floors, ['#1f8f8a', '#d9482f', '#2c5fb3', '#7a3fa8', '#2f8f5a'][i % 5]));
  b.castShadow = b.receiveShadow = true; at(g, b, 0, h / 2, 0);
  at(g, extrude([[-w / 2 - 0.3, 0], [w / 2 + 0.3, 0], [0, 1.9]], d + 0.5, mat(ROOFS[i % 5], {rough: 0.8, coat: 0}), 0.05), 0, h, 0);
  if (i % 3 === 0) at(g, box(0.6, 1.4, 0.6, mat('#a8685a', {rough: 0.9, coat: 0}), 0.05), w / 4, h + 1.3, -0.6);
  return g;
};
const cobbles = (g: THREE.Object3D, w: number, d: number, z0: number) => { const c = ['#e3cfae', '#d5bd98', '#ecdcc0', '#cdb38d'].map((q) => mat(q, {rough: 0.95, coat: 0})); for (let r = 0; r < Math.round(d / 0.74); r++) for (let i = 0; i < Math.round(w / 0.98); i++) at(g, box(0.94, 0.1, 0.7, c[(i * 7 + r * 5) % 4], 0.07), -w / 2 + i * 0.98 + (r % 2) * 0.49, 0, z0 - r * 0.74); };

// ------------------------------------------------------------ clock tower: hands and the day plate move
export const dayTex = (s: string, c = '#5b3fa0') => tex(512, 192, (g) => { g.fillStyle = '#fff8e6'; g.fillRect(0, 0, 512, 192); g.fillStyle = c; let z = 150; do g.font = `800 ${z--}px PoppinsXB`; while (g.measureText(s).width > 460); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 256, 104); });
const towerBody = (g: THREE.Object3D) => {
  const st = mat('#f1dfc0', {rough: 0.85, coat: 0}), tr = mat('#c98a5a', {rough: 0.8, coat: 0}), rf = mat('#3f8f9c', {rough: 0.5});
  at(g, box(3.6, 0.6, 3.6, tr, 0.06), 0, 0.3, 0); at(g, box(3.1, 5.2, 3.1, st, 0.06), 0, 3.0, 0); at(g, box(3.5, 0.3, 3.5, tr, 0.05), 0, 5.6, 0); at(g, box(3.4, 3.7, 3.3, st, 0.06), 0, 7.5, 0); at(g, box(3.9, 0.34, 3.9, tr, 0.05), 0, 9.5, 0);
  for (const x of [-1.6, 1.6]) for (let i = 0; i < 9; i++) at(g, box(0.34, 0.44, 0.2, tr, 0.04), x, 0.95 + i * 0.56, 1.56);
  at(g, cyl(0.02, 2.75, 3.2, rf, 4), 0, 11.2, 0, 0, PI / 4); at(g, cyl(0.05, 0.05, 1.2, '#8a5a3a', 8), 0, 13.2, 0); at(g, sph(0.17, mat('#ffc93c', {metal: 0.6, rough: 0.25})), 0, 13.8, 0);
  at(g, box(1.3, 2.3, 0.2, '#8a4f34', 0.5), 0, 1.5, 1.55); at(g, box(0.06, 2, 0.24, '#5e3322', 0.02), 0, 1.5, 1.56); for (const x of [-0.85, 0.85]) { at(g, box(0.7, 1.1, 0.14, '#fff4de', 0.2), x, 4.2, 1.54); at(g, box(0.52, 0.9, 0.16, mat('#4a6f96', {rough: 0.1, coat: 1}), 0.18), x, 4.2, 1.56); }
  at(g, cyl(1.5, 1.5, 0.2, mat('#c8913c', {metal: 0.5, rough: 0.35}), 56), 0, 7.65, 1.66, PI / 2); at(g, cyl(1.34, 1.34, 0.22, '#fffaf0', 56), 0, 7.65, 1.68, PI / 2);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; at(g, box(i % 3 ? 0.07 : 0.12, i % 3 ? 0.2 : 0.32, 0.04, '#33294f', 0.015), Math.sin(a) * 1.1, 7.65 + Math.cos(a) * 1.1, 1.8, 0, 0, -a); }
  at(g, box(2.3, 0.82, 0.16, tr, 0.06), 0, 5.62, 1.78);
};

// ------------------------------------------------------------ the town square
export const square = (logo: THREE.Texture) => {
  reseed(19);
  const s = G(), sky = G();
  at(s, ground(130, 120, '#8fce6f', ['#ffffff', '#4f8a3c'], 10), 0, -0.08, -20); cobbles(s, 13.7, 21, 6.5);
  const tw = G(); at(s, tw, 0, 0, -11.2); towerBody(tw);
  at(s, house({w: 4.8, floors: 2, wall: '#ffe3b8', trim: '#ffffff', accent: '#c9584a', shop: {name: 'BAKERY', bg: '#8a3f34', fg: '#ffe9c4', awn: ['#f0857d', '#fff4dc'], sub: 'FRESH EVERY DAY*'}, balcony: [1], plants: true}), -5.0, 0, -3.6, 0, PI / 2 - 0.35);
  at(s, house({w: 4.8, floors: 2, wall: '#a9dcc3', trim: '#ffffff', accent: '#3f8f9c', shop: {name: 'TOY SHOP', bg: '#2c6b78', fg: '#ffffff', awn: ['#4fb4c2', '#fff4dc']}, balcony: [1], plants: true}), 5.0, 0, -3.8, 0, -PI / 2 + 0.35);
  at(s, house({w: 4.8, floors: 3, wall: '#f7b5a0', trim: '#fff6ea', accent: '#5b3fa0', balcony: [1, 2], plants: true}), -5.7, 0, -9.8, 0, PI / 2 - 0.5); at(s, house({w: 4.8, floors: 3, wall: '#c9b6f2', trim: '#ffffff', accent: '#e07a3a', balcony: [1], plants: true}), 5.7, 0, -10, 0, -PI / 2 + 0.5);
  for (const x of [-5.4, 5.4]) at(s, mini(x < 0 ? 1 : 4, 4.6, 2), x, 0, -17.5); for (let i = 0; i < 9; i++) at(s, mini(i * 3 + 2, 4.8, 2 + (i % 2)), -22 + i * 5.5, 0, -25);
  for (const [x, z, k] of [[-3.0, -7.6, 0.75], [3.0, -7.8, 0.75], [-9, -13, 1.3], [9, -14, 1.3], [-3.2, -15.5, 1.1], [3.3, -15.8, 1.1]]) at(s, tree(k, '#57c04f', '#3fa648', true), x, 0, z);
  for (const [x, z] of [[-2.75, -0.9], [2.75, -1.1], [-2.6, -6.2], [2.6, -6.4]]) { at(s, cyl(0.06, 0.09, 2.9, '#3a3550', 12), x, 1.45, z); at(s, box(0.36, 0.46, 0.36, mat('#ffe3a0', {glow: 0.8}), 0.06), x, 3.1, z); at(s, cyl(0.05, 0.34, 0.22, '#3a3550', 4), x, 3.43, z, 0, PI / 4); at(s, cyl(0.16, 0.2, 0.14, '#3a3550', 14), x, 0.1, z); }
  at(s, bench(1.6), -2.5, 0, 1.2, 0, 1.2); at(s, bench(1.6), 2.6, 0, 1.0, 0, -1.2); for (const [x, z, c] of [[-2.75, 0.1, '#c8643c'], [2.8, -0.1, '#3f8f9c'], [-1.95, -9.0, '#c8643c'], [1.95, -9.0, '#c8643c']] as [number, number, string][]) at(s, plant(1.2, c), x, 0.04, z); at(s, scooter('#e8506a'), 3.0, 0, -5.0, 0, -0.5);
  const flags = ['#ff6b6b', '#ffd23f', '#4fb4c2', '#8a6fd8', '#57c04f'];
  for (const [z, y] of [[-0.95, 3.35], [-6.3, 4.4]]) { const X = z > -2 ? 2.75 : 3.6, p: V3[] = [[-X, y + 0.4, z], [0, y - 0.1, z], [X, y + 0.4, z]]; if (z > -2) continue; at(s, tube(p, 0.014, '#5a4a5c')); for (let i = 0; i < 17; i++) { const k = (i + 0.5) / 17, x = -X + k * 2 * X; at(s, extrude([[-0.15, 0], [0.15, 0], [0, -0.32]], 0.02, flags[i % 5], 0.01), x, y - 0.1 + ((x / X) ** 2) * 0.5, z); } }
  for (const [x, y, z, k] of [[-11, 17, -44, 2.4], [10, 20, -48, 2.7], [1, 27, -52, 2], [-19, 25, -55, 2.6], [19, 14, -50, 1.9]]) at(sky, cloud(k), x, y, z);
  const root = G(), clouds = bake(sky); root.add(bake(s), clouds);
  const hand = (l: number, w: number, z: number) => { const h = G(); at(root, h, 0, 7.65, -11.2 + z); at(h, box(w, l, 0.05, '#33294f', 0.02), 0, l / 2 - 0.12, 0); at(h, sph(w * 0.9, '#c9584a', 1, 1, 0.4)); return h; };
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.66), new THREE.MeshStandardMaterial({roughness: 0.7})); at(root, plate, 0, 5.62, -11.2 + 1.87);
  return {root, clouds, hour: hand(0.8, 0.14, 1.84), minute: hand(1.12, 0.1, 1.9), plate};
};

// ------------------------------------------------------------ the whole town from above
export const town = () => {
  reseed(77);
  const s = G(), sky = G();
  at(s, ground(260, 260, '#86c95f', ['#ffffff', '#4f8a3c'], 16), 0, -0.05, 0);
  const road = mat('#a39d9a', {rough: 0.98, coat: 0}), walk = mat('#eadcc2', {rough: 0.95, coat: 0});
  at(s, cyl(10.5, 10.5, 0.12, walk, 60), 0, 0.02, 0); for (let i = 0; i < 4; i++) at(s, tor(3 + i * 2.2, 0.09, mat('#d3bd98', {rough: 1, coat: 0})), 0, 0.06, 0, PI / 2);
  const tw = G(); at(s, tw, 0, 0, 0); towerBody(tw);
  for (let q = 0; q < 6; q++) { const a = (q / 6) * PI * 2 + PI / 2; at(s, box(70, 0.1, 3.6, road, 0.02), Math.cos(a) * 45, 0.03, Math.sin(a) * 45, 0, -a); }
  let n = 0;
  for (let ring = 0; ring < 6; ring++) { const r = 14.5 + ring * 8.2, m = Math.round(r * 0.86); for (let i = 0; i < m; i++) { const a = (i / m) * PI * 2, off = ((a - PI / 2 + PI * 4) % (PI / 3)) * r, gap = Math.min(off, (PI / 3) * r - off); n++; if (gap < 4.2) continue; const x = Math.cos(a) * r, z = Math.sin(a) * r; if ((n * 5) % 8 === 2) { at(s, tree(1.3, '#6cc95a', '#48ad4c', true), x, 0, z); continue; } at(s, mini(n * 3 + ring, 4.4, 1 + ((n * 7) % 3), 4), x, 0, z, 0, -a - PI / 2); } }
  for (let i = 0; i < 10; i++) { const a = i * 0.63 + 0.3; at(s, tree(0.95, '#57c04f', '#3fa648', true), Math.cos(a) * 8.7, 0, Math.sin(a) * 8.7); } for (let i = 0; i < 40; i++) at(s, sph(0.3, ['#ff6b6b', '#ffd23f', '#4fb4c2', '#ffffff'][i % 4]), (rnd() - 0.5) * 13, 0.35, 3 + rnd() * 4);
  for (const [x, y, z, k] of [[-40, 34, -95, 5], [26, 42, -100, 6], [64, 30, -90, 4.5]]) at(sky, cloud(k), x, y, z);
  const root = G(); root.add(bake(s), bake(sky));
  return {root};
};

// ------------------------------------------------------------ props
type C2 = CanvasRenderingContext2D;
const text = (g: C2, s: string, x: number, y: number, z0: number, c: string, max = 9999) => { let z = z0; do g.font = `800 ${z}px PoppinsXB, sans-serif`; while (g.measureText(s).width > max && (z -= 4) > 8); g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
export const calTex = (head: string, big: string, color = '#e23b34') => tex(640, 720, (g) => { g.fillStyle = '#fffdf6'; g.fillRect(0, 0, 640, 720); g.fillStyle = color; g.fillRect(0, 0, 640, 190); text(g, head, 320, 104, 104, '#fff', 560); text(g, big, 320, 440, 200, '#1f2430', 560); });
/** Wall calendar with pages that flip over the top: rotate pages[i].rotation.x from 0 to about -3. */
export const calendar = () => {
  const g = G(); at(g, box(2.3, 2.6, 0.12, '#f1e6cf', 0.05), 0, 0, -0.07);
  for (let i = 0; i < 7; i++) at(g, cyl(0.035, 0.035, 0.3, mat('#9aa0a8', {metal: 0.7, rough: 0.3}), 10), -0.9 + i * 0.3, 1.28, 0);
  const pages: THREE.Group[] = [];
  for (let i = 0; i < 2; i++) { const pv = G(), m = new THREE.Mesh(new THREE.PlaneGeometry(2.16, 2.43), new THREE.MeshStandardMaterial({side: THREE.DoubleSide, roughness: 0.9})); m.castShadow = true; at(pv, m, 0, -1.215, 0); at(g, pv, 0, 1.2, 0.05 - i * 0.012); pages.push(pv); }
  return {root: g, pages};
};
/** Rubber-stamp print, for example ILLEGAL. */
export const stampMark = (s: string, c = '#d3222f') => { const t = tex(900, 320, (g) => { g.fillStyle = 'rgba(255,253,246,.88)'; g.strokeStyle = c; g.lineWidth = 30; g.beginPath(); g.roundRect(24, 24, 852, 272, 40); g.fill(); g.stroke(); text(g, s, 450, 172, 210, c, 760); }); return new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.89), new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, fog: false})); };
/** Big word board on two posts. */
export const board = (a: string, b: string, bg: string, c1: string, c2: string, w = 4, h = 2.3) => {
  const g = G(), t = tex(1200, Math.round((1200 * h) / w), (x) => { const H = x.canvas.height; x.fillStyle = bg; x.fillRect(0, 0, 1200, H); x.strokeStyle = c1; x.lineWidth = 16; x.strokeRect(30, 30, 1140, H - 60); text(x, a, 600, H * (b ? 0.36 : 0.53), H * 0.46, c1, 1050); if (b) text(x, b, 600, H * 0.75, H * 0.3, c2, 1050); });
  at(g, box(w + 0.2, h + 0.2, 0.24, mat('#ffffff', {rough: 0.4}), 0.09), 0, 4.15, 0); const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({map: t, roughness: 0.6})); p.receiveShadow = true; at(g, p, 0, 4.15, 0.126);
  for (const x of [-w / 3, w / 3]) at(g, cyl(0.09, 0.09, 3.2, '#5a6068', 12), x, 1.6, -0.06);
  return g;
};
export const logoBoard = (logo: THREE.Texture) => { const g = G(); at(g, imgBoard(4.5, 2.15, logo, 0.2), 0, 4.75, 0); for (const x of [-1.5, 1.5]) at(g, cyl(0.09, 0.09, 3.8, '#5a6068', 12), x, 1.9, -0.08); return g; };
export const blackboard = (lines: [string, string][]) => { const g = G(), t = tex(1000, 700, (x) => { x.fillStyle = '#20594c'; x.fillRect(0, 0, 1000, 700); x.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 9; i++) x.fillRect(60 + i * 100, 80 + ((i * 97) % 400), 260, 40); lines.forEach(([s, c], i) => text(x, s, 500, 130 + i * (560 / lines.length), 120, c, 860)); }); at(g, box(3.2, 2.3, 0.14, '#a8693a', 0.05), 0, 2.35, 0); at(g, new THREE.Mesh(new THREE.PlaneGeometry(2.96, 2.07), new THREE.MeshStandardMaterial({map: t, roughness: 0.9})), 0, 2.35, 0.08); for (const x of [-1.2, 1.2]) at(g, box(0.12, 1.3, 0.12, '#8a5230', 0.03), x, 0.62, 0); at(g, box(2.4, 0.08, 0.24, '#a8693a', 0.02), 0, 1.2, 0.14); return g; };
export const podium = () => { const g = G(), gold = mat('#ffc93c', {metal: 0.6, rough: 0.25}); at(g, box(1.7, 1.25, 0.8, '#7d4b2e', 0.07), 0, 0.62, 0); at(g, box(1.95, 0.14, 1.0, '#a8693a', 0.04), 0, 1.3, 0); at(g, cyl(0.34, 0.34, 0.05, gold, 36), 0, 0.68, 0.42, PI / 2); at(g, sph(0.14, '#5b3fa0', 1, 1, 0.4), 0, 0.68, 0.45); for (const x of [-0.5, 0.5]) { at(g, tube([[x, 1.35, 0.2], [x * 0.9, 1.6, 0.26], [x * 0.75, 1.72, 0.1]], 0.025, '#2b2b33')); at(g, sph(0.085, '#2b2b33', 1, 1, 1.3), x * 0.72, 1.74, 0.04); } return g; };
export const pocketWatch = () => { const g = G(), gold = mat('#ffc93c', {metal: 0.7, rough: 0.22}); at(g, cyl(0.42, 0.42, 0.12, gold, 44), 0, 0, 0, PI / 2); at(g, cyl(0.35, 0.35, 0.14, '#fffaf0', 44), 0, 0, 0.005, PI / 2); for (let i = 0; i < 12; i++) at(g, box(0.025, 0.07, 0.02, '#33294f', 0.005), Math.sin(i * 0.5236) * 0.28, Math.cos(i * 0.5236) * 0.28, 0.08, 0, 0, -i * 0.5236); at(g, box(0.03, 0.24, 0.02, '#c9584a', 0.008), 0, 0.1, 0.09); at(g, box(0.035, 0.17, 0.02, '#33294f', 0.008), 0.07, 0, 0.09, 0, 0, -PI / 2); at(g, cyl(0.06, 0.06, 0.12, gold), 0, 0.47, 0); at(g, tor(0.09, 0.022, gold), 0, 0.58, 0); return g; };
export const croissant = () => { const g = G(), a = mat('#e09a45', {rough: 0.45}), b = mat('#c97c30', {rough: 0.5}); for (let i = 0; i < 9; i++) { const q = (i - 4) / 4, t = q * 1.15, r = 0.34 * (1 - q * q * 0.62); at(g, sph(1, i % 2 ? b : a, 0.17, r, r * 0.92), Math.sin(t) * 0.8, 0.32 + r * 0.1, 0.8 - Math.cos(t) * 0.8, 0, -t, 0); } at(g, cyl(0.95, 0.75, 0.08, '#ffffff', 48), 0, 0.02, 0.25); at(g, cyl(0.7, 0.7, 0.09, '#eef3f8', 48), 0, 0.025, 0.25); return g; };
export const deckChair = (c: string) => { const g = G(), w = mat('#b9783f', {rough: 0.8, coat: 0}); for (const x of [-0.5, 0.5]) { at(g, box(0.08, 0.08, 1.7, w, 0.02), x, 0.42, 0.1, 0.12); at(g, box(0.08, 1.3, 0.08, w, 0.02), x, 0.9, -0.75, -0.65); at(g, box(0.08, 0.45, 0.08, w, 0.02), x, 0.2, 0.75); } for (let i = 0; i < 6; i++) at(g, box(0.16, 0.04, 1.6, i % 2 ? '#ffffff' : c, 0.01), -0.4 + i * 0.16, 0.5, 0.1, 0.12); for (let i = 0; i < 6; i++) at(g, box(0.16, 1.25, 0.04, i % 2 ? '#ffffff' : c, 0.01), -0.4 + i * 0.16, 0.95, -0.68, -0.65); return g; };
export const qmark = () => { const t = tex(256, 256, (g) => { g.lineJoin = 'round'; g.font = '800 220px PoppinsXB'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = '#15110f'; g.lineWidth = 34; g.strokeText('?', 128, 138); g.fillStyle = '#FFD21F'; g.fillText('?', 128, 138); }); return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, fog: false})); };
export const rays = (a: string, b: string, r = 14, n = 14) => { const g = G(); for (let i = 0; i < n * 2; i++) { const s = new THREE.Shape(), q = PI / n; s.moveTo(0, 0); s.lineTo(Math.cos(i * q) * r, Math.sin(i * q) * r); s.lineTo(Math.cos((i + 1) * q) * r, Math.sin((i + 1) * q) * r); g.add(new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({color: i % 2 ? a : b, fog: false}))); } return g; };
export const smallSign = (s: string, sub?: string) => sign(1.9, 0.8, s, '#fff7df', '#c9584a', {border: '#c9584a', sub});
