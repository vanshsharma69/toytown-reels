// Full-quality stills: node stills.mjs <slug> <frame[,frame...]> [scale=1] [ToyReel|ToyPhoto]   ->  reels/<slug>/out/stills/
// ToyPhoto (frames 0 and 1) is the empty house set, used for the pictures on the phone screen.
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';
import path from 'node:path';
import {chromiumOptions, onBrowserLog, timeoutInMilliseconds, withBundle} from './common.mjs';

const [, , slug, frames = '0', scale = '1', id = 'ToyReel'] = process.argv;
await withBundle(slug, async (serveUrl, dir) => {
  const browser = await openBrowser('chrome', {chromiumOptions});
  try {
    const composition = await selectComposition({serveUrl, id, puppeteerInstance: browser, timeoutInMilliseconds});
    for (const frame of frames.split(',').map(Number)) {
      const output = path.join(dir, 'out', 'stills', `${id}_${frame}.png`);
      await renderStill({composition, serveUrl, frame, output, scale: Number(scale), puppeteerInstance: browser, chromiumOptions, timeoutInMilliseconds, onBrowserLog});
      console.log(output);
    }
  } finally { await browser.close({silent: true}); }
});
