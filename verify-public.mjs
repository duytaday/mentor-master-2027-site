import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const dir=path.join(path.dirname(fileURLToPath(import.meta.url)),'dist');
// Only these exact, reviewed campus images can accompany the HTML.
const images={
  "aalen-logo.webp": "731c046e684d2f02fd696010b443e298ffa5ea043a6804a08b60ce153e44e987",
  "aalen-photo.webp": "c4e7189f05d53a62cad8af2f4716e12442dae03bd47228a5d533c8c8e9678cdd",
  "bht-logo.webp": "0f5b022a37836fe73699d2bdb6976e80b12529e2a96f7856a0a88bc3ec602f8a",
  "bht-photo.webp": "54e613bd61e93ac71619ccc70227fc5eaad01a5ae623e73218ca54f6d339f2c4",
  "hildesheim-logo.webp": "dd014a76b5a711f7a82fd4e5997d039fb3d50b18da980e24d2a1647ce0f30f50",
  "hildesheim-photo.webp": "4a22ffdb5c80a180bc4457c4107e1932431ef6e690194519f0884493e6f10d91",
  "whz-logo.webp": "e2d9756b27428a8344bec4f1e070b0d95727ea6d58f447643e4962f7504faa1f",
  "whz-photo.webp": "31420985dcddd2880a40aa01efc5de85d3d0b56f394228923a8bd08a8aa87a76"
};
const names=fs.readdirSync(dir).sort();
assert(names.includes('index.html'),'Missing public index');
assert(names.every(n=>['index.html','.nojekyll'].includes(n)||Object.hasOwn(images,n)),'Unreviewed file in public dist');
for(const n of names)assert(fs.lstatSync(path.join(dir,n)).isFile(),'Cannot publish directories or symlinks');
for(const [name,hash] of Object.entries(images)){
  assert.equal(createHash('sha256').update(fs.readFileSync(path.join(dir,name))).digest('hex'),hash,'Unexpected campus image '+name);
}
const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
const seed=id=>{const found=html.match(new RegExp('<script[^>]*id="'+id+'"[^>]*>([\\s\\S]*?)<\\/script>','i'));assert(found,'Missing seed boundary');return JSON.parse(found[1])};
assert.equal(seed('seed-data'),null,'Private dataset in public artifact');
assert.equal(seed('seed-state').ops.length,0,'Private edits in public artifact');
assert.equal(seed('app-config').mode,'cloud');
const fees=seed('programme-fees');
assert.equal(createHash('sha256').update(JSON.stringify(fees)).digest('hex'),
  '154b77965dac113c2a09cb7f8e434226aa86263a3e257c1eaaec1f83fdb32ff8','Unexpected public fee snapshot');
const publicFields='city contribution institution note period programme sources state tuition';
assert.equal(fees.programmes.length,79);
for(const p of fees.programmes){
  assert.equal(Object.keys(p).sort().join(' '),publicFields);
  assert([p.tuition,p.contribution].every(x=>x===null || Number.isFinite(x)&&x>=0));
  assert(p.sources.length && p.sources.every(s=>new URL(s).protocol==='https:'));
}

assert(!/sb_secret_[A-Za-z0-9_-]{24,}/.test(html),'Possible secret in artifact');
assert(!/\/\*__[A-Z_]+__\*\//.test(html),'Unexpanded build placeholders');
console.log('Public artifact: null dataset, empty edits, no private seed or extra files.');
