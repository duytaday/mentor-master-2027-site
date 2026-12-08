import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const dir=path.join(path.dirname(fileURLToPath(import.meta.url)),'dist');
const names=fs.readdirSync(dir).sort();
assert(names.includes('index.html'),'Missing public index');
assert(names.every(n=>['index.html','.nojekyll'].includes(n)),'Unreviewed file in public dist');
for(const n of names)assert(fs.lstatSync(path.join(dir,n)).isFile(),'Cannot publish directories or symlinks');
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
