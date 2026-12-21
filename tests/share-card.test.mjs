import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cardTheme,certificationData,renderCertificationCard,THEMES} from '../share-card.mjs';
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
 assert.deepEqual(Object.keys(data),['headline','date','passage','topic','theme']);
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
test('1080 PNG artwork scene stays within its panel and contains no private text',()=>{
 const words=[],draws=[],ctx={fillRect(){},fillText(t){words.push(t)},measureText(t){return {width:t.length*29}},beginPath(){},roundRect(){},clip(){},save(){},restore(){},drawImage(...args){draws.push(args)}};
 const canvas={getContext:()=>ctx};
 for(let i=0;i<6;i++){
  const data=certificationData({done:true,topic:'말씀 제목',passage:'미가 4:1~5',freeNote:'PRIVATE'},'2026-12-21',i);
  renderCertificationCard(canvas,data,{width:1536,height:1024});
  assert.equal(canvas.width,1080);assert.equal(canvas.height,1350);
  const [,sx,sy,cw,ch]=draws.at(-1);assert.ok(sx>=data.theme%3*512&&sx+cw<=(data.theme%3+1)*512);assert.ok(sy>=Math.floor(data.theme/3)*512&&sy+ch<=(Math.floor(data.theme/3)+1)*512);
 }
 assert.ok(words.includes('오늘 묵상 완료!'));assert.ok(!words.includes('PRIVATE'));assert.ok(!words.includes('오늘도 말씀 앞에 머물렀습니다.'));
});
test('both guided and free modes open the shared export chooser, and stale previews are invalidated',()=>{
 assert.equal((html.match(/onclick="exportImage\(\)"/g)||[]).length,2);
 assert.match(html,/id="exportDialog"/);assert.match(html,/id="exportArt" aria-pressed="false"/);
 assert.match(html,/exportArt'\).disabled=rec\(\).done!==true/);
 assert.match(html,/function closeExportDialog\(\)\{\+\+exportGeneration;clearExportPreview/);
 assert.match(html,/if\(!currentExport\(generation\)\)return;if\(!blob\)/);
 assert.match(html,/if\(r.mode==='free'\)blocks=\[/);
 assert.ok(fs.statSync(new URL('../assets/share-scenes.webp',import.meta.url)).size<600000);
});
