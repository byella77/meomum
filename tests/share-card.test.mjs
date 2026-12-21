import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {cardTheme,certificationData,renderCertificationCard,THEMES,newIllustrationSeed,dailyIllustrationSeed,CERTIFICATION_FORMATS,CARD_PALETTES,ARTWORK_MOTIFS,chooseArtwork,artworkBounds,artworkPlacement} from '../share-card.mjs';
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
 assert.deepEqual(Object.keys(data),['headline','date','passage','topic','theme','motif','seed','style']);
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
const fakePixels=new Uint8ClampedArray(1280*1280*4);
for(let y=300;y<800;y++)for(let x=250;x<750;x++)fakePixels[(y*1280+x)*4+3]=255;
function draw(data,format){
 const words=[],positions=[];let digest=2166136261;const add=(...v)=>{for(const ch of v.join('|')){digest^=ch.charCodeAt(0);digest=Math.imul(digest,16777619)}};
 const ctx=new Proxy({fillText(t,x,y){words.push(t);positions.push({text:t,x,y,align:this.textAlign,size:Number(/([0-9]+)px/.exec(this.font)?.[1])});add(t,x,y)},measureText(t){const size=Number(/([0-9]+)px/.exec(this.font)?.[1])||29;return {width:t.length*size*.86}},getImageData(){return {data:fakePixels}},drawImage(layer,...args){add("drawImage",...args)}},{get(o,k){return k in o?o[k]:(...v)=>add(k,...v)},set(o,k,v){o[k]=v;add(k,v);return true}});
 const canvas={getContext:()=>ctx,ownerDocument:{createElement:()=>({getContext:()=>ctx})}};renderCertificationCard(canvas,data,format);
 return {words,positions,width:canvas.width,height:canvas.height,digest};
}
test('every theme draws an original 1080x1920 story and 1080x1350 feed card without images or private text',()=>{
 for(let i=0;i<6;i++){
  const data={...certificationData({done:true,topic:'말씀 제목',passage:'미가 4:1~5',freeNote:'PRIVATE'},'2026-12-21',i,false,1234),theme:i,motif:0};
  const result=draw(data);
  assert.equal(result.width,1080);assert.equal(result.height,1920);
  const feed=draw(data,"feed");assert.equal(feed.width,1080);assert.equal(feed.height,1350);
  assert.ok(result.words.includes('오늘 묵상')&&result.words.includes('완료!'));assert.ok(!result.words.includes('PRIVATE'));
  assert.ok(!result.words.includes('오늘도 말씀 앞에 머물렀습니다.'));
 }
});
test('different seeds really draw different compositions, not a reused illustration; same seed preserves a preview',()=>{
 const r={done:true,topic:'평화',passage:'미가 4:1~5'};
 const one=certificationData(r,'2026-12-21',0,true,123);
 const two=certificationData(r,'2026-12-21',0,true,124);
 const removedStyle=certificationData(r,'2026-12-21',0,true,123,'line');
 assert.equal(one.theme,two.theme);
 assert.equal(draw(one).digest,draw(one).digest);
 assert.notEqual(draw(one).digest,draw(two).digest);
 assert.equal(removedStyle.style,'pastel');assert.equal(draw(one).digest,draw(removedStyle).digest);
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
 assert.doesNotMatch(html,/exportPastel|exportLine|라인드로잉|export-styles/);
 assert.match(html,/exportAnother'\)\.onclick=\(\)=>selectExportMode\('art',true\)/);
 assert.match(html,/if\(exportSeed===null\)exportSeed=exportArtwork\?mod\.newIllustrationSeed\(\):mod\.dailyIllustrationSeed\(date\)/);
});

test('actual alpha bounds exclude empty margins and preserve the illustration aspect ratio at exact center',()=>{
 const pixels=new Uint8ClampedArray(8*10*4);
 for(let y=2;y<=7;y++)for(let x=3;x<=6;x++)pixels[(y*8+x)*4+3]=255;
 pixels[3]=10;
 const bounds=artworkBounds(pixels,8,10);
 assert.deepEqual(bounds,{x:3,y:2,width:4,height:6});
 for(const layout of Object.values(CERTIFICATION_FORMATS)){
  const p=artworkPlacement(bounds,layout);
  assert.equal(p.x+p.width/2,layout.width/2);
  assert.equal(p.y+p.height/2,layout.height/2);
  assert.ok(Math.abs(p.width/p.height-4/6)<1e-9);
  assert.ok(p.width<=layout.artWidth&&p.height<=layout.artHeight);
 }
});
test('the export chooser defaults to story and keeps the illustration seed on ratio changes',()=>{
 assert.match(html,/exportFormat='story'/);
 assert.match(html,/id="exportStory"/);
 assert.match(html,/id="exportFeed"/);
 assert.match(html,/exportFormat='feed';updateExportFormat\(\);selectExportMode\('art',false\)/);
 assert.match(html,/exportFormat='story';updateExportFormat\(\);selectExportMode\('art',false\)/);
});

test('picture diary uses six matching paper colors and aligns all captions to common margins',()=>{
 assert.equal(CARD_PALETTES.length,THEMES.length);
 assert.equal(new Set(CARD_PALETTES.map(p=>p.background)).size,THEMES.length);
 const data=certificationData({done:true,topic:'하나님이 친히 이루시는 평화',passage:'미가 4:1~5'},'2026-12-21',0,true,1234);
 for(const [format,l] of Object.entries(CERTIFICATION_FORMATS)){
  const result=draw(data,format);
  const [date,brand,head,complete,passage,topic]=result.positions;
  assert.equal(date.x,l.left);assert.equal(brand.x,l.right);assert.equal(brand.align,'right');
  assert.equal(date.y,brand.y);assert.equal(head.x,l.left);assert.equal(complete.x,l.left);
  assert.equal(head.text+' '+complete.text,'오늘 묵상 완료!');
  assert.ok(head.size>topic.size&&topic.size>passage.size);
  assert.equal(passage.x,l.left);assert.equal(topic.x,l.left);assert.ok(topic.y>passage.y);
  assert.ok(complete.y+complete.size/2<(l.height-l.matHeight)/2);
  assert.ok(passage.y-passage.size/2>(l.height+l.matHeight)/2);
  const long=draw({...data,topic:'하나님의 약속과 신실하심을 기억하며 말씀을 따라 걸어가는 소망과 믿음의 삶을 묵상하고 하나님을 더욱 신뢰하며 나아감 '.repeat(2),passage:'고린도전서 13:1~13'},format);
  for(const p of long.positions.slice(4)){
   assert.equal(p.x,l.left);assert.ok(p.y+p.size/2<=l.maxMetadataY-l.ruleGap+3);
   assert.ok(p.text.length*p.size*.86<=l.right-l.left+1);
  }
 }
});

test('literal Bible elements outrank the topic and abstract theme; regeneration preserves passage relevance',()=>{
 const date='2026-12-21',record={done:true,passage:'미가 4:1~5',bible:'민족들이 산들의 꼭대기에 모이고 각 사람이 자기 포도나무 아래와 자기 무화과나무 아래에 앉을 것이라',topic:'사랑과 꽃의 은혜',freeNote:'PRIVATE_MARKER'};
 const found=new Set();
 for(let seed=0;seed<100;seed++){
  const a=chooseArtwork(record,date,0,seed),name=ARTWORK_MOTIFS[a.theme][a.motif];
  assert.ok(['mountains','grapes','fig'].includes(name),name);
  found.add(name);
  const next=chooseArtwork(record,date,0,seed,a);
  assert.notDeepEqual(next,a);
 }
 assert.equal(found.size,3);
 for(let seed=0;seed<20;seed++){const a=chooseArtwork({bible:'예배를 드리는 모양을 보며 이삭의 아들 야곱이 백향목 아래에 있었다'},date,0,seed);assert.equal(ARTWORK_MOTIFS[a.theme][a.motif],'cedar')}
 const candle=chooseArtwork({bible:'등불을 켜서',topic:'떡과 양식'},date,0,76);
 assert.equal(ARTWORK_MOTIFS[candle.theme][candle.motif],'candle');
 for(const [bible,expected] of [['잃은 양을 찾고','sheep'],['물고기 두 마리','fish'],['십자가를 지고','cross'],['백향목처럼 자라리로다','cedar'],['향유를 부으니','ointment']]){const result=chooseArtwork({bible},date,0,123);assert.equal(ARTWORK_MOTIFS[result.theme][result.motif],expected)}
 const d=certificationData(record,date,0,true,123);
 assert.ok(!JSON.stringify(d).includes('PRIVATE_MARKER'));assert.ok(!JSON.stringify(d).includes(record.bible));
});
test('all 36 biblical or symbolic illustration subjects render in both ratios',()=>{
 assert.equal(ARTWORK_MOTIFS.flat().length,36);assert.equal(new Set(ARTWORK_MOTIFS.flat()).size,36);
 const data=certificationData({done:true,topic:'말씀 제목',passage:'미가 4:1~5'},'2026-12-21',0,true,1234);
 for(let theme=0;theme<6;theme++)for(let motif=0;motif<ARTWORK_MOTIFS[theme].length;motif++){
  const story=draw({...data,theme,motif},'story'),feed=draw({...data,theme,motif},'feed');
  assert.equal(story.height,1920);assert.equal(feed.height,1350);
  assert.ok(story.words.includes('완료!')&&feed.words.includes('완료!'));
 }
 assert.match(html,/if\(!isNewDrawing&&exportArtwork\)\{data.theme=exportArtwork.theme;data.motif=exportArtwork.motif\}/);
});

test('the default drawing has a different pseudo-random seed on each date, and is stable for the same date',()=>{
 const days=Array.from({length:365},(_,i)=>new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10));
 assert.equal(new Set(days.map(dailyIllustrationSeed)).size,days.length);
 assert.equal(dailyIllustrationSeed('2026-12-21'),dailyIllustrationSeed('2026-12-21'));
 assert.notEqual(dailyIllustrationSeed('2026-12-21'),dailyIllustrationSeed('2026-12-22'));
 const a=chooseArtwork({bible:'물고기',bibleRef:'요한복음 6:1',passage:'미가 4:1~5',topic:'무화과'},'2026-12-21',0,1);
 assert.equal(ARTWORK_MOTIFS[a.theme][a.motif],'fig');
});
