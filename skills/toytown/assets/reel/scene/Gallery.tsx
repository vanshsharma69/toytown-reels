// Preview pictures of the eight worlds in worlds.ts, one per frame (composition "ToyWorlds").
import React, {useMemo, useRef} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useFrame, useThree} from '@react-three/fiber';
import * as THREE from 'three';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {useAssets} from './Reel';
import {createRenderer} from './renderer';
import {World, buildWorld} from './worlds';

const Scene: React.FC<{world: World}> = ({world}) => {
  const {gl, scene, camera} = useThree(), w = useRef(world);
  w.current = world;
  const draw = useMemo(() => { scene.clear(); scene.add(world.root); return createRenderer(gl, scene, camera as THREE.PerspectiveCamera); }, [gl, scene, camera, world]);
  useFrame(() => draw(w.current.cam, w.current.light), 1);
  return null;
};

const Caption: React.FC<{w: World}> = ({w}) => {
  const [a, b] = w.caption, n = Math.max(a.length, b.length), z = Math.min(112, 1380 / n);
  const base: React.CSSProperties = {fontFamily: 'PoppinsXB', fontWeight: 800, fontSize: z, lineHeight: 1.12, whiteSpace: 'nowrap', textAlign: 'center'};
  const line = (t: string, i: number) => {
    if (w.style === 'box') return <span style={{...base, color: i ? '#fff' : '#2a1712', background: i ? w.tint : '#fff', padding: '2px 30px', borderRadius: 18, display: 'inline-block'}}>{t}</span>;
    if (w.style === 'sticker') return <span style={{...base, color: i ? w.tint : '#123a5c', WebkitTextStroke: `${z * 0.3}px #fff`, paintOrder: 'stroke fill', filter: 'drop-shadow(0 8px 0 rgba(10,60,90,.35))'}}>{t}</span>;
    if (w.style === 'neon') return <span style={{...base, color: '#fff', textShadow: `0 0 12px ${i ? '#ff4fb4' : w.tint}, 0 0 34px ${i ? '#ff4fb4' : w.tint}, 0 0 70px ${i ? '#ff4fb4' : w.tint}, 0 4px 0 rgba(0,0,0,.6)`}}>{t}</span>;
    if (w.style === 'soft') return <span style={{...base, color: i ? w.tint : '#fff', WebkitTextStroke: `${z * 0.16}px #2b3568`, paintOrder: 'stroke fill', filter: 'drop-shadow(0 6px 10px rgba(20,25,70,.6))'}}>{t}</span>;
    if (w.style === 'serif') return <span style={{...base, color: i ? '#fff' : w.tint, WebkitTextStroke: `${z * 0.2}px #1d1730`, paintOrder: 'stroke fill', transform: `rotate(${i ? 1 : -2}deg)`, filter: 'drop-shadow(8px 8px 0 #1d1730)'}}>{t}</span>;
    return <span style={{...base, color: i ? w.tint : '#fff', WebkitTextStroke: `${z * 0.2}px #15110f`, paintOrder: 'stroke fill', filter: 'drop-shadow(0 8px 0 rgba(0,0,0,.35))'}}>{t}</span>;
  };
  return <div style={{position: 'absolute', left: 0, right: 0, top: 1310, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: w.style === 'box' ? 12 : 0}}>{[a, b].map((t, i) => <div key={i}>{line(t, i)}</div>)}</div>;
};

const Picture: React.FC<{i: number}> = ({i}) => {
  const world = useMemo(() => buildWorld(i), [i]);
  return (
    <AbsoluteFill>
      <ThreeCanvas width={1080} height={1920} gl={{antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{position: [0, 2, 8], fov: 43}}><Scene world={world} /></ThreeCanvas>
      <AbsoluteFill style={{background: 'radial-gradient(105% 80% at 50% 46%, transparent 64%, rgba(20,10,30,.22))'}} />
      <Caption w={world} />
    </AbsoluteFill>
  );
};
export const ToyWorlds: React.FC = () => {
  const i = useCurrentFrame(), ready = useAssets(); // waits for the font
  return ready ? <Picture key={i} i={i} /> : null;
};
