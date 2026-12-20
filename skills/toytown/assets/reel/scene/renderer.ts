// Light, sky, shadows and post-processing. A `Light` is the mood of a place: change it and the same set looks like another film.
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/examples/jsm/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {V3, tex} from './kit';

export type Cam = {p: V3; l: V3; fov: number; roll?: number};
export type Light = {
  sky: [string, string, string]; // top, middle, horizon
  fogColor: string; fog: [number, number];
  sun: string; sunI: number; dir: V3; // colour, strength, direction the light comes from
  hemi: [string, string, number]; // light from the sky, light from the ground, strength
  env: number; // soft reflections
  exp: number; bloom: number; bloomFrom: number;
  span: number; focus: V3; // size and centre of the area that gets sun shadows
};
export const DAY: Light = {
  sky: ['#1f7fe8', '#5db4f7', '#cfeeff'], fogColor: '#bfe4fb', fog: [26, 78], sun: '#fff1d6', sunI: 3.3, dir: [4.5, 11, 9.5],
  hemi: ['#bfe2ff', '#e7b98a', 1], env: 0.42, exp: 0.93, bloom: 0.045, bloomFrom: 1.1, span: 12, focus: [0, 1.5, -1],
};

const gradient = ([a, m, b]: Light['sky']) => tex(8, 1024, (g) => {
  const q = g.createLinearGradient(0, 0, 0, 1024);
  for (const [p, c] of [[0, a], [0.3, a], [0.43, m], [0.505, b], [1, b]] as [number, string][]) q.addColorStop(p, c);
  g.fillStyle = q; g.fillRect(0, 0, 8, 1024);
});

/** Returns draw(camera, light). Everything it changes is set again on every call, so frames can be drawn in any order. */
export const createRenderer = (gl: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera) => {
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.NeutralToneMapping;
  scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture;
  const skies = new Map<string, THREE.Texture>(), skyMat = new THREE.MeshBasicMaterial({side: THREE.BackSide, fog: false, depthWrite: false});
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 24), skyMat); sky.renderOrder = -10; scene.add(sky);
  const fog = new THREE.Fog('#ffffff', 26, 78); scene.fog = fog;
  const sun = new THREE.DirectionalLight(), hemi = new THREE.HemisphereLight();
  sun.castShadow = true; sun.shadow.mapSize.set(3072, 3072); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3; scene.add(sun, sun.target, hemi);
  const buf = gl.getDrawingBufferSize(new THREE.Vector2()), comp = new EffectComposer(gl, new THREE.WebGLRenderTarget(buf.x, buf.y, {type: THREE.HalfFloatType, samples: 4}));
  comp.setPixelRatio(1); comp.setSize(buf.x, buf.y); comp.addPass(new RenderPass(scene, cam));
  const ao = new GTAOPass(scene, cam, buf.x, buf.y); ao.updateGtaoMaterial({radius: 0.45, distanceExponent: 1.2, thickness: 1, scale: 1.1, samples: 12, distanceFallOff: 1}); comp.addPass(ao);
  const bloom = new UnrealBloomPass(new THREE.Vector2(buf.x / 2, buf.y / 2), 0.045, 0.4, 1.1); comp.addPass(bloom); comp.addPass(new OutputPass());
  return (c: Cam, L: Light) => {
    cam.position.set(...c.p); cam.up.set(Math.sin(c.roll ?? 0), Math.cos(c.roll ?? 0), 0); cam.fov = c.fov; cam.near = 0.2; cam.far = 900; cam.aspect = 1080 / 1920; cam.lookAt(...c.l); cam.updateProjectionMatrix();
    const k = L.sky.join(); if (!skies.has(k)) skies.set(k, gradient(L.sky));
    skyMat.map = skies.get(k)!; sky.position.copy(cam.position);
    fog.color.set(L.fogColor); [fog.near, fog.far] = L.fog;
    sun.color.set(L.sun); sun.intensity = L.sunI; hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2]; scene.environmentIntensity = L.env;
    sun.target.position.set(...L.focus); sun.position.copy(sun.target.position).addScaledVector(new THREE.Vector3(...L.dir).normalize(), L.span * 3.2);
    const s = L.span; Object.assign(sun.shadow.camera, {left: -s, right: s, top: s, bottom: -s, near: 1, far: s * 7}); sun.shadow.camera.updateProjectionMatrix();
    bloom.strength = L.bloom; bloom.threshold = L.bloomFrom; gl.toneMappingExposure = L.exp;
    comp.render();
  };
};
