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
export function certificationData(record,date,offset=0,showTopic=true,seed=newIllustrationSeed()){
 if(record?.done!==true||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
 const publicText=v=>typeof v==='string'?v.trim().replace(/\s+/g,' ').slice(0,180):'';
 return {headline:CARD_HEADLINE,date,passage:publicText(record.passage),topic:showTopic?publicText(record.topic):'',theme:cardTheme(record,date,offset),seed:seed>>>0,style:'pastel'};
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
export const CERTIFICATION_FORMATS=Object.freeze({
 story:Object.freeze({width:1080,height:1920,left:132,right:948,headerY:274,headlineY:423,headlineSize:73,headlineLine:99,matWidth:816,matHeight:680,artWidth:650,artHeight:584,metadataY:1435,topicSize:39,refSize:32,metadataGap:26,ruleGap:33,maxMetadataY:1650}),
 feed:Object.freeze({width:1080,height:1350,left:112,right:968,headerY:112,headlineY:202,headlineSize:64,headlineLine:82,matWidth:856,matHeight:560,artWidth:650,artHeight:466,metadataY:1030,topicSize:36,refSize:28,metadataGap:22,ruleGap:27,maxMetadataY:1260})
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
 return {x:(layout.width-width)/2,y:(layout.height-height)/2,width,height};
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
export function renderCertificationCard(canvas,data,format='story'){
 if(!data||!Number.isInteger(data.theme)||data.theme<0||data.theme>=THEMES.length)throw Error('Invalid certification data');
 const layout=CERTIFICATION_FORMATS[format];if(!layout)throw Error('Invalid certification format');
 const palette=CARD_PALETTES[data.theme];
 canvas.width=layout.width;canvas.height=layout.height;const ctx=canvas.getContext('2d');
 ctx.fillStyle=palette.background;ctx.fillRect(0,0,layout.width,layout.height);
 paperGrain(ctx,layout,data.seed,palette);
 // Editorial heading: one shared baseline for the date and the wordmark.
 label(ctx,data.date.replaceAll('-','.'),layout.left,layout.headerY,34,'500',palette.caption);
 label(ctx,'머묾.',layout.right,layout.headerY,45,'700',BRAND,'right');
 label(ctx,'오늘 묵상',layout.left,layout.headlineY,layout.headlineSize,'700',INK);
 label(ctx,'완료!',layout.left,layout.headlineY+layout.headlineLine,layout.headlineSize,'700',INK);
 const mx=(layout.width-layout.matWidth)/2,my=(layout.height-layout.matHeight)/2;
 roundedPanel(ctx,mx,my,layout.matWidth,layout.matHeight,layout.matHeight/2,PAPER);
 paintArtwork(canvas,data,ctx,layout);
 // Read the passage and the title as a single caption, with room for wrapping.
 const width=layout.right-layout.left;
 const refs=fitText(ctx,data.passage,width,layout.refSize,24,'500',2);
 const topics=fitText(ctx,data.topic,width,layout.topicSize,28,'700',2);
 let y=layout.metadataY,lastBottom=y;
 for(const t of refs.lines){label(ctx,t,layout.left,y,refs.size,'500',palette.caption);lastBottom=y+refs.size/2;y+=refs.size*1.35}
 if(refs.lines.length&&topics.lines.length)y+=layout.metadataGap;
 for(const t of topics.lines){label(ctx,t,layout.left,y,topics.size,'700',INK);lastBottom=y+topics.size/2;y+=topics.size*1.35}
 const lineY=Math.min(layout.maxMetadataY,lastBottom+layout.ruleGap);
 ctx.beginPath();ctx.moveTo(layout.left,lineY);ctx.lineTo(layout.right,lineY);ctx.strokeStyle=palette.rule;ctx.lineWidth=2;ctx.stroke();
 return canvas;
}

// Original wax-crayon doodles: private, procedural, and drawn from a new local seed.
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
