// Full render without sound: node render.mjs <slug> [--scale 1] [--frames a-b] [--concurrency 2] [--out file.mp4]   ->  reels/<slug>/silent.mp4
import {renderMedia, selectComposition} from '@remotion/renderer';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {chromiumOptions, onBrowserLog, timeoutInMilliseconds, withBundle} from './common.mjs';

const {values: o, positionals: [slug]} = parseArgs({allowPositionals: true, options: {scale: {type: 'string', default: '1'}, frames: {type: 'string'}, concurrency: {type: 'string', default: '2'}, out: {type: 'string'}}});
await withBundle(slug, async (serveUrl, dir) => {
  const t = Date.now(), composition = await selectComposition({serveUrl, id: 'ToyReel', chromiumOptions, timeoutInMilliseconds});
  let last = -1;
  const outputLocation = o.out ? path.resolve(o.out) : path.join(dir, 'silent.mp4');
  await renderMedia({
    composition, serveUrl, outputLocation, codec: 'h264', crf: 19, scale: Number(o.scale), concurrency: Number(o.concurrency), muted: true,
    frameRange: o.frames ? o.frames.split('-').map(Number) : null, chromiumOptions, timeoutInMilliseconds, onBrowserLog,
    onProgress: ({progress}) => { const p = Math.floor(progress * 20) * 5; if (p > last) { last = p; console.log(`${p}%`); } },
  });
  console.log(`${outputLocation} in ${((Date.now() - t) / 1000).toFixed(0)}s`);
});
