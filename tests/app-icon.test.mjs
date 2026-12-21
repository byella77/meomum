import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const manifest=JSON.parse(fs.readFileSync(new URL('../manifest.webmanifest',import.meta.url),'utf8'));
function dimensions(path){const b=fs.readFileSync(new URL('../'+path.replace(/^\.\//,''),import.meta.url));assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');return [b.readUInt32BE(16),b.readUInt32BE(20),b[25]]}
test('iOS home screen metadata links an opaque 180 pixel touch icon',()=>{
 assert.match(html,/name="apple-mobile-web-app-title" content="머묾"/);
 assert.match(html,/rel="apple-touch-icon" sizes="180x180" href="\.\/assets\/meomum-icon-180\.png"/);
 assert.deepEqual(dimensions('assets/meomum-icon-180.png'),[180,180,2]);
 assert.deepEqual(dimensions('assets/meomum-icon-32.png'),[32,32,2]);
});
test('web app manifest remains scoped to the GitHub Pages project and uses valid icon files',()=>{
 assert.match(html,/rel="manifest" href="\.\/manifest.webmanifest"/);
 assert.equal(manifest.name,'머묾 · 말씀 묵상');
 assert.equal(manifest.short_name,'머묾');
 assert.equal(manifest.start_url,'./');assert.equal(manifest.scope,'./');assert.equal(manifest.display,'standalone');
 for(const icon of manifest.icons){const [w,h,format]=dimensions(icon.src);assert.equal(icon.sizes,w+'x'+h);assert.equal(w,h);assert.equal(format,2)}
});
