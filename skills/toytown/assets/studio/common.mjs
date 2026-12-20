// Shared by strip.mjs, stills.mjs and render.mjs. Run them from the studio folder.
import {bundle} from '@remotion/bundler';
import fs from 'node:fs';
import path from 'node:path';

// WebGL backend. ANGLE uses the GPU on Windows and macOS; "swangle" is software rendering for Linux machines without one (slow).
// Override with the TOYTOWN_GL environment variable (angle, angle-egl, egl, swangle, vulkan).
export const chromiumOptions = {gl: process.env.TOYTOWN_GL || (process.platform === 'linux' ? 'swangle' : 'angle')};
export const timeoutInMilliseconds = 240000;
export const onBrowserLog = (l) => { if (l.type === 'error') console.log(l.text.slice(0, 300)); };

export const reelDir = (slug) => {
  const d = path.resolve('reels', slug ?? '');
  if (!slug || !fs.existsSync(path.join(d, 'scene', 'entry.tsx'))) {
    console.error(`No reel "${slug ?? ''}" in ${path.resolve('reels')}. Run this from the studio folder.`);
    process.exit(1);
  }
  return d;
};
export const withBundle = async (slug, fn) => {
  const d = reelDir(slug);
  const serveUrl = await bundle({entryPoint: path.join(d, 'scene', 'entry.tsx'), publicDir: path.join(d, 'public')});
  try { await fn(serveUrl, d); } finally { fs.rmSync(serveUrl, {recursive: true, force: true}); }
};
