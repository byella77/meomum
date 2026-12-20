import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=html.match(/\/\* garden-core:start \*\/([\s\S]*?)\/\* garden-core:end \*\//)[1];
const api=vm.runInNewContext(source+';({GARDEN_SPECIES,plantMetrics,gardenProgress,plantFrame,plantIdentity})');
const plain=x=>JSON.parse(JSON.stringify(x));
test('only completed meditations count, automatic scripture archives do not grow plants',()=>{
 const records={
  '2026-12-01':{passage:'미가 1:1',bible:'본문'},
  '2026-12-02':{passage:'미가 1:2',done:true},
  '2026-12-03':{done:true},
  '2026-12-30':{done:true}
 };
 assert.equal(api.plantMetrics(records,'2026-12-20').total,2);
 assert.equal(api.plantMetrics(records,'2026-12-20').health,3);
 assert.equal(api.gardenProgress(api.plantMetrics(records,'2026-12-20').total).completed,0);
});
test('plant names and descriptions are revealed only once that species is collected',()=>{
 for(const [index,species] of api.GARDEN_SPECIES.entries()){
  const before=api.gardenProgress((index+1)*30-1);
  const after=api.gardenProgress((index+1)*30);
  const unknown=api.plantIdentity(species,before.counts[index]);
  assert.equal(unknown.name,'이름 모를 식물');
  assert.equal(unknown.description.includes(species.name),false);
  assert.notEqual(unknown.description,species.description);
  assert.equal(api.plantIdentity(species,after.counts[index]).name,species.name);
  assert.equal(api.plantIdentity(species,after.counts[index]).description,species.description);
 }
 assert.equal(api.plantIdentity(api.GARDEN_SPECIES[0],api.gardenProgress(121).counts[0]).name,api.GARDEN_SPECIES[0].name);
});
test('garden, catalog and detail use the same hidden identity including accessibility labels',()=>{
 const initial=html.slice(html.indexOf('function openPlantDetail('),html.indexOf('function render(){'));
 assert.match(initial,/plantIdentity\(species,summary\.counts\[index\]\)/);
 assert.match(initial,/plantDetailName'\)\.textContent=identity\.name/);
 assert.match(initial,/plantDetailDescription'\)\.textContent=identity\.description/);
 assert.match(initial,/plantDetailImage'\)\.alt=identity\.name/);
 assert.match(initial,/name\.textContent=identity\.name/);
 assert.match(initial,/setAttribute\('aria-label',identity\.name/);
 assert.match(initial,/plantState'\)\.textContent=identity\.name/);
 assert.match(initial,/art\.alt=identity\.name/);
});
test('every 30 unique completed days unlocks one species and next cycle begins only on next completion',()=>{
 for(const [n,idx,stage,counts] of [
   [0,0,0,[0,0,0,0]], [1,0,1,[0,0,0,0]], [29,0,29,[0,0,0,0]], [30,0,30,[1,0,0,0]],
   [31,1,1,[1,0,0,0]], [60,1,30,[1,1,0,0]], [90,2,30,[1,1,1,0]], [120,3,30,[1,1,1,1]],
   [121,0,1,[1,1,1,1]], [150,0,30,[2,1,1,1]]
 ]){
  const p=plain(api.gardenProgress(n));assert.equal(p.currentIndex,idx);assert.equal(p.stage,stage);assert.deepEqual(p.counts,counts);
  assert.equal(p.completed,counts.reduce((a,b)=>a+b,0));assert.equal(p.discovered,counts.filter(Boolean).length);
 }
});
test('all stages resolve to valid optimized image assets and flowers are visually distinct',()=>{
 const flowering=new Set();
 for(const species of api.GARDEN_SPECIES){
  for(const stage of [0,1,2,3,6,7,13,14,29,30]){
   const frame=api.plantFrame(species,stage);const url=new URL('../'+frame.src,import.meta.url);
   const bytes=fs.readFileSync(url);assert.equal(bytes.subarray(0,4).toString(),'RIFF');assert.equal(bytes.subarray(8,12).toString(),'WEBP');
  }
  flowering.add(api.plantFrame(species,30).src);
 }
 assert.equal(flowering.size,4);
});
test('resting does not erase collection; completing today restores the health status',()=>{
 const records={};
 for(let i=1;i<=30;i++){
  const d=new Date(Date.UTC(2026,9,i)).toISOString().slice(0,10);records[d]={done:true};
 }
 const rested=api.plantMetrics(records,'2026-12-20');
 assert.equal(rested.health,3);assert.equal(api.gardenProgress(rested.total).counts[0],1);
 records['2026-12-20']={done:true};const active=api.plantMetrics(records,'2026-12-20');
 assert.equal(active.health,0);assert.equal(api.gardenProgress(active.total).counts[0],1);
});
