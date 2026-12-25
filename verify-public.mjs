import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const dir=path.join(path.dirname(fileURLToPath(import.meta.url)),'dist');
// Only these exact, reviewed interface assets and campus images can accompany the HTML.
const assets={
  "interface-help.json": "60e7075a018bfb822f9700fc6a5d3fe0b0b489cbaacbc1f2d4389d7f8dbdad95",
  "studio-books.webp": "842f10dd28eaa524b89a62956ce098e28fd13a389deaa7d53a1b40c1e0e2ecb3",
  "tutor-loading.webp": "b1cfed99ef8e4e11102597caadc4634eb9ac2392e7bf6757b15b3eb13001c286",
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
const schoolAssets=names.filter(name=>/^u\d{3}-(photo|logo)\.webp$/.test(name));
assert.equal(schoolAssets.length,152);
const manifest=schoolAssets.map(name=>{
  assert(fs.lstatSync(path.join(dir,name)).isFile());
  return [name,createHash('sha256').update(fs.readFileSync(path.join(dir,name))).digest('hex')];
});
assert.equal(createHash('sha256').update(JSON.stringify(manifest)).digest('hex'),
  '6079058776d4650bc2bab3c4e3fd1a0743b96ad240f2863618e44364ab152ec0','Unexpected school photos or logos');
assert(names.includes('index.html'),'Missing public index');
assert(names.every(n=>['index.html','.nojekyll'].includes(n)||Object.hasOwn(assets,n)||schoolAssets.includes(n)),'Unreviewed file in public dist');
for(const n of names)assert(fs.lstatSync(path.join(dir,n)).isFile(),'Cannot publish directories or symlinks');
for(const [name,hash] of Object.entries(assets)){
  assert.equal(createHash('sha256').update(fs.readFileSync(path.join(dir,name))).digest('hex'),hash,'Unexpected asset '+name);
}
const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
const seed=id=>{const found=html.match(new RegExp('<script[^>]*id="'+id+'"[^>]*>([\\s\\S]*?)<\\/script>','i'));assert(found,'Missing seed boundary');return JSON.parse(found[1])};
assert.equal(seed('seed-data'),null,'Private dataset in public artifact');
assert.equal(seed('seed-state').ops.length,0,'Private edits in public artifact');
assert.equal(seed('app-config').mode,'cloud');
// Changing this digest requires checking the new public catalogue and its free-text fields.
const atlas=seed('school-catalog');
assert.equal(createHash('sha256').update(JSON.stringify(atlas)).digest('hex'),
  'a49b6a8e3272a38667c62eae2344e0ab3aae977563661a69c852cf5654b5f447','Unexpected public school catalogue');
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
const universities=new Map(atlas.universities.map(u=>[u.id,u.name]));
assert.equal(universities.size,76);
const credits=seed('campus-images');
for(const id of universities.keys()){
  for(const type of ['logo','photo']){
    const file=id.toLowerCase()+'-'+type+'.webp';
    assert(credits[id]?.[type]===file && schoolAssets.includes(file));
    const credit=credits[id][type+'Credit'];
    for(const raw of [credit.url,credit.href].filter(Boolean)){
      const url=new URL(raw);
      assert(url.protocol==='https:'&&!url.username&&!url.password);
    }
  }
}
assert.equal(new Set(atlas.programmes.map(p=>p.id)).size,100);
const recent=atlas.programmes.filter(p=>atlas.meta.recentProgrammeIds.includes(p.id));
assert.equal(recent.length,11);
assert.equal(new Set(recent.map(p=>p.universityId)).size,10);
const officialDomains=new Set(['uni-siegen.de','uni-goettingen.de','uni-hildesheim.de','uni-koblenz.de','uni-paderborn.de','uni-bonn.de','uni-potsdam.de','uni-marburg.de','uni-bielefeld.de','uni-saarland.de']);
for(const p of recent){
  assert.equal(p.publicationStatus,'reviewed_partial');
  assert(p.review.facts.subjectRequirements);
  for(const fact of Object.values(p.review.facts)){
    assert(fact.text && fact.sourceUrls.length);
    for(const raw of fact.sourceUrls){
      const u=new URL(raw);
      assert(u.protocol==='https:' && !u.username && !u.password && officialDomains.has(u.hostname.split('.').slice(-2).join('.')));
    }
  }
}
assert(atlas.programmes.every(p=>universities.get(p.universityId)===p.institution),'School identity mismatch');
assert(!/sb_secret_[A-Za-z0-9_-]{24,}/.test(html),'Possible secret in artifact');
assert(!/\/\*__[A-Z_]+__\*\//.test(html),'Unexpanded build placeholders');
console.log('Public artifact: null dataset, empty edits, no private seed or extra files.');
