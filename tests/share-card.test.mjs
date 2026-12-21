import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cardTheme,certificationData,renderCertificationCard,THEMES,STYLES,newIllustrationSeed} from '../share-card.mjs';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('completion artwork requires explicit completion and never changes the record',()=>{
 const draft={done:false,freeNote:'나만의 기도',passage:'미가 4:1~5'};
 assert.equal(certificationData(draft,'2026-12-21'),null);
 assert.equal(draft.done,false);
 assert.equal(certificationData({...draft,done:true},'invalid'),null);
});
test('only date, public scripture metadata, headline, and theme reach renderer',()=>{
 const record={done:true,topic:'하나님이 친히 이루시는 평화',passage:'미가 4:1~5',freeNote:'나만의 비밀 기도, 평화',god:'PRIVATE_MARKER',photo:'SECRET_PHOTO'};
 const before=JSON.stringify(record),data=certificationData(record,'2026-12-21');
 assert.deepEqual(Object.keys(data),['headline','date','passage','topic','theme','seed','style']);
 assert.equal(data.headline,'오늘 묵상 완료!');
 assert.ok(!/PRIVATE_MARKER|SECRET_PHOTO|나만의 비밀/.test(JSON.stringify(data)));
 assert.equal(JSON.stringify(record),before);
 assert.equal(certificationData(record,'2026-12-21',0,false).topic,'');
});
test('local theme selection reacts to reflection, falls back to scripture and allows all six scenes',()=>{
 const d='2026-12-21';
 assert.equal(THEMES[cardTheme({freeNote:'은혜 사랑 용서',topic:'평화'},d)],'grace');
 assert.equal(THEMES[cardTheme({topic:'하나님이 이루시는 평화'},d)],'peace');
 assert.equal(cardTheme({},d),cardTheme({},d));
 assert.equal(new Set(Array.from({length:6},(_,i)=>cardTheme({},d,i))).size,6);
});
function draw(data){
 const words=[];let digest=2166136261;const add=(...v)=>{for(const ch of v.join('|')){digest^=ch.charCodeAt(0);digest=Math.imul(digest,16777619)}};
 const ctx=new Proxy({fillText(t){words.push(t);add(t)},measureText(t){return {width:t.length*29}}},{get(o,k){return k in o?o[k]:(...v)=>add(k,...v)},set(o,k,v){o[k]=v;add(k,v);return true}});
 const canvas={getContext:()=>ctx};renderCertificationCard(canvas,data);
 return {words,width:canvas.width,height:canvas.height,digest};
}
test('every theme draws an original 1080x1350 card without images or private text',()=>{
 for(let i=0;i<6;i++)for(const style of STYLES){
  const data=certificationData({done:true,topic:'말씀 제목',passage:'미가 4:1~5',freeNote:'PRIVATE'},'2026-12-21',i,false,1234,style);
  const result=draw(data);
  assert.equal(result.width,1080);assert.equal(result.height,1350);
  assert.ok(result.words.includes('오늘 묵상 완료!'));assert.ok(!result.words.includes('PRIVATE'));
  assert.ok(!result.words.includes('오늘도 말씀 앞에 머물렀습니다.'));
 }
});
test('different seeds really draw different compositions, not a reused illustration; same seed preserves a preview',()=>{
 const r={done:true,topic:'평화',passage:'미가 4:1~5'};
 const one=certificationData(r,'2026-12-21',0,true,123,'pastel');
 const two=certificationData(r,'2026-12-21',0,true,124,'pastel');
 const line=certificationData(r,'2026-12-21',0,true,123,'line');
 assert.equal(one.theme,two.theme);
 assert.equal(draw(one).digest,draw(one).digest);
 assert.notEqual(draw(one).digest,draw(two).digest);
 assert.notEqual(draw(one).digest,draw(line).digest);
 assert.ok(Number.isInteger(newIllustrationSeed()));
});
test('both guided and free modes open the shared export chooser, and stale previews are invalidated',()=>{
 assert.equal((html.match(/onclick="exportImage\(\)"/g)||[]).length,2);
 assert.match(html,/id="exportDialog"/);assert.match(html,/id="exportArt" aria-pressed="false"/);
 assert.match(html,/exportArt'\).disabled=rec\(\).done!==true/);
 assert.match(html,/function closeExportDialog\(\)\{\+\+exportGeneration;clearExportPreview/);
 assert.match(html,/if\(!currentExport\(generation\)\)return;if\(!blob\)/);
 assert.match(html,/if\(r.mode==='free'\)blocks=\[/);
 assert.doesNotMatch(html,/share-scenes\.webp|loadExportAtlas/);
 assert.match(html,/id="exportPastel"[^>]*>오일파스텔/);
 assert.match(html,/id="exportLine"[^>]*>라인드로잉/);
 assert.match(html,/exportAnother'\)\.onclick=\(\)=>selectExportMode\('art',true\)/);
 assert.match(html,/if\(exportSeed===null\)exportSeed=mod\.newIllustrationSeed\(\)/);
});
