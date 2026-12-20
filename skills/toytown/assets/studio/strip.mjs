// Review a whole reel fast: every Nth frame, small, on contact sheets labelled with frame numbers.
// node strip.mjs <slug> [nth=18] [from] [to]   ->  reels/<slug>/out/strip/sheet0.jpg, sheet1.jpg ...
import {renderFrames, selectComposition} from '@remotion/renderer';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {chromiumOptions, onBrowserLog, timeoutInMilliseconds, withBundle} from './common.mjs';

const [, , slug, nthArg = '18', from, to] = process.argv, nth = Number(nthArg), COLS = 7, ROWS = 4;
await withBundle(slug, async (serveUrl, dir) => {
  const out = path.join(dir, 'out', 'strip'), fr = path.join(out, 'frames'), t = Date.now();
  fs.rmSync(out, {recursive: true, force: true}); fs.mkdirSync(fr, {recursive: true});
  const composition = await selectComposition({serveUrl, id: 'ToyReel', chromiumOptions, timeoutInMilliseconds});
  await renderFrames({composition, serveUrl, inputProps: {}, outputDir: fr, imageFormat: 'jpeg', jpegQuality: 88, scale: 0.28, everyNthFrame: nth, frameRange: from ? [Number(from), Number(to ?? composition.durationInFrames - 1)] : null, concurrency: 2, chromiumOptions, timeoutInMilliseconds, onStart: () => undefined, onFrameUpdate: () => undefined, onBrowserLog});
  const files = fs.readdirSync(fr).sort();
  files.forEach((f, i) => fs.renameSync(path.join(fr, f), path.join(fr, `f${String(i).padStart(4, '0')}.jpg`)));
  fs.copyFileSync(path.join(dir, 'public', 'fonts', 'Poppins-ExtraBold.ttf'), path.join(fr, 'label.ttf')); // a bare file name needs no escaping in the filter
  for (let s = 0, p = 0; s < files.length; s += COLS * ROWS, p++) {
    const label = `drawtext=fontfile=label.ttf:text='%{eif\\:(n+${s})*${nth}+${Number(from ?? 0)}\\:d}':x=5:y=5:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.6`;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-start_number', String(s), '-i', 'f%04d.jpg', '-frames:v', '1', '-vf', `scale=236:-1,${label},tile=${COLS}x${ROWS}:padding=4`, '-q:v', '2', path.join('..', `sheet${p}.jpg`)], {cwd: fr, stdio: 'inherit'});
  }
  console.log(`${files.length} frames in ${((Date.now() - t) / 1000).toFixed(0)}s -> ${out}`);
});
