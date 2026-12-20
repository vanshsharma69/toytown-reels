import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {DURATION, ToyReel} from './Reel';
import {ToyWorlds} from './Gallery';
import {WORLDS} from './worlds';
registerRoot(() => (
  <>
    <Composition id="ToyReel" component={ToyReel} durationInFrames={DURATION} fps={30} width={1080} height={1920} />
    <Composition id="ToyWorlds" component={ToyWorlds} durationInFrames={WORLDS.length} fps={30} width={1080} height={1920} />
  </>
));
