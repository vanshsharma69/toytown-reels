// Hair, hats and clothes to put on a person: pass part(person, 'head') or part(person, 'torso').
import * as THREE from 'three';
import {at, box, cap, cyl, G, lathe, mat, sph, tor} from './kit';

const PI = Math.PI;
// hair and hats. Block heads: centre y 0.43, top 0.82. Round heads: centre y 0.58, top 1.16.
export const longHair = (h: THREE.Object3D, c: string, round = false) => {
  const m = mat(c, {rough: 0.5});
  if (round) { at(h, sph(0.62, m, 1.06, 1.1, 0.62), 0, 0.42, -0.3); for (const s of [-1, 1]) at(h, sph(0.2, m, 0.75, 2.3, 0.9), s * 0.62, 0.34, -0.04); } else {
    at(h, box(0.94, 1.02, 0.28, m, 0.11), 0, 0.18, -0.36); for (const s of [-1, 1]) at(h, box(0.15, 0.86, 0.34, m, 0.06), s * 0.46, 0.22, -0.12); at(h, box(0.9, 0.17, 0.12, m, 0.05), 0, 0.71, 0.37, 0.1);
  }
};
export const puffs = (h: THREE.Object3D, c: string, y = 0.86) => { const m = mat(c, {rough: 0.8}); for (const s of [-1, 1]) { at(h, sph(0.3, m), s * 0.5, y, -0.08); at(h, tor(0.16, 0.05, '#ff5d8f'), s * 0.39, y - 0.14, -0.06, PI / 2, 0, s * 0.6); for (let i = 0; i < 7; i++) at(h, sph(0.12, m), s * 0.5 + Math.cos(i) * 0.24, y + Math.sin(i * 1.3) * 0.2, -0.08 + Math.sin(i * 2.1) * 0.22); } };
export const beanie = (h: THREE.Object3D, c: string, c2: string, y = 0.86) => { const m = mat(c, {rough: 0.95, coat: 0}); at(h, sph(0.66, m, 1.04, 0.78, 0.98), 0, y - 0.02, -0.03); at(h, tor(0.62, 0.11, mat(c2, {rough: 0.95, coat: 0})), 0, y + 0.02, -0.02, PI / 2 - 0.1); at(h, sph(0.19, mat('#ffffff', {rough: 1, coat: 0})), 0, y + 0.58, -0.05); };
export const cowboy = (h: THREE.Object3D, c: string, band: string) => { const m = mat(c, {rough: 0.85, coat: 0}), b = G(); at(h, b, 0, 0.8, 0, -0.08); at(b, cyl(0.78, 0.74, 0.07, m, 40)); for (const s of [-1, 1]) at(b, sph(0.2, m, 0.55, 0.75, 2.5), s * 0.7, 0.07, 0, 0, 0, s * 0.5); at(b, cyl(0.39, 0.46, 0.46, m, 30), 0, 0.25, 0); at(b, cyl(0.475, 0.475, 0.1, band, 30), 0, 0.09, 0); for (const s of [-1, 1]) at(b, sph(0.2, m, 0.8, 0.5, 1.6), s * 0.16, 0.47, 0); };
export const chef = (h: THREE.Object3D, y = 1.06) => { const m = mat('#fffdf8', {rough: 0.9, coat: 0}); at(h, cyl(0.46, 0.44, 0.34, m, 30), 0, y, -0.02); for (let i = 0; i < 8; i++) at(h, sph(0.27, m), Math.cos(i * 0.785) * 0.32, y + 0.34, Math.sin(i * 0.785) * 0.32 - 0.02); at(h, sph(0.36, m), 0, y + 0.46, 0); };
export const crown = (h: THREE.Object3D) => { const m = mat('#f4bf38', {metal: 0.6, rough: 0.25}); at(h, cyl(0.5, 0.46, 0.2, m, 30), 0, 0.92, 0); for (let i = 0; i < 8; i++) { const a = i * 0.785, x = Math.cos(a) * 0.47, z = Math.sin(a) * 0.47; at(h, cyl(0.01, 0.11, 0.26, m, 4), x, 1.13, z); at(h, sph(0.055, ['#e8364f', '#2f9be8', '#3cc06c'][i % 3]), x, 1.29, z); at(h, sph(0.045, '#ffffff'), Math.cos(a + 0.39) * 0.5, 0.92, Math.sin(a + 0.39) * 0.5); } };
export const apron = (t: THREE.Object3D, c: string, round = true) => { if (round) { const a = lathe([[0.36, -0.12], [0.41, 0.1], [0.4, 0.28], [0.33, 0.5]], c); a.scale.z = 0.88; at(t, a); at(t, box(0.3, 0.16, 0.05, '#ffffff', 0.03), 0, 0.12, 0.355); } else { at(t, box(0.66, 0.9, 0.06, c, 0.04), 0, 0.28, 0.25); at(t, box(0.36, 0.2, 0.05, '#ffffff', 0.03), 0, 0.2, 0.29); } };
export const scarf = (t: THREE.Object3D, a: string, b: string, y = 0.7) => { for (let i = 0; i < 3; i++) at(t, tor(0.28 - i * 0.015, 0.085, mat(i % 2 ? b : a, {rough: 1, coat: 0})), 0, y + i * 0.05, 0.01, PI / 2); for (let i = 0; i < 4; i++) at(t, box(0.18, 0.13, 0.08, mat(i % 2 ? b : a, {rough: 1, coat: 0}), 0.03), 0.17, y - 0.1 - i * 0.12, 0.35, -0.08); };
export const glass = (r: number, a = 0.14) => { const m = new THREE.MeshPhysicalMaterial({color: '#dff4ff', transparent: true, opacity: a, roughness: 0.03, clearcoat: 1, depthWrite: false}), s = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), m); s.renderOrder = 5; return s; };
export const topHat = (h: THREE.Object3D, c: string, band: string, y = 0.84) => { const m = mat(c, {rough: 0.5}); at(h, cyl(0.64, 0.64, 0.06, m, 40), 0, y, 0); at(h, cyl(0.44, 0.4, 0.62, m, 36), 0, y + 0.33, 0); at(h, cyl(0.415, 0.415, 0.13, band, 36), 0, y + 0.1, 0); };
export const sash = (t: THREE.Object3D, c: string, gold = '#ffc93c') => { const s = G(); at(t, s, 0, 0.42, 0.02, 0, 0, 0.72); at(s, box(0.2, 1.0, 0.78, c, 0.05)); at(t, cyl(0.13, 0.13, 0.07, mat(gold, {metal: 0.6, rough: 0.25})), 0.22, 0.3, 0.4, PI / 2); };
