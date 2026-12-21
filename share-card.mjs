// Privacy-first, locally drawn illustration. No private note is transmitted or rendered.
const themes=[
 {id:'peace',words:/평화|화평|안식|쉼|평안|화목|화해|고요|전쟁/gu},
 {id:'guidance',words:/인도|길|순종|따르|말씀대로|지혜|길을/gu},
 {id:'faithfulness',words:/신실|신뢰|믿음|의지|언약|약속|충성/gu},
 {id:'renewal',words:/회복|회개|새로|새싹|변화|자라|돌아가|성장/gu},
 {id:'hope',words:/소망|희망|두려|고난|어둠|기다|빛|위로/gu},
 {id:'grace',words:/은혜|긍휼|자비|사랑|용서|감사|선하|구원/gu}
];
export const THEMES=Object.freeze(themes.map(t=>t.id));
export const CARD_HEADLINE='오늘 묵상 완료!';
function hash(s){let h=2166136261;for(const c of String(s)){h^=c.codePointAt(0);h=Math.imul(h,16777619)}return h>>>0;}
function score(text,regex){return Math.min(5,[...String(text||'').matchAll(regex)].length)}
export function cardTheme(record,date,offset=0){
 const personal=['god','human','response','lesson','apply','reflection','freeNote'].map(k=>typeof record[k]==='string'?record[k]:'').join(' ');
 const publicText=[record.topic,record.bible].filter(x=>typeof x==='string').join(' ');
 const ranked=themes.map((t,i)=>({i,score:score(personal,t.words)*7+score(publicText,t.words),tie:hash(date+'|'+t.id)})).sort((a,b)=>b.score-a.score||a.tie-b.tie);
 return ranked[((offset%ranked.length)+ranked.length)%ranked.length].i;
}
// 36 hand-drawn, seed-varied motifs. Match concrete objects in the actual
// passage first; fall back to a theme only when the text contains no motif.
const motifs=[
 [{id:'olive',match:/감람나무|감람 열매|올리브/gu},{id:'dove',match:/비둘기/gu},{id:'water',match:/시냇물|시내에|시내가|시내를|잔잔한 물|강물|생수|샘물|샘이/gu},{id:'shelter',match:/장막|초막|피난처|집에 거하|집 아래/gu},{id:'sheep',match:/양 떼|양떼|어린 양|잃은 양|(?:^|[^\p{L}])(?:양을|양의|양과|양들)/gu},{id:'boat',match:/나룻배|(?:^|[^\p{L}])(?:배에|배를|배에서|배가 떠|배 위에)/gu}],
 [{id:'candle',match:/촛불|등불|등잔대/gu},{id:'oil-lamp',match:/등잔(?!대)|기름 병/gu},{id:'path',match:/길을 가|길을 걷|길로 인도|주의 길|길을 행|그 길로|길을 배우/gu},{id:'scroll',match:/두루마리|책을 펴|율법책|책에 기록/gu},{id:'staff',match:/지팡이|막대기/gu},{id:'tablets',match:/돌판|두 판|십계명/gu}],
 [{id:'grapes',match:/포도나무|포도원|포도송이|포도 열매/gu},{id:'wheat',match:/밀 이삭|밀알|보리|곡식|추수|이삭을 줍|이삭을 자르|이삭을 비벼/gu},{id:'fig',match:/무화과/gu},{id:'anchor',match:/닻을|닻과|닻이/gu},{id:'fish',match:/물고기|고기를 잡|그물을 던/gu},{id:'cedar',match:/백향목|큰 나무|푸른 나무/gu}],
 [{id:'sprout',match:/싹이|새싹|순이 나|가지가 나|싹을|움이/gu},{id:'seeds',match:/씨앗|씨를 뿌|씨가|씨 뿌리는|씨를 심/gu},{id:'jug',match:/물동이|항아리|물 항아리|물그릇/gu},{id:'lily',match:/백합화|백합|나리꽃/gu},{id:'well',match:/우물|우물가/gu},{id:'temple',match:/성전|여호와의 전|하나님의 전/gu}],
 [{id:'sunrise',match:/해가 뜨|해가 솟|새벽|아침 햇살/gu},{id:'stars',match:/별처럼|별들이|별을|하늘의 별|별빛/gu},{id:'rainbow',match:/무지개/gu},{id:'mountains',match:/산들의|산들 위|산 위에|산에 오르|산 꼭대기|시온 산|산들의 꼭대기/gu},{id:'cross',match:/십자가/gu},{id:'desert',match:/광야|사막|메마른 땅/gu}],
 [{id:'flowers',match:/꽃이 피|꽃을 피|들꽃|꽃들이|꽃과/gu},{id:'heart',match:/마음을 다하|온 마음|마음으로 사랑/gu},{id:'cup',match:/잔을|잔이|잔에|잔과|잔은/gu},{id:'bread',match:/떡을|떡이|떡과|떡 다섯|빵을|양식/gu},{id:'pomegranate',match:/석류/gu},{id:'ointment',match:/향유|옥합/gu}]
];
export const ARTWORK_MOTIFS=Object.freeze(motifs.map(group=>Object.freeze(group.map(m=>m.id))));
export function chooseArtwork(record,date,offset=0,seed=0,avoid=null){
 const normalizeRef=v=>String(v||'').replace(/\s/g,'').replace(/[–—～]/g,'~');
 const samePassage=!record.bibleRef||!record.passage||normalizeRef(record.bibleRef)===normalizeRef(record.passage);
 const bible=samePassage&&typeof record.bible==='string'?record.bible:'';
 const topic=typeof record.topic==='string'?record.topic:'';
 const matches=[];
 for(let theme=0;theme<motifs.length;theme++)for(let motif=0;motif<motifs[theme].length;motif++){
  const {match,id}=motifs[theme][motif];
  const bibleWeight=score(bible,match),topicWeight=score(topic,match);
  if(bibleWeight||topicWeight)matches.push({theme,motif,bibleWeight,topicWeight,abstract:id==='heart'});
 }
 const preferred=cardTheme({...record,bible},date,offset);
 // A concrete image actually named in the passage takes priority over a title
 // match or an abstract theme. The heart is a symbolic fallback.
 let candidates=matches.filter(x=>x.bibleWeight&&!x.abstract);
 if(!candidates.length)candidates=matches.filter(x=>x.topicWeight&&!x.abstract);
 if(!candidates.length)candidates=matches.filter(x=>x.bibleWeight||x.topicWeight);
 if(candidates.length)candidates=candidates.map(x=>({...x,weight:Math.max(1,x.bibleWeight*10+x.topicWeight*2)}));
 else candidates=motifs[preferred].map((_,motif)=>({theme:preferred,motif,weight:1}));
 // On regeneration, try another literal passage element; when the passage
 // names only one object, keep it and redraw it with a different seed.
 const alternatives=candidates.filter(x=>!avoid||x.theme!==avoid.theme||x.motif!==avoid.motif);
 if(alternatives.length)candidates=alternatives;
 const ranked=candidates.map(x=>({...x,priority:x.weight+(x.theme===preferred?2:0)})).sort((a,b)=>b.priority-a.priority);
 // Weighted, deterministic choice. Every matching concrete object is eligible.
 const total=ranked.reduce((n,x)=>n+x.priority,0);
 let n=hash(date+'|'+(seed>>>0)+'|'+offset)%total;
 for(const x of ranked){if(n<x.priority)return {theme:x.theme,motif:x.motif};n-=x.priority}
 return {theme:preferred,motif:0};
}
// Select verbatim, numbered verses from the current passage only. Never use
// private notes, highlights, guessed text, or an unrelated cached passage.
export function selectKeyVerse(record){
 const normalize=v=>String(v||'').replace(/\s/g,'').replace(/[–—～]/g,'~');
 const ref=normalize(record?.passage),cached=normalize(record?.bibleRef);
 if(!ref||(cached&&cached!==ref)||typeof record?.bible!=='string')return null;
 const m=ref.match(/^(.+?)(\d+):(\d+)(?:[~-](?:(\d+):)?(\d+))?$/);
 if(!m)return null;
 const book=m[1],start=+m[2],end=+(m[4]||m[2]),first=+m[3],last=+(m[5]||m[3]);
 const rows=record.bible.split(/\n/).map(line=>line.trim().match(/^(?:(\d+):)?(\d+)[.\s]+(.+)$/)).filter(Boolean).map(x=>({chapter:x[1]?+x[1]:start,verse:+x[2],text:x[3].trim()})).filter(x=>x.chapter>=start&&x.chapter<=end&&x.verse>0&&(x.chapter!==start||x.verse>=first)&&(x.chapter!==end||x.verse<=last)&&x.text);
 if(!rows.length)return null;
 // Human-curated passage-specific choice when available; semantic keyword scoring otherwise.
 const curated={'미가4:1~5':'4:4','미4:1~5':'4:4'};
 const selected=rows.find(x=>curated[ref]===x.chapter+':'+x.verse);
 const topic=String(record.topic||''),words=topic.match(/[가-힣]{2,}/g)||[];
 const themeScores=themes.map(t=>score(topic,t.words)),max=Math.max(...themeScores);
 const rank=x=>{
  const direct=words.reduce((n,w)=>n+(x.text.includes(w)?4:x.text.includes(w.slice(0,2))?1:0),0);
  const thematic=themes.reduce((n,t,i)=>n+(themeScores[i]===max&&max>0?score(x.text,t.words)*3:0),0);
  const pivotal=score(x.text,/하나님|여호와|주께서|주님|그리스도|예수|말씀|이르시되|아멘/gu);
  return direct+thematic+pivotal*.5+Math.min(x.text.length,60)/100-(x.text.length>200?1:0);
 };
 const best=selected||rows.slice().sort((a,b)=>rank(b)-rank(a)||a.chapter-b.chapter||a.verse-b.verse)[0];
 return {text:best.text,reference:book+' '+best.chapter+':'+best.verse};
}
export function certificationData(record,date,offset=0,showTopic=true,seed=dailyIllustrationSeed(date),avoid=null){
 if(record?.done!==true||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
 const publicText=v=>typeof v==='string'?v.trim().replace(/\s+/g,' ').slice(0,180):'';
 const {theme,motif}=chooseArtwork({topic:record.topic,bible:record.bible,bibleRef:record.bibleRef,passage:record.passage},date,offset,seed,avoid);
 const verse=selectKeyVerse(record);
 return {headline:CARD_HEADLINE,date,passage:publicText(record.passage),topic:showTopic?publicText(record.topic):'',theme,motif,seed:seed>>>0,style:'pastel',...(verse?{verse}:{})};
}
const FONT='"Pretendard","Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif';
const PAPER='#FCFAF5',INK='#263D30',BRAND='#31563D';
// A soft, theme-matched paper palette. Private notes only influence the theme,
// never the printable text. The date, title and passage are the only metadata.
export const CARD_PALETTES=Object.freeze([
 Object.freeze({background:'#E5EBDF',caption:'#566A56',rule:'#B6C2B0',grain:'#657A5D'}), // olive
 Object.freeze({background:'#E6EDF1',caption:'#516C7B',rule:'#B3C3CD',grain:'#638394'}), // candle
 Object.freeze({background:'#F4EBE2',caption:'#806B65',rule:'#CBBAB0',grain:'#9A786D'}), // grapes
 Object.freeze({background:'#F0E8DC',caption:'#796446',rule:'#C8B89E',grain:'#987F5D'}), // sprout
 Object.freeze({background:'#F6EDD5',caption:'#796A45',rule:'#D6C7A2',grain:'#A18B53'}), // sunrise
 Object.freeze({background:'#F2E5E7',caption:'#80636A',rule:'#CDB5BE',grain:'#9A7883'})  // flowers
]);
const EXTRA_PALETTES=[
 {background:'#E1D8EB',caption:'#655477',rule:'#B6A5C6',grain:'#8C799D'},
 {background:'#E5C6B5',caption:'#714D40',rule:'#B58C76',grain:'#9C7869'},
 {background:'#D4DECB',caption:'#445D3B',rule:'#9CB48D',grain:'#637E5D'}
];
export function paletteForCard(data){
 const subject=ARTWORK_MOTIFS[data.theme]?.[data.motif||0];
 if(['grapes','fig','stars','ointment'].includes(subject))return EXTRA_PALETTES[0];
 if(['jug','oil-lamp','pomegranate','desert'].includes(subject))return EXTRA_PALETTES[1];
 if(['olive','cedar','sprout','seeds','lily'].includes(subject))return EXTRA_PALETTES[2];
 return CARD_PALETTES[data.theme];
}
export const CERTIFICATION_FORMATS=Object.freeze({
 story:Object.freeze({width:1080,height:1920,left:112,right:968,headerY:268,headlineY:395,headlineSize:68,artWidth:670,artHeight:565,matWidth:780,matHeight:625,metadataY:1200,topicSize:40,refSize:31,maxMetadataY:1655}),
 feed:Object.freeze({width:1080,height:1350,left:100,right:980,headerY:95,headlineY:210,headlineSize:60,artWidth:630,artHeight:440,matWidth:730,matHeight:480,metadataY:810,topicSize:36,refSize:29,maxMetadataY:1250})
});
function font(ctx,size,weight){ctx.font=weight+' '+size+'px '+FONT}
function wrap(ctx,text,width,size,weight){
 font(ctx,size,weight);
 const out=[];let line='';
 // Keep Korean words together whenever possible. Split only oversized words.
 for(const word of String(text||'').trim().split(/\s+/).filter(Boolean)){
  if(ctx.measureText(word).width>width){
   if(line){out.push(line);line=''}
   for(const ch of word){if(line&&ctx.measureText(line+ch).width>width){out.push(line);line=''}line+=ch}
   continue;
  }
  const next=line?line+' '+word:word;
  if(line&&ctx.measureText(next).width>width){out.push(line);line=word}else line=next;
 }
 if(line)out.push(line);return out;
}
function fitText(ctx,text,width,preferred,minimum,weight,maxLines){
 for(let size=preferred;size>=minimum;size--){
  const out=wrap(ctx,text,width,size,weight);
  if(out.length<=maxLines)return {size,lines:out};
 }
 const out=wrap(ctx,text,width,minimum,weight).slice(0,maxLines);
 if(out.length){let last=out.at(-1);while(last&&ctx.measureText(last+'…').width>width)last=last.slice(0,-1);out[out.length-1]=last+'…'}
 return {size:minimum,lines:out};
}
function label(ctx,value,x,y,size,weight,color,align='left'){
 font(ctx,size,weight);ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(value,x,y);
}
function roundedPanel(ctx,x,y,w,h,r,color){
 // A pill-shaped matte with a broad radius, drawn without relying on roundRect.
 r=Math.min(r,w/2,h/2);
 ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
 ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
 ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);
 ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();
 ctx.fillStyle=color;ctx.fill();
}
function paperGrain(ctx,layout,seed,palette){
 // Fine, low-contrast paper tooth; independent from the illustration's seed stream.
 // The fixed normalized positions preserve the same character across both ratios.
 const grain=rng(seed^0x51ed270b);
 ctx.save();
 const count=Math.round(layout.width*layout.height/86);
 for(let i=0;i<count;i++){
  const x=grain()*layout.width,y=grain()*layout.height;
  const light=grain()<.62;
  ctx.fillStyle=light?'#FFFFFF':palette.grain;
  ctx.globalAlpha=light?.12+grain()*.12:.025+grain()*.055;
  const w=.55+grain()*2.2,h=.55+grain()*1.4;
  ctx.fillRect(x,y,w,h);
 }
 ctx.restore();
}
// Scan only alpha, so the optical placement depends on the actual illustration
// (including its glimmers), not on the arbitrary original scene square.
export function artworkBounds(rgba,width,height){
 let left=width,right=-1,top=height,bottom=-1;
 for(let y=0;y<height;y++){
  for(let x=0;x<width;x++){
   if(rgba[(y*width+x)*4+3]>16){if(x<left)left=x;if(x>right)right=x;if(y<top)top=y;if(y>bottom)bottom=y}
  }
 }
 return right<left?null:{x:left,y:top,width:right-left+1,height:bottom-top+1};
}
export function artworkPlacement(bounds,layout){
 if(!bounds||bounds.width<=0||bounds.height<=0)throw Error('Empty illustration');
 const scale=Math.min(layout.artWidth/bounds.width,layout.artHeight/bounds.height);
 const width=bounds.width*scale,height=bounds.height*scale;
 return {x:(layout.width-width)/2,y:(layout.artCenterY??layout.height/2)-height/2,width,height};
}
function paintArtwork(canvas,data,ctx,layout){
 const layer=canvas.ownerDocument?.createElement?.('canvas')??(typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(1280,1280):null);
 if(!layer)throw Error('Canvas artwork unavailable');
 layer.width=1280;layer.height=1280;
 const drawing=layer.getContext('2d',{willReadFrequently:true});
 drawing.translate(140,140);paintScene(drawing,data);
 const bounds=artworkBounds(drawing.getImageData(0,0,1280,1280).data,1280,1280);
 const p=artworkPlacement(bounds,layout);
 ctx.drawImage(layer,bounds.x,bounds.y,bounds.width,bounds.height,p.x,p.y,p.width,p.height);
 return p;
}
export function renderCertificationCard(canvas,data,format='story',texture=null){
 if(!data||!Number.isInteger(data.theme)||data.theme<0||data.theme>=THEMES.length)throw Error('Invalid certification data');
 const base=CERTIFICATION_FORMATS[format];if(!base)throw Error('Invalid certification format');
 const palette=paletteForCard(data),story=format==='story',cx=base.width/2,width=base.right-base.left;
 canvas.width=base.width;canvas.height=base.height;const ctx=canvas.getContext('2d');
 ctx.fillStyle=palette.background;ctx.fillRect(0,0,base.width,base.height);
 // Real raster paper texture, composited into the exported PNG. Fall back gracefully offline.
 if(texture?.naturalWidth&&texture?.naturalHeight){
  ctx.save();ctx.globalCompositeOperation='multiply';ctx.globalAlpha=.78;
  const scale=Math.max(base.width/texture.naturalWidth,base.height/texture.naturalHeight);
  const w=texture.naturalWidth*scale,h=texture.naturalHeight*scale;
  ctx.drawImage(texture,(base.width-w)/2,(base.height-h)/2,w,h);ctx.restore();
 }else paperGrain(ctx,base,data.seed,palette);
 label(ctx,data.date.replaceAll('-','.'),base.left,base.headerY,34,'500',palette.caption);
 label(ctx,'머묾.',base.right,base.headerY,45,'700',BRAND,'right');
 label(ctx,CARD_HEADLINE,cx,base.headlineY,base.headlineSize,'700',INK,'center');
 const refs=fitText(ctx,data.passage,width,base.refSize,23,'500',2);
 const topics=fitText(ctx,data.topic,width,base.topicSize,26,'700',3);
 const top=base.headlineY+base.headlineSize/2+36,bottom=base.maxMetadataY;
 const refHeight=refs.lines.length*refs.size*1.25;
 const topicHeight=topics.lines.length*topics.size*1.28;
 const metadataHeight=refHeight+topicHeight+(refs.lines.length&&topics.lines.length?15:0);
 let verseSize=story?36:32,verseLines=[],verseHeight=0;
 if(data.verse?.text){
  const budget=Math.floor((bottom-top)*.45);
  for(;verseSize>=12;verseSize--){
   verseLines=wrap(ctx,data.verse.text,width,verseSize,'500');
   verseHeight=verseLines.length*verseSize*1.38+45;
   if(verseHeight<=budget)break;
  }
 }
 // Allocate the full text block first, then use remaining room for the art.
 const textHeight=metadataHeight+(verseLines.length?verseHeight+52:0);
 const artRoom=Math.max(90,bottom-top-textHeight-50);
 const matHeight=Math.min(base.matHeight+(verseLines.length?0:80),artRoom);
 const total=matHeight+50+textHeight;
 const y0=top+Math.max(0,(bottom-top-total)/2);
 const layout={...base,matHeight,artHeight:Math.min(base.artHeight,matHeight*.83),artCenterY:y0+matHeight/2};
 const matWidth=Math.min(base.matWidth,matHeight*1.28);
 roundedPanel(ctx,(base.width-matWidth)/2,y0,matWidth,matHeight,matHeight/2,PAPER);
 paintArtwork(canvas,data,ctx,{...layout,artWidth:Math.min(base.artWidth,matWidth*.83)});
 let y=y0+matHeight+50;
 for(const t of refs.lines){label(ctx,t,cx,y+refs.size/2,refs.size,'500',palette.caption,'center');y+=refs.size*1.25}
 if(refs.lines.length&&topics.lines.length)y+=15;
 for(const t of topics.lines){label(ctx,t,cx,y+topics.size/2,topics.size,'700',INK,'center');y+=topics.size*1.28}
 if(verseLines.length){
  y+=22;ctx.beginPath();ctx.moveTo(cx-43,y);ctx.lineTo(cx+43,y);ctx.strokeStyle=palette.rule;ctx.lineWidth=2;ctx.stroke();y+=30;
  for(const t of verseLines){label(ctx,t,cx,y+verseSize/2,verseSize,'500',INK,'center');y+=verseSize*1.38}
  label(ctx,data.verse.reference,cx,y+25,26,'500',palette.caption,'center');
 }
 return canvas;
}

// Original wax-crayon doodles: private, procedural, and drawn from a new local seed.
// A deterministic, pseudo-random default per date, so reopening the same
// date preserves the daily artwork while the next date changes its drawing.
export function dailyIllustrationSeed(date){
 const n=Number(String(date).replaceAll('-',''));
 return Number.isInteger(n)?Math.imul(n,0x9e3779b1)>>>0:hash(date);
}
export function newIllustrationSeed(){
 const words=new Uint32Array(1);
 if(globalThis.crypto?.getRandomValues)return globalThis.crypto.getRandomValues(words)[0];
 return Math.floor(Math.random()*4294967296)>>>0;
}
function rng(seed){let n=seed>>>0;return ()=>{n=(n+0x6D2B79F5)>>>0;let t=n;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
const palettes=[
 {green:'#91a976',dark:'#66865e',pink:'#e398a4',red:'#ce7470',violet:'#a49bc6',blue:'#8ba9c6',yellow:'#edcc70',orange:'#df9e68',brown:'#a58a76'},
 {green:'#a1b28a',dark:'#78936f',pink:'#dba0ad',red:'#c97072',violet:'#a29bc6',blue:'#91b6cc',yellow:'#ecc96f',orange:'#e5a471',brown:'#ad927d'},
 {green:'#a2b98b',dark:'#72916b',pink:'#eda6ad',red:'#d78179',violet:'#a89dc9',blue:'#9ab6cf',yellow:'#edd281',orange:'#e5ac79',brown:'#b09884'}
];
function paintScene(ctx,data){
 const motif=Number.isInteger(data.motif)&&data.motif>=0&&data.motif<motifs[data.theme].length?data.motif:0;
 const rand=rng(data.seed),grain=rng(data.seed^0x9e3779b9),r=(a,b)=>a+(b-a)*rand(),pick=arr=>arr[Math.floor(rand()*arr.length)];
 const C=pick(palettes),paper=PAPER;
 const angle=r(-.10,.10),dx=r(-32,32),dy=r(-45,30),zoom=r(1.06,1.22);
 ctx.save();ctx.translate(500+dx,490+dy);ctx.rotate(angle);ctx.scale(zoom,zoom);ctx.translate(-500,-490);
 // Deliberately imperfect curves. Pigment is clipped to a soft, wobbly silhouette.
 function polygon(points,c,texture=1){
  ctx.beginPath();ctx.moveTo(...points[0]);
  for(let i=1;i<=points.length;i++){const p=points[i%points.length],n=points[(i+1)%points.length];ctx.quadraticCurveTo(p[0],p[1],(p[0]+n[0])*.5,(p[1]+n[1])*.5)}
  ctx.closePath();ctx.fillStyle=c;ctx.fill();
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const p of points){minX=Math.min(minX,p[0]);minY=Math.min(minY,p[1]);maxX=Math.max(maxX,p[0]);maxY=Math.max(maxY,p[1]);}
  const w=maxX-minX,h=maxY-minY,count=Math.min(4600,Math.max(45,Math.floor(w*h*.022*texture)));
  ctx.save();ctx.clip();
  // White flecks disrupt the paint like paper tooth, rather than a digital gradient.
  for(let i=0;i<count;i++){
   const x=minX+grain()*w,y=minY+grain()*h,s=.6+grain()*3.2;
   ctx.globalAlpha=.08+grain()*.42;ctx.fillStyle=grain()<.78?paper:'#766c64';ctx.fillRect(x,y,s*(.6+grain()*1.55),s);
  }
  for(let i=0;i<Math.min(350,count/8);i++){
   const x=minX+grain()*w,y=minY+grain()*h,len=2+grain()*9;
   ctx.strokeStyle=grain()<.85?paper:'#806e61';ctx.globalAlpha=.13+grain()*.21;ctx.lineWidth=.8+grain()*2.1;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+len,y-len*.43);ctx.stroke();
  }
  ctx.restore();
 }
 function oval(x,y,rx,ry,c,tilt=0,wobble=.08){
  const points=[],n=32;
  for(let i=0;i<n;i++){const a=i*2*Math.PI/n,j=1+r(-wobble,wobble),px=Math.cos(a)*rx*j,py=Math.sin(a)*ry*j;points.push([x+px*Math.cos(tilt)-py*Math.sin(tilt),y+px*Math.sin(tilt)+py*Math.cos(tilt)])}
  polygon(points,c);
 }
 function leaf(x,y,len,width,a,c){
  const pts=[],n=16;
  for(let side of [-1,1]){for(let j=0;j<=n;j++){const t=side===-1?j/n:1-j/n,xx=t*len,yy=side*Math.sin(t*Math.PI)*width*(.84+r(0,.28));pts.push([x+xx*Math.cos(a)-yy*Math.sin(a),y+xx*Math.sin(a)+yy*Math.cos(a)])}}
  polygon(pts,c);
 }
 function wax(x,y,x2,y2,width,c){
  const vx=x2-x,vy=y2-y,len=Math.hypot(vx,vy)||1,nx=-vy/len,ny=vx/len,points=[];
  for(let side of [-1,1])for(let j=0;j<=10;j++){const t=side===-1?j/10:1-j/10,off=side*width*.5*r(.75,1.13);points.push([x+vx*t+nx*off,y+vy*t+ny*off])}
  polygon(points,c,.85);
 }
 function sparkle(x,y,s,c){
  const pts=[];
  for(let i=0;i<8;i++){const a=-Math.PI/2+i*Math.PI/4,k=i%2===0?s:s*.23;pts.push([x+Math.cos(a)*k*r(.86,1.13),y+Math.sin(a)*k*r(.86,1.13)])}
  polygon(pts,c);
 }
 function blossom(x,y,s,c,center){
  const petals=5+Math.floor(r(0,2)),a0=r(0,Math.PI*2);
  for(let i=0;i<petals;i++){const a=a0+i*Math.PI*2/petals;oval(x+Math.cos(a)*s*.64,y+Math.sin(a)*s*.64,s*.56,s*.43,c,a)}
  oval(x,y,s*.32,s*.30,center,r(-.4,.4));
 }
 function stemSegment(x0,y0,x1,y1,width,c){wax(x0,y0,x1,y1,width,c)}
 function sprig(x,y,len,tilt,leafColor){
  const ex=x+Math.sin(tilt)*len,ey=y-Math.cos(tilt)*len;
  // A gentle irregular branch made of overlapping wax strokes.
  let tx=x,ty=y;for(let i=1;i<=7;i++){const t=i/7,xx=x+(ex-x)*t+Math.sin(t*Math.PI)*r(6,17),yy=y+(ey-y)*t;stemSegment(tx,ty,xx,yy,10*(1-t*.6),C.brown);tx=xx;ty=yy}
  const n=4+Math.floor(r(0,3));
  for(let i=1;i<=n;i++){const t=i/(n+1),xx=x+(ex-x)*t,yy=y+(ey-y)*t,ls=len*r(.20,.27);
   leaf(xx,yy,ls,ls*r(.20,.28),tilt-2.03+r(-.18,.16),i%2?leafColor:C.dark);
   leaf(xx+3,yy-8,ls*r(.8,1.04),ls*.23,tilt-.93+r(-.15,.14),i%2?C.dark:leafColor);
  }
  leaf(ex,ey,len*.26,len*.06,tilt-Math.PI/2,leafColor);
 }
 function ribbonArc(cx,cy,radius,width,color,start=Math.PI,end=Math.PI*2){
  const points=[],steps=34;
  for(const sign of [1,-1])for(let i=0;i<=steps;i++){
   const a=start+(end-start)*(sign===1?i/steps:1-i/steps),rad=radius+sign*width/2+r(-2.8,2.8);
   points.push([cx+Math.cos(a)*rad,cy+Math.sin(a)*rad]);
  }
  polygon(points,color);
 }
 function drop(x,y,size,color){
  polygon([[x,y-size],[x+size*.30,y-size*.47],[x+size*.48,y+size*.02],[x+size*.26,y+size*.42],[x-size*.22,y+size*.43],[x-size*.48,y+size*.03],[x-size*.34,y-size*.46]],color);
 }
 function star(x,y,size,color){
  const p=[];for(let j=0;j<10;j++){const a=-Math.PI/2+j*Math.PI/5,k=(j%2===0?size:size*.43)*r(.94,1.06);p.push([x+Math.cos(a)*k,y+Math.sin(a)*k])}polygon(p,color);
 }
 function wave(x,y,w,h,color){
  const pts=[];for(let j=0;j<=24;j++){const t=j/24;pts.push([x+w*t,y+Math.sin(t*Math.PI*4)*h+r(-2,2)])}
  for(let j=24;j>=0;j--){const t=j/24;pts.push([x+w*t,y+Math.sin(t*Math.PI*4)*h+14+r(-2,2)])}
  polygon(pts,color);
 }
 if(motif!==0){
  const x=500+r(-24,24),y=490+r(-22,22);
  const light='#EFE6D8',cream='#E5DDC9',pale='#D3E0DC';
  const subject=ARTWORK_MOTIFS[data.theme][motif];
  if(subject==='dove'){
   // A stylized ivory dove with an olive twig, not a human or divine portrayal.
   polygon([[x-180,y+58],[x-265,y+5],[x-236,y+110],[x-285,y+155],[x-140,y+136],[x-50,y+84]],'#B6C7CB');
   oval(x-34,y+54,182,95,'#D8DFDA',-.29);
   polygon([[x-110,y+14],[x-137,y-98],[x-67,y-190],[x+22,y-144],[x+80,y-56],[x+24,y+62],[x-45,y+88]],'#E6E8DF');
   leaf(x+17,y+43,100,26,-2.36,'#A7BDB7');
   oval(x+142,y-47,67,68,'#D8DFDA');
   polygon([[x+194,y-56],[x+253,y-30],[x+198,y-16]],C.orange);
   oval(x+157,y-62,8,10,C.brown);
   wax(x+222,y-27,x+297,y-89,7,C.brown);
   leaf(x+250,y-50,55,17,-1.8,C.green);leaf(x+280,y-75,53,19,-.1,C.dark);
   sparkle(x-212,y-155,25,C.yellow);
  }else if(subject==='sheep'){
   // Soft wool curls, four little legs and a gentle face.
   for(const xx of [-116,-36,58,125]){wax(x+xx,y+65,x+xx-9,y+160,24,C.brown);oval(x+xx-8,y+162,19,10,C.brown)}
   const wool='#DED8CB',shadow='#C8BFB0';
   oval(x-36,y+10,165,101,wool);
   for(const p of [[-162,-9],[-119,-63],[-51,-82],[22,-74],[95,-46],[125,15],[62,65],[-15,78],[-90,66],[-149,52]]){
    oval(x+p[0],y+p[1],56+r(-9,8),46+r(-7,8),p[1]>35?shadow:wool,r(-.3,.3));
   }
   oval(x+100,y-29,60,75,'#A8917B',-.17);
   oval(x+144,y-48,31,17,'#A8917B',-.48);oval(x+55,y-46,30,17,'#A8917B',.42);
   oval(x+103,y-88,39,28,wool);oval(x+132,y-32,6,8,C.brown);oval(x+148,y+4,7,5,C.brown);
   leaf(x-224,y+142,52,19,-1.1,C.green);sparkle(x+216,y-97,24,C.yellow);
  }else if(subject==='boat'){
   wave(x-244,y+137,488,13,C.blue);wave(x-188,y+177,370,8,'#AFC7D2');
   polygon([[x-218,y+27],[x+208,y+27],[x+129,y+126],[x-139,y+129]],C.brown);
   wax(x-169,y+46,x+167,y+46,18,C.orange);
   wax(x-17,y+30,x-17,y-196,14,C.brown);
   polygon([[x-19,y-191],[x-30,y-184],[x-172,y-4],[x-184,y+7],[x-32,y+9],[x-19,y+5]],'#E6D8B9');polygon([[x-11,y-168],[x+2,y-159],[x+165,y-4],[x+180,y+9],[x+1,y+9],[x-11,y+5]],C.blue);
   sparkle(x+205,y-125,22,C.yellow);
  }else if(subject==='water'){
   // A little river and reeds, with soft curved colored strokes.
   oval(x,y+29,237,128,'#B7CCD5',-.13);
   wave(x-215,y+7,422,13,C.blue);wave(x-168,y+54,346,9,'#D8E3E7');wave(x-104,y+93,219,7,'#7599B7');
   for(let j=0;j<3;j++){const xx=x-202+j*22;wax(xx,y-17,xx-20+j*8,y-121-r(0,45),9,C.dark);leaf(xx-4,y-41,77,18,-2.0,C.green)}
   leaf(x+142,y-18,86,33,-.5,C.green);leaf(x+135,y-15,70,27,-2.3,C.dark);
   sparkle(x+116,y-126,26,C.yellow);sparkle(x-4,y-121,14,C.yellow);
  }else if(subject==='shelter'){
   polygon([[x-166,y-6],[x-6,y-170],[x+174,y-9],[x+174,y+170],[x-170,y+170]],cream);
   polygon([[x-210,y-10],[x-13,y-205],[x+213,y-7],[x+174,y+23],[x-9,y-143],[x-166,y+22]],C.red);
   polygon([[x-36,y+73],[x-36,y+7],[x+33,y+8],[x+33,y+169],[x-35,y+169]],C.brown);
   polygon([[x+67,y+29],[x+126,y+29],[x+126,y+91],[x+67,y+91]],C.blue);
   wax(x+97,y+35,x+97,y+86,7,cream);wax(x+71,y+60,x+122,y+60,7,cream);
   sprig(x-205,y+172,120,-.19,C.green);sparkle(x+233,y-127,27,C.yellow);
  }else if(subject==='oil-lamp'){
   // An ancient-looking terracotta vessel with a small warm flame.
   oval(x-24,y+92,203,88,C.orange,-.08);oval(x-18,y+61,175,50,C.brown,-.08);
   polygon([[x+79,y+36],[x+215,y+17],[x+250,y+42],[x+196,y+84],[x+126,y+101]],C.orange);
   ribbonArc(x-165,y+54,55,22,C.red,Math.PI/2,Math.PI*1.72);
   wax(x+225,y+41,x+229,y+9,11,C.brown);
   polygon([[x+228,y-131],[x+263,y-78],[x+271,y-34],[x+248,y+5],[x+210,y+5],[x+187,y-31],[x+209,y-85]],C.yellow);
   oval(x+230,y-34,19,31,C.orange);sparkle(x+134,y-104,25,C.yellow);sparkle(x-126,y-96,18,C.pink);
  }else if(subject==='path'){
   polygon([[x-246,y+137],[x-202,y-23],[x-84,y-111],[x+42,y-33],[x+181,y-114],[x+243,y+116],[x+166,y+184],[x-170,y+184]],C.green);
   polygon([[x-242,y+122],[x-147,y+24],[x-41,y-20],[x+88,y+18],[x+228,y+91],[x+213,y+171],[x+119,y+206],[x-131,y+207]],C.dark);
   polygon([[x-43,y+206],[x-1,y+134],[x+67,y+54],[x+110,y-7],[x+124,y-24],[x+132,y-10],[x+110,y+58],[x+59,y+143],[x+99,y+208]],'#E8D4AC');
   oval(x-111,y-145,57,57,C.yellow);sparkle(x+211,y-139,22,C.yellow);
  }else if(subject==='scroll'){
   polygon([[x-162,y-148],[x+158,y-148],[x+177,y+136],[x-150,y+136]],'#E5D4B4');
   oval(x-155,y-150,35,43,C.brown);oval(x+153,y-150,35,43,C.brown);
   wax(x-157,y-150,x+154,y-150,51,C.orange);
   wax(x-161,y+140,x+170,y+140,55,C.orange);
   for(let j=0;j<4;j++)wax(x-90,y-79+j*47,x+92-r(0,42),y-79+j*47,9,'#AC9477');
   leaf(x+110,y+36,85,26,-.7,C.green);sparkle(x+220,y-100,28,C.yellow);
  }else if(subject==='staff'){
   wax(x+33,y+190,x-39,y-109,24,C.brown);
   ribbonArc(x+24,y-90,63,24,C.brown,Math.PI,Math.PI*2);
   wax(x+87,y-91,x+80,y-48,21,C.brown);
   leaf(x-105,y+111,123,36,-2.08,C.green);leaf(x-77,y+95,115,32,-.83,C.dark);
   sparkle(x+147,y-125,30,C.yellow);
  }else if(subject==='tablets'){
   for(const side of [-1,1]){const xx=x+side*89;
    polygon([[xx-82,y+155],[xx-82,y-103],[xx-70,y-141],[xx-28,y-165],[xx+29,y-165],[xx+71,y-142],[xx+82,y-102],[xx+82,y+155]],side<0?'#BEB6AA':'#CCC4B8');
    for(let j=0;j<5;j++)wax(xx-43,y-80+j*47,xx+37-r(0,12),y-80+j*47,8,'#958D82');
   }
   sparkle(x+227,y-108,25,C.yellow);
  }else if(subject==='wheat'){
   for(let k=-1;k<=1;k++){const xx=x+k*104,tilt=k*.18+r(-.08,.08),top=y-174+r(-23,21);
    wax(x+k*35,y+196,xx,top,13,C.brown);
    for(let j=0;j<6;j++){const yy=top+28+j*36,px=xx+(y-yy)*tilt*.18;
     oval(px-25,yy,17,36,C.yellow,-.55);oval(px+24,yy+9,19,35,C.orange,.55)}
    leaf(xx,top+12,58,18,-1.57,C.yellow);
   }
   wax(x-66,y+126,x+65,y+127,24,C.red);sparkle(x+191,y-142,24,C.yellow);
  }else if(subject==='fig'){
   // Rounded purple-green figs with the intact leaf and branch.
   wax(x,y-165,x+15,y+163,18,C.brown);
   leaf(x,y-100,173,67,-2.88,C.dark);leaf(x+6,y-113,174,69,-.25,C.green);
   for(let j=0;j<3;j++){const xx=x+(j-1)*121,yy=y+(j%2)*52;
    wax(x+3,y-28,xx,yy-65,10,C.brown);
    polygon([[xx,yy-90],[xx+36,yy-63],[xx+72,yy+14],[xx+53,yy+62],[xx,yy+91],[xx-53,yy+64],[xx-72,yy+10],[xx-34,yy-64]],j===1?C.violet:'#9684AC');
    oval(xx-21,yy+1,12,26,'#C6B5CE',-.24);
   }sparkle(x+233,y-36,23,C.yellow);
  }else if(subject==='anchor'){
   ribbonArc(x,y-154,43,23,C.blue,0,2*Math.PI);
   wax(x,y-109,x,y+154,29,C.blue);wax(x-76,y-39,x+77,y-39,25,C.blue);
   ribbonArc(x,y+35,125,28,C.blue,0,Math.PI);
   polygon([[x-145,y+33],[x-168,y-27],[x-80,y+14]],C.blue);
   polygon([[x+145,y+33],[x+168,y-27],[x+80,y+14]],C.blue);
   wave(x-219,y+185,438,9,'#B5C9D2');sparkle(x+179,y-143,27,C.yellow);
  }else if(subject==='fish'){
   // Two fish in a small current, with variable pose and crayon-scale accents.
   for(const [xx,yy,sz] of [[x-40,y-65,1],[x+36,y+83,.7]]){
    polygon([[xx-52*sz,yy-7*sz],[xx-77*sz,yy-16*sz],[xx-170*sz,yy-59*sz],[xx-167*sz,yy+56*sz],[xx-77*sz,yy+16*sz],[xx-52*sz,yy+7*sz]],C.blue);
    oval(xx+16*sz,yy,111*sz,58*sz,C.blue,-.09);
    leaf(xx+7*sz,yy+2*sz,55*sz,20*sz,2.43,'#C1D5DB');
    oval(xx+85*sz,yy-13*sz,7*sz,8*sz,C.brown);
    for(let j=0;j<3;j++)oval(xx-50*sz+j*22*sz,yy-16*sz,8*sz,11*sz,'#ADC8D4',-.2);
   }
   wave(x-227,y+185,445,9,'#B2CAD0');sparkle(x+192,y-136,24,C.yellow);
  }else if(subject==='cedar'){
   wax(x,y+205,x-6,y-166,30,C.brown);
   for(let j=0;j<5;j++){
    const yy=y-150+j*73,w=70+j*34;
    polygon([[x,y-230+j*75],[x-w,yy+50],[x-w*.55,yy+67],[x+w*.55,yy+64],[x+w,yy+49]],j%2?C.dark:C.green);
   }
   oval(x,y+215,141,15,'#B5B79F');sparkle(x+207,y-120,22,C.yellow);
  }else if(subject==='seeds'){
   oval(x,y+122,216,70,'#BC9F83');
   for(let j=-2;j<=2;j++){const xx=x+j*76,yy=y-68+r(-33,33);
    oval(xx,yy,20,32,C.brown,r(-.8,.8));
   }
   wax(x,y+105,x-9,y-117,17,C.green);
   leaf(x-6,y-55,122,43,-2.52,C.dark);leaf(x-10,y-87,126,44,-.68,C.green);
   drop(x+148,y-111,55,C.blue);sparkle(x-173,y-143,22,C.yellow);
  }else if(subject==='jug'){
   oval(x+139,y+6,71,91,C.red,-.13);oval(x+137,y+6,43,59,light,-.13);
   polygon([[x-73,y-167],[x+76,y-167],[x+66,y-82],[x+118,y-20],[x+151,y+83],[x+105,y+169],[x-111,y+169],[x-152,y+80],[x-120,y-20],[x-64,y-83]],C.orange);
   oval(x,y-164,78,22,C.brown);oval(x,y-163,57,12,'#91705F');
   wave(x-95,y+42,191,9,'#EAC29D');wave(x-83,y+78,168,7,'#EAC29D');
   drop(x-215,y-39,47,C.blue);sparkle(x+204,y-137,24,C.yellow);
  }else if(subject==='lily'){
   wax(x,y+192,x-5,y-116,16,C.dark);leaf(x,y+79,128,36,-2.35,C.green);leaf(x+3,y+28,141,39,-.77,C.dark);
   for(let j=0;j<6;j++){const a=j*Math.PI/3-.22;leaf(x-5,y-105,133,43,a,j%2?cream:'#DADCCB')}
   oval(x-5,y-105,26,24,C.orange);star(x+12,y-124,17,C.yellow);
   sparkle(x+191,y-150,22,C.yellow);sparkle(x-175,y-12,17,C.yellow);
  }else if(subject==='well'){
   polygon([[x-160,y-10],[x+160,y-10],[x+153,y+160],[x-155,y+160]],'#C1B6A1');
   oval(x,y-11,162,49,'#ADA28E');oval(x,y-12,129,31,C.blue);
   for(let j=0;j<3;j++){const yy=y+42+j*43;wax(x-152,yy,x+150,yy,5,'#A59A85');for(let k=0;k<3;k++){const xx=x-120+k*106+(j%2)*37;if(xx<x+145)wax(xx,yy,xx,yy+40,5,'#A59A85')}}
   wax(x-145,y-18,x-145,y-167,18,C.brown);wax(x+145,y-18,x+145,y-167,18,C.brown);
   wax(x-160,y-167,x+160,y-167,24,C.brown);
   wax(x,y-160,x,y-89,7,C.brown);
   polygon([[x-34,y-91],[x+34,y-91],[x+27,y-38],[x-26,y-38]],C.orange);
   sparkle(x+215,y-105,22,C.yellow);
  }else if(subject==='temple'){
   polygon([[x-151,y-88],[x+153,y-88],[x+153,y+135],[x-151,y+135]],'#D3B992');
   polygon([[x-194,y-56],[x-186,y-68],[x-8,y-192],[x+8,y-192],[x+186,y-68],[x+194,y-56]],'#BD9B75');
   for(const xx of [-111,-38,38,111])wax(x+xx,y-46,x+xx,y+129,22,'#E6D8BA');
   wax(x-176,y+137,x+176,y+137,24,'#BAA183');wax(x-201,y+163,x+201,y+163,19,'#D6C2A2');wax(x-228,y+185,x+228,y+185,17,'#C2AB8D');
   sparkle(x+219,y-118,24,C.yellow);
  }else if(subject==='stars'){
   const sky='#A6AEC7';
   oval(x+8,y+4,219,202,sky,-.12);
   for(let j=0;j<5;j++){const positions=[[-100,-81],[55,-107],[108,15],[-45,62],[84,95]];const [xx,yy]=positions[j];star(x+xx+r(-10,10),y+yy+r(-10,10),r(23,44),j%2?cream:C.yellow)}
   sparkle(x-232,y-128,22,C.yellow);sparkle(x+218,y+132,23,C.yellow);
  }else if(subject==='rainbow'){
   const cols=[C.red,C.orange,C.yellow,C.green,C.blue,C.violet];
   cols.forEach((c,j)=>ribbonArc(x,y+106,214-j*31,35,c));
   for(const side of [-1,1]){const xx=x+side*171;oval(xx-43,y+111,51,26,'#DCE5E3');oval(xx,y+89,55,51,'#DCE5E3');oval(xx+47,y+112,64,31,'#DCE5E3')}
   sparkle(x+236,y-116,22,C.yellow);sparkle(x-242,y-77,23,C.yellow);
  }else if(subject==='mountains'){
   polygon([[x-270,y+156],[x-102,y-145],[x-34,y-98],[x+41,y+157]],'#9FB2A9');
   polygon([[x-67,y+156],[x+107,y-209],[x+274,y+156]],C.dark);
   polygon([[x-146,y-66],[x-102,y-145],[x-34,y-98],[x-67,y-65],[x-101,y-91]],'#E3E3D4');
   polygon([[x+48,y-80],[x+107,y-209],[x+167,y-77],[x+124,y-100],[x+105,y-71],[x+83,y-104]],'#E3E3D4');
   oval(x-24,y-202,55,55,C.yellow);wave(x-219,y+169,438,6,'#A3B9C7');
  }else if(subject==='cross'){
   // A simple wooden cross as a biblical object, without depicting a person.
   wax(x,y-206,x,y+188,49,C.brown);wax(x-128,y-76,x+128,y-76,45,C.brown);
   wax(x-9,y-187,x-11,y+177,7,'#C1A68D');
   sparkle(x-179,y-164,28,C.yellow);sparkle(x+172,y+45,25,C.yellow);
   leaf(x+10,y+164,86,28,-.9,C.green);leaf(x+10,y+164,65,22,-2.5,C.dark);
  }else if(subject==='desert'){
   oval(x+106,y-152,61,61,C.yellow);
   polygon([[x-252,y+69],[x-194,y-4],[x-111,y-68],[x-30,y-40],[x+66,y+21],[x+167,y-69],[x+250,y+6],[x+257,y+150],[x-252,y+157]],'#DFC092');
   polygon([[x-253,y+70],[x-63,y+4],[x+65,y+65],[x+175,y+33],[x+252,y+70],[x+232,y+173],[x-222,y+175]],C.orange);
   polygon([[x-15,y+176],[x-47,y+110],[x+12,y+62],[x+103,y+2],[x+118,y-4],[x+95,y+20],[x+41,y+82],[x+27,y+120],[x+98,y+174]],'#EAD8AF');
   sparkle(x-197,y-121,23,C.yellow);
  }else if(subject==='heart'){
   polygon([[x,y-74],[x-75,y-148],[x-162,y-120],[x-209,y-40],[x-176,y+57],[x-70,y+147],[x,y+192],[x+92,y+119],[x+184,y+34],[x+201,y-68],[x+151,y-145],[x+70,y-148]],C.pink);
   leaf(x-10,y+51,91,24,-2.45,'#F6C8C8');sparkle(x+240,y-110,33,C.yellow);sparkle(x-238,y+95,22,C.yellow);
  }else if(subject==='cup'){
   ribbonArc(x+130,y-10,80,24,C.orange,-Math.PI/2,Math.PI/2);
   polygon([[x-154,y-95],[x+151,y-95],[x+114,y+78],[x+59,y+111],[x-60,y+111],[x-115,y+78]],C.orange);
   oval(x,y-94,153,40,C.brown);oval(x,y-95,125,24,'#967B72');
   wax(x,y+104,x,y+163,30,C.orange);oval(x,y+165,104,24,C.orange);
   sparkle(x-192,y-145,27,C.yellow);sparkle(x+206,y-134,20,C.yellow);
  }else if(subject==='pomegranate'){
   oval(x-55,y+7,146,145,C.red,-.13);
   polygon([[x-105,y-127],[x-109,y-188],[x-73,y-161],[x-48,y-192],[x-17,y-156],[x+10,y-183],[x+3,y-125]],C.red);
   leaf(x-88,y-135,99,35,-2.8,C.green);
   oval(x+120,y+88,112,88,'#B85E65',.16);oval(x+119,y+85,95,73,'#ECD2C0',.16);
   for(let j=0;j<4;j++)for(let k=0;k<5;k++){
    const xx=x+120+(k-2)*27+r(-4,4),yy=y+84+(j-1.5)*29+r(-4,4);
    if(Math.pow((xx-x-120)/91,2)+Math.pow((yy-y-84)/68,2)<.9)oval(xx,yy,12,13,C.red,.25);
   }
   sparkle(x+190,y-130,23,C.yellow);
  }else if(subject==='ointment'){
   polygon([[x-43,y-181],[x+44,y-181],[x+42,y-94],[x+93,y-52],[x+122,y+65],[x+83,y+142],[x-83,y+142],[x-122,y+65],[x-93,y-52],[x-43,y-94]],'#B6A4C6');
   oval(x,y-179,46,16,C.brown);wax(x-48,y-183,x+48,y-183,22,C.brown);
   wave(x-82,y+38,164,7,'#D9CDE0');wave(x-72,y+74,146,6,'#D9CDE0');
   drop(x+178,y-10,64,C.yellow);sparkle(x-175,y-101,30,C.yellow);
  }else if(subject==='bread'){
   oval(x-50,y+25,191,137,C.orange,-.22);oval(x-61,y+9,161,111,'#EBC48D',-.22);
   for(let j=-1;j<=1;j++)wax(x-65+j*70,y-68+j*12,x-28+j*70,y-15+j*12,17,'#F6D9AA');
   oval(x+137,y+78,92,59,'#CFA370',.43);oval(x+130,y+71,74,44,'#E8C38D',.43);
   for(let k=0;k<3;k++)oval(x+84+k*47,y-99-k*16,11,19,C.yellow,.7);
   sparkle(x-226,y-117,23,C.yellow);
  }
  ctx.restore();return;
 }
 if(data.theme===0){
  // Peace: a small pair of olive twigs, with a butter-yellow glimmer.
  const lean=r(.30,.58);sprig(480,715,r(360,430),-lean,C.green);sprig(530,715,r(360,435),lean,C.green);
  for(let i=0;i<3;i++){const side=i%2===0?-1:1;oval(500+side*r(78,160),r(430,620),r(15,25),r(24,32),C.violet,r(-.35,.35));}
  sparkle(500,r(238,303),r(30,46),C.yellow);sparkle(r(670,740),r(320,395),r(15,24),C.yellow);
 }else if(data.theme===1){
  // Guidance: a little candle: warm flame, waxy body and glimmers.
  const x=500+r(-30,30),y=570+r(-25,15);
  polygon([[x-86,y-99],[x-59,y-116],[x+26,y-117],[x+83,y-109],[x+92,y-72],[x+89,y+154],[x+57,y+176],[x-52,y+176],[x-87,y+154],[x-90,y+3]],C.blue);
  oval(x,y-104,88,21,'#b0c7d5');wax(x,y-107,x-2,y-151,13,C.brown);
  polygon([[x-5,y-272],[x+18,y-228],[x+44,y-194],[x+41,y-167],[x+20,y-145],[x-18,y-141],[x-45,y-161],[x-48,y-194],[x-25,y-232]],C.yellow);
  oval(x,y-174,20,35,C.orange,-.12);
  oval(x-40,y-63,12,28,'#c5d7df',-.1);oval(x-41,y-12,8,13,'#c5d7df',.1);
  sparkle(x-166,y-203,37,C.yellow);sparkle(x+139,y-250,30,C.yellow);sparkle(x+155,y-88,17,C.pink);
 }else if(data.theme===2){
  // Faithfulness: a generous bunch of fruit, slowly ripening together.
  const x=500+r(-30,30),y=395+r(-20,30);
  wax(x,y-14,x+30,y-153,19,C.brown);
  leaf(x+18,y-115,131,50,-.3,C.green);leaf(x+8,y-114,114,43,-2.75,C.dark);
  const colors=[C.violet,'#b1a1cc','#948abd','#c1aed1'];
  for(let row=0;row<4;row++){const count=[3,4,3,1][row];for(let j=0;j<count;j++)oval(x+(j-(count-1)/2)*81+r(-11,11),y+row*82+r(-9,11),r(46,58),r(47,60),pick(colors),r(-.3,.3));}
  sparkle(x+211,y-13,29,C.yellow);sparkle(x-210,y+106,21,C.yellow)
 }else if(data.theme===3){
  // Renewal: a new sprout in a soft terracotta pot.
  const x=500+r(-30,30),y=660+r(-12,15);
  polygon([[x-151,y-6],[x+150,y-3],[x+115,y+151],[x-110,y+153]],C.orange);
  oval(x,y-10,159,42,C.red,-.025);oval(x,y-13,135,27,C.brown,-.025);
  const topX=x+r(-36,36),topY=y-r(286,328);
  wax(x,y-12,topX,topY,19,C.dark);
  leaf(topX,topY+83,r(151,199),r(56,65),-2.55,C.green);leaf(topX,topY+49,r(145,181),r(47,59),-.57,C.dark);
  leaf(topX,topY+6,r(100,144),r(37,51),-1.60,C.green);
  sparkle(x+212,y-291,35,C.yellow);sparkle(x-205,y-184,24,C.yellow)
 }else if(data.theme===4){
  // Hope: a small crayon sunrise, one drifting cloud, and two glimmers.
  const x=500+r(-36,36),y=470+r(-30,20),rr=r(133,166);
  oval(x,y,rr,rr*.97,C.yellow);
  for(let i=0;i<9;i++){const a=i*Math.PI*2/9+r(-.07,.07),d1=rr+34,d2=d1+r(42,68);wax(x+Math.cos(a)*d1,y+Math.sin(a)*d1,x+Math.cos(a)*d2,y+Math.sin(a)*d2,r(21,29),C.yellow)}
  const cloudX=x+r(85,140),cloudY=y+r(104,145);
  oval(cloudX-74,cloudY,67,40,C.blue);oval(cloudX-12,cloudY-31,72,74,C.blue);oval(cloudX+57,cloudY-8,69,52,C.blue);oval(cloudX,cloudY+22,143,39,C.blue);
  sparkle(x-209,y+159,28,C.pink);sparkle(x+207,y-150,25,C.pink)
 }else{
  // Grace: three little wildflowers pulled together with a ribbon.
  const x=500+r(-30,30),y=716+r(-17,13);
  const flowers=[[-136,-238,C.pink],[-12,-328,C.yellow],[136,-230,C.violet]];
  for(const [ox,oy,col] of flowers){
   const ex=x+ox+r(-18,18),ey=y+oy+r(-22,22);wax(x,y-9,ex,ey,13,C.dark);
   leaf(x+(ex-x)*.52,y+(ey-y)*.52,87,31,-2.6,C.green);
   leaf(x+(ex-x)*.70,y+(ey-y)*.70,96,30,-.58,C.green);
   blossom(ex,ey,r(45,60),col,col===C.yellow?C.orange:C.yellow);
  }
  oval(x-30,y-48,45,24,C.red,-.6);oval(x+26,y-47,45,24,C.red,.55);oval(x,y-46,22,24,C.red);
  wax(x-4,y-42,x-49,y+24,15,C.red);wax(x+6,y-42,x+49,y+14,15,C.red);
  sparkle(x-235,y-230,22,C.yellow);sparkle(x+222,y-298,27,C.yellow)
 }
 ctx.restore();
}
