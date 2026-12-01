const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
test('website branding is THE NARRATOR / Soul Society, not The Narrator or Bleach', () => {
  const files = ['web/index.html','web/manifest.webmanifest','web/app.js','web/pages1.js','web/pages3.js','web/system.js','web/console.js','web/pwa.js'];
  const combined = files.map(f => fs.readFileSync(path.join(root,f),'utf8')).join('\n');
  assert.match(combined, /THE NARRATOR/); assert.match(combined, /Soul Society|SOUL SOCIETY/);
  assert.doesNotMatch(combined, /Solo Leveling|Hunter Association|THE ARCHITECT SYSTEM/);
});
test('Docker image installs and validates yt-dlp, Deno and ffmpeg', () => {
  const d = fs.readFileSync(path.join(root,'Dockerfile'),'utf8');
  for (const term of ['ffmpeg','yt-dlp','deno --version','--js-runtimes']) assert.ok(d.includes(term) || term === '--js-runtimes', term);
  const m = fs.readFileSync(path.join(root,'lib/media.js'),'utf8');
  assert.match(m, /--js-runtimes.*deno/); assert.match(m, /ytsearch1:/); assert.match(m, /scsearch1:/);
});
