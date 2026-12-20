// Renders the 3D story from stage.ts and adds the word captions and the outro cards. Words, colours and contact details come from config.ts.
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import vo from './vo.json';
import {BRAND, KEY_WORDS, OUTRO_OFFER} from './config';
import {createRenderer} from './renderer';
import {CUTS, DURATION, FPS, OUTRO, createStage} from './stage';

export {DURATION};

const Scene: React.FC<{frame: number; logo: THREE.Texture}> = ({frame, logo}) => {
  const {gl, scene, camera} = useThree(), fr = useRef(frame);
  fr.current = frame;
  const draw = useMemo(() => { const st = createStage(logo); scene.clear(); scene.add(st.root); const d = createRenderer(gl, scene, camera as THREE.PerspectiveCamera); return () => { const {cam, light} = st.update(fr.current); d(cam, light); }; }, [logo, gl, scene, camera]);
  useFrame(() => draw(), 1);
  return null;
};

// ---------- captions: 1-3 words at a time on the spoken word, key words in yellow
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const KEY = new Set(KEY_WORDS.map(norm));
type Cap = {t: string; s: number; e: number; y: boolean; words: {w: string; k: boolean}[]};
export const CAPS: Cap[] = (() => {
  const o: Cap[] = [];
  let cur: typeof vo.words = [];
  const flush = () => {
    if (!cur.length) return;
    const ws = cur.map((w) => ({w: w.w.replace(/[.,]+$/, '').toUpperCase(), k: KEY.has(norm(w.w))}));
    o.push({t: ws.map((w) => w.w).join(' '), s: cur[0].s, e: cur[cur.length - 1].e, y: ws.some((w) => w.k), words: ws}); cur = [];
  };
  vo.words.forEach((w, i) => {
    const len = [...cur, w].map((x) => x.w).join(' ').length, p = vo.words[i - 1];
    if (cur.length && (len > 14 || cur.length >= 4 || p.line !== w.line || p.sp !== w.sp || /[.,!?]$/.test(p.w) || w.w === BRAND.firstWord)) flush();
    cur.push(w);
  });
  flush();
  o.forEach((c, i) => { const n = o[i + 1]; c.s -= 0.04; const said = c.e, cut = CUTS.find((x) => x > said - 0.12 && x < said + 0.45); c.e = Math.min(n ? n.s - 0.04 : said + 0.35, cut ?? said + 0.45); });
  return o;
})();
const Captions: React.FC<{t: number}> = ({t}) => {
  const c = CAPS.find((x) => t >= x.s && t < x.e);
  if (!c) return null;
  const u = (t - c.s) * FPS, s = u < 1 ? 0.8 : u < 2 ? 1.06 : u < 3 ? 1.02 : 1, z = Math.min(108, 1560 / Math.max(c.t.length, 1) + 8, c.t.length > 14 ? 1340 / c.t.length : 108);
  return (
    <div style={{position: 'absolute', left: 50, right: 50, top: 1300, height: 140, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: z * 0.26, whiteSpace: 'nowrap', transform: `scale(${s})`, fontFamily: 'PoppinsXB', fontWeight: 800, fontSize: z, color: '#fff', WebkitTextStroke: `${z * 0.2}px #15110f`, paintOrder: 'stroke fill', filter: 'drop-shadow(0 8px 0 rgba(0,0,0,.35))'}}>
      {c.words.map((w, i) => <span key={i} style={{color: w.k ? '#FFD21F' : '#fff'}}>{w.w}</span>)}
    </div>
  );
};

const Outro: React.FC<{t: number}> = ({t}) => {
  const p = (d: number) => { const x = Math.min(1, Math.max(0, (t - OUTRO - d) / 0.34)) - 1; return t < OUTRO + d ? 0 : 1 + 2.4 * x * x * x + 1.4 * x * x; };
  if (t < OUTRO) return null;
  const card = (d: number, y: number, st: React.CSSProperties, ch: React.ReactNode) => <div style={{position: 'absolute', left: 60, right: 60, top: y, display: 'flex', justifyContent: 'center', transform: `scale(${p(d)})`}}><div style={{fontFamily: 'PoppinsXB', fontWeight: 800, textAlign: 'center', whiteSpace: 'nowrap', boxShadow: '0 14px 0 rgba(10,20,40,.28)', ...st}}>{ch}</div></div>;
  return (
    <>
      {card(0.5, 1130, {background: BRAND.primary, border: `6px solid ${BRAND.accent}`, borderRadius: 40, color: '#fff', fontSize: Math.min(92, 1330 / (BRAND.site + BRAND.tld).length), padding: '10px 54px'}, <>{BRAND.site}<span style={{color: BRAND.highlight}}>{BRAND.tld}</span></>)}
      {card(0.75, 1312, {background: BRAND.action, border: '5px solid #fff', borderRadius: 32, color: '#fff', fontSize: 46, padding: '12px 38px'}, <>{OUTRO_OFFER.map((x, i) => <span key={i} style={{color: x.hot ? BRAND.highlight : '#fff', whiteSpace: 'pre'}}>{x.t}</span>)}</>)}
      {BRAND.contact && card(1.0, 1434, {background: '#fff', borderRadius: 32, color: BRAND.primary, fontSize: 46, padding: '12px 38px'}, BRAND.contact)}
    </>
  );
};

/** Loads the caption font and the logo before the first frame is drawn. */
export const useAssets = () => {
  const [logo, setLogo] = useState<THREE.Texture | null>(null), [h] = useState(() => delayRender('toytown assets', {timeoutInMilliseconds: 120000}));
  useEffect(() => {
    const f = new FontFace('PoppinsXB', `url(${staticFile('fonts/Poppins-ExtraBold.ttf')})`, {weight: '800'});
    Promise.all([f.load().then((x) => document.fonts.add(x)), new THREE.TextureLoader().loadAsync(staticFile('logo.png'))]).then(([, t]) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; setLogo(t); continueRender(h); });
  }, [h]);
  return logo;
};
export const ToyReel: React.FC = () => {
  const frame = useCurrentFrame(), logo = useAssets(), t = frame / FPS;
  if (!logo) return null;
  return (
    <AbsoluteFill style={{background: '#8fd0f7'}}>
      <ThreeCanvas width={1080} height={1920} gl={{antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{position: [0, 2, 8], fov: 40}}><Scene frame={frame} logo={logo} /></ThreeCanvas>
      <AbsoluteFill style={{background: 'radial-gradient(105% 80% at 50% 46%, transparent 64%, rgba(20,10,30,.22))'}} />
      <Captions t={t} /><Outro t={t} />
    </AbsoluteFill>
  );
};
