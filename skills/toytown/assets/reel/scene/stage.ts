// Stage of the reel: actors, props, and the shot list timed to the voice-over (vo.json). Pure function of time: no Math.random(), Date or kept state.
// The example is "The Town That Banned Mondays". Keep the helpers, rewrite the people, props and `shots`.
import * as THREE from 'three';
import vo from './vo.json';
import {CAST, G, Mood, Person, V3, at, box, cap, cyl, faceTex, mat, part, person, phone, reach, setLook, sph, teaGlass, tor} from './kit';
import {apron, chef, longHair, puffs as hairPuffs, sash, topHat} from './dress';
import {Cam, DAY, Light} from './renderer';
import {O, blackboard, board, calTex, calendar, croissant, dayTex, deckChair, logoBoard, pocketWatch, podium, qmark, rays, smallSign, square, stampMark, town} from './sets';

const PI = Math.PI;
export const FPS = 30;
export const END = 30;
export const DURATION = Math.round(END * FPS);
export const OUTRO = 26.5;

// ---------- maths
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const m3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const io = (k: number) => { const x = cl(k); return x * x * x * (x * (x * 6 - 15) + 10); };
const out = (k: number) => 1 - (1 - cl(k)) ** 3;
const back = (k: number) => { const x = cl(k) - 1; return 1 + 2.4 * x * x * x + 1.4 * x * x; };
const on = (t: number, t0: number, d = 0.28) => cl((t - t0) / d);
const pop = (t: number, t0: number, d = 0.32) => (t < t0 ? 0 : back(on(t, t0, d)));
const hopAt = (t: number, t0: number, h = 0.35, d = 0.34) => (t > t0 && t < t0 + d ? Math.sin(((t - t0) / d) * PI) * h : 0);

// ---------- actors
export type Act = {
  p: V3; ry?: number; s?: number; sq?: number; mood?: Mood; look?: [number, number]; talk?: boolean; head?: V3; lean?: number; hop?: number; walk?: number; stub?: number;
  R?: V3; Rp?: V3; L?: V3; Lp?: V3; ear?: 0 | 1; tR?: boolean; tL?: boolean; hold?: {o: THREE.Object3D; p: V3; r?: V3; s?: number};
};
class Actor {
  root: THREE.Group; ear: THREE.Object3D; thumbs: Record<'R' | 'L', THREE.Mesh>; seed: number;
  constructor(public who: Person, seed: number) {
    this.root = person(who); this.seed = seed; this.ear = phone(undefined, '#3a3550');
    at(part(this.root, 'head'), this.ear, -0.56, 0.33, 0.1, 0.12, -PI / 2, 0.12);
    const th = () => { const x = box(0.11, 0.24, 0.12, who.skin, 0.05); this.root.getObjectByName('torso')!.add(x); return x; };
    this.thumbs = {R: th(), L: th()};
  }
  act(a: Act, t: number, frame: number) {
    const r = this.root, g = (n: string) => r.getObjectByName(n)!;
    r.visible = true; r.position.set(...a.p); r.rotation.set(0, a.ry ?? 0, 0);
    const s = (a.s ?? 1) * (this.who.height ?? 1), q = a.sq ?? 1; r.scale.set(s / Math.sqrt(q), s * q, s / Math.sqrt(q));
    const br = Math.sin(t * 2.6 + this.seed) * 0.012, w = a.walk;
    r.children[0].position.y = (a.hop ?? 0) + (w === undefined ? 0 : Math.abs(Math.sin(w)) * 0.07);
    g('legR').rotation.x = w === undefined ? 0 : Math.sin(w) * 0.62; g('legL').rotation.x = w === undefined ? 0 : -Math.sin(w) * 0.62;
    g('legRK').rotation.x = w === undefined ? 0 : Math.max(0, -Math.cos(w)) * 0.5; g('legLK').rotation.x = w === undefined ? 0 : Math.max(0, Math.cos(w)) * 0.5;
    const to = g('torso'); to.rotation.set(a.lean ?? 0, 0, 0); to.scale.set(1, 1 + br, 1);
    const [hx, hy, hz] = a.head ?? [0, 0, 0], lvl = a.talk ? vo.mouth[Math.min(frame, vo.mouth.length - 1)] : 0;
    g('head').rotation.set(hx + Math.sin(t * 1.9 + this.seed) * 0.015 - lvl * 0.03, hy, hz + Math.sin(t * 1.5 + this.seed * 2) * 0.015);
    for (const sd of ['R', 'L'] as const) {
      const tg = a[sd], pole = a[`${sd}p` as 'Rp' | 'Lp'], sg = sd === 'R' ? -1 : 1;
      if (tg) reach(r, sd, tg, pole ?? [sg, -0.5, 0]);
      else { const sw = w === undefined ? 0 : Math.sin(w) * -sg * 0.55; g('arm' + sd).rotation.set(sw, 0, sg * (0.1 + br)); g('arm' + sd + 'E').rotation.set(-0.14 - Math.abs(sw) * 0.4, 0, 0); }
      const tb = this.thumbs[sd]; tb.visible = !!(sd === 'R' ? a.tR : a.tL) && !!tg; if (tb.visible) tb.position.set(tg![0], tg![1] + 0.16, tg![2] + 0.02);
    }
    this.ear.visible = !!a.ear;
    const bl = (t + this.seed * 0.73) % 2.7 < 0.1, f = g('face') as THREE.Mesh;
    (f.material as THREE.MeshStandardMaterial).map = faceTex(this.who, a.mood ?? this.who.mood, lvl, bl, a.look ?? [0, 0], Math.round((a.stub ?? 0) * 4) / 4);
    if (a.hold) { const o = a.hold.o; o.visible = true; if (o.parent !== to) to.add(o); o.position.set(...a.hold.p); o.rotation.set(...(a.hold.r ?? [0, 0, 0])); o.scale.setScalar(a.hold.s ?? 1); }
  }
}

export type Shot = {a: number; set: keyof typeof O; cam: (u: number, t: number, k: number) => Cam; run: (t: number, u: number, k: number) => void; light?: (t: number, u: number) => Partial<Light>};
const NIGHT: Partial<Light> = {sky: ['#131a4a', '#2b2f78', '#7a5aa8'], fogColor: '#3c3a7a', sun: '#a9b8ff', sunI: 1.5, hemi: ['#6f7fe0', '#5a4a8a', 0.95], env: 0.2, bloom: 0.25, bloomFrom: 0.95};
const HIGH: Partial<Light> = {fog: [130, 330], span: 40, focus: [0, 0, 0], exp: 0.82};

export const createStage = (logoT: THREE.Texture) => {
  setLook('plastic');
  const root = G(), sets: Partial<Record<keyof typeof O, {root: THREE.Group; [k: string]: unknown}>> = {}, dyn: THREE.Object3D[] = [];
  const build = {square: () => square(logoT), town};
  const getSet = (n: keyof typeof O) => { if (!sets[n]) { const s = build[n](); s.root.position.x = O[n]; root.add(s.root); sets[n] = s; } return sets[n]!; };
  const D = <T extends THREE.Object3D>(o: T) => { o.visible = false; root.add(o); dyn.push(o); return o; };
  // people: the three of the story, and townsfolk
  const mk = (p: Person, s: number, dress?: (head: THREE.Object3D, torso: THREE.Object3D) => void) => { const a = new Actor(p, s); dress?.(part(a.root, 'head'), part(a.root, 'torso')); D(a.root); return a; };
  const folk = (skin: string, hair: string, hairStyle: Person['hairStyle'], top: string, pants: string, o: Partial<Person> = {}): Person => ({skin, hair, hairStyle, top, pants, shoe: '#f4f1ea', mood: 'smile', ...o});
  const C = {
    leo: mk(CAST.leo, 1), mayor: mk(CAST.mayor, 2.3, (h, t) => { topHat(h, '#33294f', '#ffc93c'); sash(t, '#e8506a'); }), baker: mk(CAST.baker, 3.1, (h, t) => { longHair(h, '#23140f'); chef(h, 0.98); apron(t, '#f7a8a0', false); }),
    f1: mk(folk('#f2c5a0', '#e2a13c', 'none', '#ff8fb1', '#4a5a9a', {top2: '#ffffff', pattern: 'flower'}), 4.4, (h) => { const c = '#e2a13c'; at(h, box(0.92, 0.27, 0.86, c, 0.11), 0, 0.8, 0); longHair(h, c); }),
    f2: mk(folk('#7d4a30', '#1c110d', 'none', '#ffd23f', '#3f8f7a'), 5.2, (h) => { at(h, box(0.92, 0.27, 0.86, mat('#1c110d', {rough: 0.8}), 0.11), 0, 0.8, 0); hairPuffs(h, '#1c110d', 0.98); }),
    f3: mk(folk('#d99a6c', '#2a1c16', 'slick', '#4f8fe0', '#33294f', {glasses: 'clear', top2: '#ffffff', pattern: 'stripe'}), 6),
    f4: mk(folk('#e8b08a', '#dcdad2', 'bald', '#e07a3a', '#5a6a4a', {mustache: '#dcdad2', vest: '#3f8f5a', glasses: 'clear', mood: 'kind'}), 7),
    f5: mk(folk('#a86c48', '#3a2018', 'messy', '#e8506a', '#f1ead8', {top2: '#ffe36b', pattern: 'check'}), 8), f6: mk(folk('#f0c8a8', '#b5482a', 'side', '#57b86a', '#4a4660', {belly: 0.1, mustache: '#b5482a'}), 9),
  };
  // props
  const cal = calendar(); D(cal.root);
  const T1 = {sun: calTex('SUNDAY', '7', '#3f8f9c'), mon: calTex('MONDAY', '8'), second: calTex('2ND', 'SUNDAY', '#5b3fa0'), tue: calTex('TUESDAY', '9', '#e07a3a')};
  /** Show pages a (front) and b (behind), flip the front one over at time t0. */
  const pages = (a: THREE.Texture, b: THREE.Texture, t: number, t0: number) => cal.pages.forEach((p, i) => { const m = (p.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial, x = i ? b : a; if (m.map !== x) { m.map = x; m.needsUpdate = true; } const k = i ? 0 : io(on(t, t0, 0.3)); p.visible = k < 1; p.rotation.x = -k * PI * 0.97; });
  const illegal = D(stampMark('ILLEGAL')), noMon = D(board('NO MONDAYS', 'BY ORDER OF THE MAYOR', '#c9303c', '#ffffff', '#ffd54a', 3.8, 2.1)), law = D(board('NEW LAW', 'NO. 2', '#5b3fa0', '#ffd54a', '#ffffff', 3.6, 2.1));
  const math = D(blackboard([['SUN  →  TUE', '#ffffff'], ['MON = ???', '#ffd54a'], ['BREAD = 0', '#ff9a8a']])), pod = D(podium()), watch = D(pocketWatch()), crois = D(croissant()), cup = D(teaGlass(1.6));
  const hoard = D(logoBoard(logoT)), soon = D(smallSign('OPENS SOON', 'SINCE 1987')), chairs = ['#4fb4c2', '#e8506a', '#ffb13b'].map((c) => D(deckChair(c)));
  const loose = D(box(0.1, 1.12, 0.05, '#33294f', 0.02)), qs = [0, 1, 2].map(() => D(qmark())), ray = D(rays('#ffc62e', '#ff9d2e')), ray2 = D(rays('#8a6fd8', '#6f54c4'));
  const ladder = D(G()); for (const x of [-0.45, 0.45]) at(ladder, box(0.1, 6.4, 0.1, '#b9783f', 0.02), x, 3.2, 0); for (let i = 0; i < 15; i++) at(ladder, box(0.9, 0.08, 0.08, '#b9783f', 0.02), 0, 0.4 + i * 0.42, 0);
  const plank = D(G()); at(plank, box(4.4, 0.14, 0.9, '#b9783f', 0.04)); for (const x of [-1.9, 1.9]) at(plank, cyl(0.03, 0.03, 5, '#7a6a5c', 8), x, 2.5, -0.2);
  const zz = [0, 1, 2].map((i) => { const g = D(G()), m = mat('#ffffff', {glow: 0.5}); for (const y of [0.16, -0.16]) at(g, cap(0.035, 0.24, m), 0, y, 0, 0, 0, PI / 2); at(g, cap(0.035, 0.38, m), 0, 0, 0, 0, 0, -0.75); g.name = 'z' + i; return g; });
  const dayT = {SUNDAY: dayTex('SUNDAY', '#3f8f9c'), MONDAY: dayTex('MONDAY', '#c9303c'), TUESDAY: dayTex('TUESDAY', '#e07a3a'), SUNDAY2: dayTex('2ND SUNDAY')};
  const arcs = [0, 1, 2].map((i) => { const a = D(tor(0.2 + i * 0.17, 0.035, mat('#ffcf1a', {glow: 0.6}), 1.25)); a.castShadow = false; return a; });
  const ring = (x: number, y: number, z: number, t: number, s = 1, side = 1) => arcs.forEach((a, i) => { const k = (t * 2.2 - i * 0.22) % 1; a.visible = k < 0.75; a.position.set(x, y, z); a.rotation.set(0, side < 0 ? PI : 0, -0.62); a.scale.setScalar(s * (0.9 + 0.12 * Math.sin(t * 40))); });
  const puffM = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 1, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.25}), puffs = Array.from({length: 9}, () => { const s = sph(0.3, puffM); s.castShadow = false; return D(s); });
  const puff = (x: number, y: number, z: number, t: number, t0: number, s = 1) => { const k = (t - t0) / 0.42; if (k < 0 || k > 1) return; puffs.forEach((p, i) => { const a = (i / 9) * PI * 2; p.visible = true; p.position.set(x + Math.cos(a) * out(k) * 0.95 * s, y + (i % 3) * 0.12 * s + k * 0.2, z + Math.sin(a) * out(k) * 0.6 * s); p.scale.setScalar(s * (1 - k) * (0.8 + (i % 3) * 0.25)); }); };
  const conf = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.16, 0.02), new THREE.MeshStandardMaterial({roughness: 0.5}), 90); conf.frustumCulled = false; conf.castShadow = true; D(conf); const cc = ['#ff4f5e', '#ffd23f', '#3aa0e8', '#4fc46a', '#ffffff', '#b06be0']; for (let i = 0; i < 90; i++) conf.setColorAt(i, new THREE.Color(cc[i % 6]));
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S1 = new THREE.Vector3();
  const confetti = (x: number, y: number, z: number, t: number, t0: number) => { const u = t - t0; conf.visible = u > 0 && u < 3; if (!conf.visible) return; for (let i = 0; i < 90; i++) { const a = i * 2.399, v = 1.4 + ((i * 17) % 23) / 9, up = 3.6 + ((i * 29) % 31) / 9; const sd = i % 2 ? 1 : -1; V.set(x + sd * (1.95 + Math.abs(Math.cos(a)) * v * u * 0.45), Math.max(0.03, y + up * u - 4.2 * u * u), z + Math.sin(a) * v * u * 0.55); Q.setFromEuler(E.set(u * 7 + i, u * 5 + i * 2, i)); conf.setMatrixAt(i, M4.compose(V, Q, S1.setScalar(cl(u * 9)))); } conf.instanceMatrix.needsUpdate = true; };
  let T = 0, F = 0, ox = 0;
  const act = (who: keyof typeof C, a: Act) => C[who].act({...a, p: [a.p[0] + ox, a.p[1], a.p[2]]}, T, F);
  const put = (o: THREE.Object3D, x: number, y: number, z: number, s: number | V3 = 1, r: V3 = [0, 0, 0]) => { o.visible = typeof s === 'number' ? s > 0.001 : true; if (o.parent !== root) root.add(o); o.position.set(x + ox, y, z); o.rotation.set(...r); if (typeof s === 'number') o.scale.setScalar(Math.max(s, 0.0001)); else o.scale.set(...s); };
  const EAR: V3 = [-0.72, 1.14, 0.1], EP: V3 = [-1, -0.35, 0.55];
  const mc = (a: Cam, b: Cam, k: number): Cam => ({p: m3(a.p, b.p, k), l: m3(a.l, b.l, k), fov: mix(a.fov, b.fov, k), roll: mix(a.roll ?? 0, b.roll ?? 0, k)});
  const c = (p: V3, l: V3, fov = 43, roll = 0): Cam => ({p, l, fov, roll});
  /** Tower clock: hours as a number (0-24), and the word on the plate. Set on every shot, so nothing is left over. */
  const clock = (h: number, d: keyof typeof dayT, broken = false) => { const s = getSet('square') as unknown as {hour: THREE.Object3D; minute: THREE.Object3D; plate: THREE.Mesh}; s.hour.rotation.z = -(h / 12) * PI * 2; s.minute.rotation.z = -(h % 1) * PI * 2; s.minute.visible = !broken; const m = s.plate.material as THREE.MeshStandardMaterial; if (m.map !== dayT[d]) { m.map = dayT[d]; m.needsUpdate = true; } };
  const slam = (o: THREE.Object3D, x: number, z: number, t: number, t0: number) => { const k = cl((t - t0 + 0.2) / 0.2), q = t - t0; put(o, x, mix(9, 0, k * k), z, 1, [q > 0 ? Math.exp(-q * 7) * Math.sin(q * 30) * 0.09 : 0, 0, 0]); puff(x, 0.2, z + 0.4, t, t0, 2); };
  const FOLK: (keyof typeof C)[] = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'];
  /** Two free hands in the air. */
  const cheer = (t: number, i = 0): Partial<Act> => ({R: [-0.75, 1.35 + Math.sin(t * 13 + i) * 0.12, 0.15], Rp: [-1, 0, 0], L: [0.75, 1.35 + Math.cos(t * 13 + i) * 0.12, 0.15], Lp: [1, 0, 0]});

  const shots: Shot[] = [
    // 1 "In this town," - fall out of the sky towards the clock tower
    {a: 0, set: 'town', light: () => HIGH, cam: (u) => mc(c([16, 62, 60], [0, 2, 0], 42), c([2.5, 15, 25], [0, 6.2, 0], 43), out(u / 1.2)), run: () => undefined},
    // 2 "Mondays are illegal." - the calendar gets stamped
    {a: 0.95, set: 'square', cam: (u, t, k) => c([0.1, 2.15, 7.9 - k * 0.5], [0.05, 2.75, 0], 43), run: (t) => { clock(10, 'SUNDAY'); put(cal.root, 0.55, 3.75, -0.5, 1.15 * (0.6 + 0.4 * pop(t, 0.95, 0.25)), [0, -0.08, 0]); pages(T1.mon, T1.tue, t, 99); const k = on(t, 1.36, 0.12); put(illegal, 0.55, 3.45, 0.1 + (1 - k) * 3, k > 0 ? 1 + (1 - k) * 1.4 : 0, [0, -0.08, 0.22]); act('leo', {p: [-0.95, 0, 0.7], ry: 0.25, mood: t > 1.48 ? 'grin' : 'smile', talk: true, look: [0.5, -0.3], R: [-0.75, 0.5, 0.35], L: m3([0.6, 0.5, 0.4], [0.85, 1.15, 0.35], out(on(t, 1.0, 0.25))), Lp: [1, -0.6, 0], hop: hopAt(t, 1.5, 0.2)}); }},
    // 3 "Every Sunday night, we push the clock" - up on the tower, at night
    {a: 2.09, set: 'square', light: () => ({...NIGHT, focus: [0, 7, -9]}), cam: (u, t, k) => mc(c([2.6, 5.6, 0.6], [0, 7.2, -9.5], 42), c([1.0, 7.3, -2.6 - k * 0.3], [0, 7.45, -9.5], 43), io(u / 1.2)), run: (t) => { const p = io((t - 2.9) / 0.9); clock(11.5 + p * 0.35, 'SUNDAY'); put(plank, 0, 5.95, -8.75); const ph = Math.sin(t * 13) * 0.05; act('leo', {p: [-0.95 + p * 0.2, 6.02, -8.75], ry: 1.15, lean: 0.28 + ph, mood: 'annoyed', talk: true, walk: t > 2.9 ? t * 8 : undefined, R: [-0.35, 1.0, 0.7], L: [0.35, 1.05, 0.72]}); act('mayor', {p: [1.35, 6.02, -8.75], ry: -0.9, mood: 'confident', R: [-0.7, 1.25 + ph * 2, 0.3], Rp: [-1, 0, 0], head: [0, 0.1, 0.06]}); }},
    // 4 "straight to Tuesday." - the hands race, night turns into day
    {a: 3.71, set: 'square', light: (t) => (t > 4.05 ? {focus: [0, 7, -9], exp: 0.78} : {...NIGHT, focus: [0, 7, -9]}), cam: (u, t, k) => c([0, 7.0, -3.4 - k * 0.9], [0, 6.95, -9.5], 43, Math.sin(u * 30) * 0.008), run: (t, u) => { clock(12 + io(u / 0.75) * 24.02, t < 3.88 ? 'SUNDAY' : t < 4.05 ? 'MONDAY' : 'TUESDAY'); confetti(0, 5.6, -8.6, t, 4.1); }},
    // 5 "No Mondays!" - the mayor at his podium, the board slams down behind him
    {a: 4.62, set: 'square', cam: (u, t, k) => c([0.2, 1.35, 8.1 - k * 0.7], [0, 2.75, 0], 44, -0.02 + k * 0.03), run: (t) => { clock(10, 'TUESDAY'); slam(noMon, 0, -1.7, t, 5.05); put(pod, 0, 0, 1.0); const b = Math.abs(Math.sin(t * 9)); act('mayor', {p: [0, 0.45, 0], mood: 'confident', talk: true, R: [-0.62, 1.2 + b * 0.18, 0.4], Rp: [-1, -0.2, 0], L: [0.6, 0.75, 0.5], Lp: [1, -0.5, 0], hop: hopAt(t, 5.05, 0.2), head: [-0.05, 0, 0.04]}); }},
    // 6 "Not on my watch!" - his watch, right into the lens
    {a: 6.42, set: 'square', cam: (u, t, k) => c([0.1, 2.1, 4.9 - k * 0.5], [0.05, 2.15, 0], 42, 0.03), run: (t, u) => { clock(10, 'TUESDAY'); put(ray2, 0, 2.2, -2.6, 1, [0, 0, t * 0.4]); const e = back(u / 0.35), y = mix(0.4, 0.98, e); act('mayor', {p: [0.25, 0, 0], ry: -0.08, mood: 'confident', talk: true, look: [-0.4, 0], head: [0, -0.1, 0.07], R: [-0.75, y, 0.5], Rp: [-1, -0.5, 0], L: [0.66, 0.35, 0.3], Lp: [1, 0, -0.5]}); put(watch, -0.62, 2.28 + Math.sin(t * 3) * 0.02, 0.95, 1.25 * e, [0, 0.1, Math.sin(t * 5) * 0.12]); }},
    // 7 "It was perfect." - the whole town dances
    {a: 7.7, set: 'square', cam: (u, t, k) => c([-1.2 + k * 1.2, 3.1, 10.2 - k * 1.0], [0, 2.6, -1.5], 44), run: (t) => { clock(12, 'TUESDAY'); ([['leo', -0.95, 1.4], ['f1', 0.95, 1.1], ['f2', -1.8, -0.8], ['f3', 0.1, -0.9], ['f5', 1.9, -1.0], ['f4', -1.0, -3.0], ['f6', 1.1, -3.1]] as [keyof typeof C, number, number][]).forEach(([n, x, z], i) => act(n, {p: [x, 0, z], ry: Math.sin(t * 6 + i) * 0.5, mood: 'grin', talk: n === 'leo', hop: Math.abs(Math.sin(t * 8 + i * 0.8)) * 0.28, head: [0, 0, Math.sin(t * 8 + i) * 0.12], ...cheer(t, i)})); confetti(0, 4.5, 0.4, t, 7.75); }},
    // 8 "Until the baker did the math." - chalk and bad news
    {a: 8.95, set: 'square', cam: (u, t, k) => c([0.1, 2.0, 8.4 - k * 0.7], [0.05, 2.45, 0], 43), run: (t) => { clock(13, 'TUESDAY'); put(math, -0.4, 0.85, -1.0, 1, [0, 0.06, 0]); const tu = io(on(t, 9.75, 0.35)); act('baker', {p: [1.15, 0, 0.35], ry: mix(PI + 0.7, -0.25, tu), mood: 'annoyed', L: tu > 0.5 ? [0.62, 0.3, 0.3] : [0.2, 1.3 + Math.sin(t * 20) * 0.05, 0.6], R: tu > 0.5 ? [-0.75, 1.0, 0.45] : [-0.5, 0.4, 0.3], hop: hopAt(t, 10.05, 0.12)}); }},
    // 9 "Nobody bakes on Monday."
    {a: 10.38, set: 'square', cam: (u, t, k) => c([-0.1, 2.1, 5.0 - k * 0.5], [0.1, 2.2, 0], 42, -0.02), run: (t) => { clock(13, 'TUESDAY'); act('baker', {p: [0.1, 0, 0], ry: -0.05, mood: 'annoyed', talk: true, R: [-0.5, 0.62, 0.45], Rp: [-1, -0.4, 0], L: [0.72, 0.95 + Math.sin(t * 9) * 0.1, 0.5], Lp: [1, -0.5, 0], head: [0, Math.sin(t * 4) * 0.12, 0.04]}); }},
    // 10 "So what do we eat on Tuesday?" - nobody has an answer
    {a: 12.37, set: 'square', cam: (u, t, k) => c([0.1, 2.0, 9.2 - k * 0.6], [0, 2.6, 0], 43), run: (t) => { clock(13, 'TUESDAY'); act('baker', {p: [0, 0, 0.8], mood: 'annoyed', talk: true, ry: Math.sin(t * 3) * 0.3, R: [-0.82, 0.75, 0.5], Rp: [-1, -0.8, 0], L: [0.82, 0.75, 0.5], Lp: [1, -0.8, 0]}); act('mayor', {p: [1.2, 0, -0.5], ry: -0.35, mood: t > 13.1 ? 'awkward' : 'confident', look: [-0.6, 0], R: [-0.5, 0.4, 0.4], L: [0.5, 0.4, 0.4]}); act('leo', {p: [-1.2, 0, -0.5], ry: 0.35, mood: 'awkward', look: [0.6, 0], R: t > 13.1 ? [-0.35, 1.45, 0.3] : [-0.6, 0.4, 0.3], Rp: [-1, 0, 0.3]}); qs.forEach((q, i) => put(q, [-1.35, 1.35, 0][i], [3.35, 3.95, 4.1][i] + Math.sin(t * 5 + i) * 0.07, [0.2, 0.2, 0.4][i], pop(t, 12.95 + i * 0.22) * [0.7, 0.75, 0.9][i], [0, 0, [0.2, -0.2, 0.06][i]])); }},
    // 11 "Good question."
    {a: 14.35, set: 'square', cam: (u, t, k) => c([0.1, 2.1, 4.6 - k * 0.35], [0, 2.1, 0], 41, 0.02), run: (t) => { clock(14, 'TUESDAY'); act('leo', {p: [0, 0, 0], mood: 'awkward', talk: true, look: [Math.sin(t * 5) * 0.8, 0.1], head: [0.04, Math.sin(t * 5) * 0.15, 0.08], R: [-0.3, 1.5, 0.2], Rp: [-1, 0.1, 0.3], L: [0.6, 0.4, 0.4]}); }},
    // 12 "One croissant."
    {a: 15.42, set: 'square', cam: (u, t, k) => c([0.1, 2.5 - k * 0.2, 4.3 - k * 0.6], [0, 1.95, 0.3], 41), run: (t, u) => { put(ray, 0, 2.0, -2.2, 1, [0, 0, t * 0.5]); put(crois, 0, 1.55 + Math.sin(t * 3) * 0.03, 0, 1.15 * back(u / 0.35), [0.35, Math.sin(t * 1.6) * 0.5, 0]); }},
    // 13 "Four hundred people." - the queue, all the way to the tower
    {a: 16.46, set: 'square', cam: (u) => mc(c([0.5, 1.9, 6.8], [0, 2.1, 0], 43), c([-0.9, 6.2, 8.6], [0.15, 1.2, -3.6], 46), io(u / 0.95)), run: (t) => { clock(15, 'TUESDAY'); put(crois, 0, 0.95, 2.6, 0.62, [0.1, t * 0.8, 0]); ['leo', ...FOLK, 'baker'].forEach((n, i) => act(n as keyof typeof C, {p: [[0, 0.9, -0.7, 0.8, -0.8, 0.7, -0.6, 0.5][i], 0, 0.6 - i * 1.55], ry: -0.06 * (i % 2 ? 1 : -1), mood: i % 3 === 1 ? 'surprised' : 'annoyed', talk: n === 'leo', look: [0, 0.5], hop: Math.abs(Math.sin((t + i * 0.17) * 6)) * 0.07, R: [-0.45, 0.5, 0.45], L: i % 2 ? [0.75, 1.2, 0.3] : [0.45, 0.5, 0.45], Lp: [1, -0.4, 0]})); }},
    // 14 "So the mayor made a new law."
    {a: 17.65, set: 'square', cam: (u, t, k) => c([-0.2, 1.7, 8.5 - k * 0.5], [0, 2.85, 0], 43), run: (t) => { clock(16, 'TUESDAY'); slam(law, 0, -1.6, t, 18.42); act('mayor', {p: [0.85, 0, 0.6], ry: -0.25, mood: t > 18.42 ? 'confident' : 'awkward', hop: hopAt(t, 18.45, 0.25), R: m3([-0.5, 0.4, 0.4], [-0.75, 1.3, 0.2], out(on(t, 18.4, 0.25))), Rp: [-1, 0, 0], L: [0.6, 0.4, 0.3]}); act('leo', {p: [-0.95, 0, 0.8], ry: 0.35, mood: t > 18.42 ? 'surprised' : 'smile', talk: true, look: [0.6, -0.2], hop: hopAt(t, 18.45, 0.3)}); }},
    // 15 "Fine!" - he gives in, under the eyes of the town
    {a: 18.8, set: 'square', cam: (u, t, k) => c([0.1, 1.95, 5.2 - k * 0.7], [0, 2.3, 0], 42, 0.02), run: (t) => { clock(16, 'TUESDAY'); const s = Math.max(0, Math.sin((t - 18.86) * 5)) * 0.2; act('mayor', {p: [0, 0, 0.2], mood: 'annoyed', talk: t < 19.6, hop: hopAt(t, 18.9, 0.16), head: [0.06, t > 19.6 ? Math.sin(t * 6) * 0.18 : 0, 0], look: [t > 19.6 ? Math.sin(t * 6) : 0, 0], R: [-0.8, 0.8 + s, 0.45], Rp: [-1, -0.6, 0], L: [0.8, 0.8 + s, 0.45], Lp: [1, -0.6, 0]}); (['f1', 'f4', 'f3', 'f2'] as const).forEach((n, i) => act(n, {p: [[-1.75, -0.75, 0.75, 1.75][i], 0, -2.6 - (i % 2) * 0.4], mood: 'annoyed', look: [[0.6, 0.3, -0.3, -0.6][i], 0], R: [-0.3, 0.52, 0.42], L: [0.3, 0.52, 0.42]})); }},
    // 16 "Monday is back."
    {a: 20.45, set: 'square', cam: (u, t, k) => c([0, 2.1, 8.6 - k * 0.6], [0, 2.95, 0], 43), run: (t) => { clock(9, 'MONDAY'); const k = pop(t, 20.5, 0.35); put(cal.root, 0, 4.25, -0.7, 1.1 * k, [0, 0, Math.sin(t * 9) * 0.03]); pages(T1.mon, T1.tue, t, 99); puff(0, 4.0, 0, t, 20.5, 2); (['f5', 'mayor', 'f1'] as const).forEach((n, i) => act(n, {p: [[-1.3, 0, 1.3][i], 0, [0.2, 1.0, 0.2][i]], ry: [0.2, 0, -0.2][i], mood: n === 'mayor' ? 'annoyed' : t > 21.1 ? 'surprised' : 'smile', talk: n === 'mayor', hop: n === 'mayor' ? 0 : hopAt(t, 21.1, 0.3), ...(n === 'mayor' ? {R: [-0.72, 1.2, 0.25] as V3, Rp: [-1, 0, 0] as V3, L: [0.5, 0.4, 0.4] as V3} : {R: [-0.5, 1.4, 0.15] as V3, Rp: [-1, 0.2, 0.3] as V3, L: [0.5, 1.4, 0.15] as V3, Lp: [1, 0.2, 0.3] as V3})})); }},
    // 17 "But we call it Second Sunday!" - flip
    {a: 22.22, set: 'square', cam: (u, t, k) => c([0.1, 2.05, 7.6 - k * 0.6], [0.05, 2.85, 0], 43, -0.02), run: (t) => { clock(9, t > 22.95 ? 'SUNDAY2' : 'MONDAY'); put(cal.root, -0.55, 4.0, -0.5, 1.1, [0, 0.08, 0]); pages(T1.mon, T1.second, t, 22.85); act('mayor', {p: [0.95, 0, 0.7], ry: -0.2, mood: t > 22.9 ? 'grin' : 'confident', talk: true, hop: hopAt(t, 23.05, 0.28), R: m3([-0.5, 0.6, 0.4], [-0.85, 1.25, 0.2], out(on(t, 22.6, 0.3))), Rp: [-1, 0, 0], L: t > 23.0 ? [0.62, 1.05, 0.45] : [0.5, 0.4, 0.4], Lp: [1, -0.4, 0], tL: t > 23.1}); confetti(-0.5, 3.9, 0.1, t, 23.1); }},
    // 18 "And that is why this town" - two Sundays in a row
    {a: 23.9, set: 'square', cam: (u, t, k) => c([-0.5 + k * 0.6, 3.6, 9.2 - k * 0.5], [0, 1.9, -0.5], 43), run: (t) => { clock(12, 'SUNDAY2'); ([['baker', -1.3, 0.9, 0.25], ['mayor', 1.3, 0.9, -0.25], ['f4', 0, -1.4, 0]] as [keyof typeof C, number, number, number][]).forEach(([n, x, z, ry], i) => { put(chairs[i], x, 0, z, 1.15, [0, ry, 0]); act(n, {p: [x, -0.12, z - 0.32], ry, lean: -0.42, mood: 'kind', R: [-0.32, 1.45, -0.15], Rp: [-1, 0.2, 0], L: [0.32, 1.45, -0.15], Lp: [1, 0.2, 0]}); const q = C[n].root; for (const l of ['legR', 'legL']) q.getObjectByName(l)!.rotation.x = -1.35; put(zz[i], x + 0.75 + Math.sin(t * 2 + i) * 0.08, 3.0 + ((t * 0.7 + i * 0.4) % 1) * 0.8, z + 0.3, 1.1, [0, 0, 0.15]); }); }},
    // 19 "never gets anything done." - and the clock falls apart
    {a: 24.92, set: 'square', cam: (u, t, k) => c([0.3, 2.4, 8.6 - k * 0.8], [0.15, 3.5, -2], 45), run: (t) => { const f = Math.max(0, t - 25.75); clock(12, 'SUNDAY2', f > 0); if (f > 0 && f < 1.1) put(loose, 0.2 + f * 0.6, 8.2 - f * f * 8, -9.2, 1, [0, 0, f * 9]); put(soon, 0.95, 3.25, -0.4, 1, [0, -0.15, -0.06]); act('leo', {p: [-0.6, 0, 0.9], ry: 0.12, mood: t > 25.9 ? 'grin' : 'smile', talk: true, look: [0.1, 0], R: [-0.35, 0.72, 0.6], Rp: [-1, -0.6, 0], hold: {o: cup, p: [-0.3, 0.72, 0.72], s: 1.5}, L: t > 25.4 ? [0.85, 0.8, 0.45] : [0.5, 0.4, 0.3], Lp: [1, -0.7, 0], head: [0, 0, 0.06]}); }},
    // 20 outro: logo board and the whole town
    {a: OUTRO, set: 'square', cam: (u, t, k) => mc(c([0, 2.0, 8.2], [0, 3.0, 0], 44), c([0, 2.15, 10.3 - k * 0.5], [0, 1.95, 0], 44), io(u / 0.7)), run: (t, u) => { clock(12, 'SUNDAY2'); put(hoard, 0, mix(-6.2, 0, pop(t, OUTRO + 0.05, 0.45)), -2.6, 1.02); puff(0, 0.2, -2, t, OUTRO + 0.15, 2.4); confetti(0, 3.2, -1.6, t, OUTRO + 0.35); ([['f2', -1.72, -0.9], ['baker', -0.98, 0.3], ['leo', 0, 0.75], ['mayor', 0.98, 0.3], ['f1', 1.72, -0.9]] as [keyof typeof C, number, number][]).forEach(([n, x, z], i) => { const a = pop(t, OUTRO + 0.1 + Math.abs(i - 2) * 0.09, 0.36), w = 1.4 + Math.sin(t * 12 + i) * 0.1; act(n, {p: [x, mix(-2.8, 0, a), z], ry: -x * 0.1, mood: n === 'mayor' ? 'confident' : n === 'baker' ? 'kind' : 'grin', hop: Math.abs(Math.sin((u + i * 0.11) * 6)) * 0.07, ...(n === 'leo' ? {R: [-0.4, 0.8, 0.6] as V3, Rp: [-1, -0.6, 0] as V3, tR: true, L: [0.4, 0.8, 0.6] as V3, Lp: [1, -0.6, 0] as V3, tL: true} : i < 2 ? {R: [-0.7, w, 0.2] as V3, Rp: [-1, 0, 0] as V3} : {L: [0.7, w, 0.2] as V3, Lp: [1, 0, 0] as V3})}); }); }},
  ];
  void ring; void EAR; void EP; void ladder; // phone rings, phone-to-ear pose and ladder are there for your story
  const shakes: [number, number][] = [[1.48, 0.1], [4.1, 0.08], [5.05, 0.13], [18.42, 0.12], [18.95, 0.05], [20.55, 0.06], [26.65, 0.07]];
  const update = (frame: number) => {
    F = frame; T = frame / FPS;
    let i = shots.length - 1; while (i > 0 && shots[i].a > T + 1e-6) i--;
    const s = shots[i], b = i + 1 < shots.length ? shots[i + 1].a : END, u = T - s.a, k = cl(u / (b - s.a));
    for (const d of dyn) d.visible = false; cup.visible = false;
    getSet(s.set); for (const n of Object.keys(sets) as (keyof typeof O)[]) sets[n]!.root.visible = n === s.set;
    ox = O[s.set]; s.run(T, u, k);
    const sq = sets.square as unknown as {clouds: THREE.Object3D} | undefined; if (sq) sq.clouds.position.x = T * 0.05;
    const cam = s.cam(u, T, k); let sx = 0, sy = 0;
    for (const [t0, a] of shakes) { const z = T - t0; if (z >= 0 && z < 0.35) { const f = a * Math.exp(-z * 11); sx += f * Math.sin(z * 95); sy += f * Math.cos(z * 80); } }
    const L: Light = {...DAY, ...s.light?.(T, u)}, f = L.focus;
    return {cam: {...cam, p: [cam.p[0] + ox + sx, cam.p[1] + sy, cam.p[2]] as V3, l: [cam.l[0] + ox + sx, cam.l[1] + sy, cam.l[2]] as V3}, light: {...L, focus: [f[0] + ox, f[1], f[2]] as V3}};
  };
  return {root, update, shots};
};
/** Every hard cut: captions never hang over one. */
export const CUTS = [0, 0.95, 2.09, 3.71, 4.62, 6.42, 7.7, 8.95, 10.38, 12.37, 14.35, 15.42, 16.46, 17.65, 18.8, 20.45, 22.22, 23.9, 24.92, OUTRO];
