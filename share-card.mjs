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
export function certificationData(record,date,offset=0,showTopic=true,seed=newIllustrationSeed(),style='pastel'){
 if(record?.done!==true||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
 const publicText=v=>typeof v==='string'?v.trim().replace(/\s+/g,' ').slice(0,180):'';
 return {headline:CARD_HEADLINE,date,passage:publicText(record.passage),topic:showTopic?publicText(record.topic):'',theme:cardTheme(record,date,offset),seed:seed>>>0,style:STYLES.includes(style)?style:'pastel'};
}
const FONT='"Pretendard","Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif';
function lines(ctx,text,width,size,weight,maxLines){
 ctx.font=weight+' '+size+'px '+FONT;
 const out=[];let line='';
 for(const ch of text){if(line&&ctx.measureText(line+ch).width>width){out.push(line);line=''}line+=ch}
 if(line)out.push(line);
 if(out.length>maxLines){out.length=maxLines;let last=out.at(-1);while(last&&ctx.measureText(last+'…').width>width)last=last.slice(0,-1);out[out.length-1]=last+'…'}
 return out;
}
function center(ctx,value,y,size,weight,color){
 ctx.font=weight+' '+size+'px '+FONT;ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(value,540,y);
}
function round(ctx,x,y,w,h,r){ctx.beginPath();if(typeof ctx.roundRect==='function')ctx.roundRect(x,y,w,h,r);else{ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}ctx.clip()}
export function renderCertificationCard(canvas,data){
 if(!data||!Number.isInteger(data.theme)||data.theme<0||data.theme>=THEMES.length)throw Error('Invalid certification data');
 canvas.width=1080;canvas.height=1350;const ctx=canvas.getContext('2d');
 ctx.fillStyle='#F8F9F5';ctx.fillRect(0,0,1080,1350);
 center(ctx,'머묾.',84,45,'800','#31563D');
 center(ctx,data.date.replaceAll('-','.'),132,28,'500','#65806a');
 ctx.save();round(ctx,70,165,940,940,27);ctx.translate(70,165);ctx.scale(.94,.94);paintScene(ctx,data);ctx.restore();
 center(ctx,data.headline,1180,57,'800','#31563D');
 const topics=lines(ctx,data.topic,940,32,'600',2);
 const refs=lines(ctx,data.passage,940,28,'500',1);
 let y=1231;
 for(const t of topics){center(ctx,t,y,32,'600','#263D30');y+=39}
 for(const t of refs){center(ctx,t,y+5,28,'500','#52775B');y+=32}
 return canvas;
}

// Every composition is drawn locally from a fresh seed. No image file, API, or private text is used by the renderer.
export const STYLES=Object.freeze(['pastel','line']);
export function newIllustrationSeed(){
  const words=new Uint32Array(1);
  if(globalThis.crypto?.getRandomValues)return globalThis.crypto.getRandomValues(words)[0];
  return Math.floor(Math.random()*4294967296)>>>0;
}
function rng(seed){let n=seed>>>0;return ()=>{n=(n+0x6D2B79F5)>>>0;let t=n;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
const PALETTES=[
  ['#f2e8cb','#e7c879','#a8b497','#758b76','#456951','#d8bc8c','#a9b9ad','#c98669'],
  ['#eae5d3','#e8b983','#b7b497','#8b9a75','#4e7057','#c9ad7e','#a9b9b9','#c17c66'],
  ['#f3e9d5','#e1bb78','#c1c6a2','#94a888','#587560','#d5b49a','#a8bfc0','#d58f7c'],
  ['#e9e8d5','#f0cf93','#abb8a2','#7b9a86','#456b5b','#d9c3a4','#a4b9bd','#b77c62']
];
function paintScene(ctx,data){
 const random=rng(data.seed),texture=rng(data.seed^0x83a2f19b),range=(a,b)=>a+(b-a)*random(),pick=a=>a[Math.floor(random()*a.length)];
 const [paper,sun,far,mid,deep,path,water,accent]=pick(PALETTES);
 const line=data.style==='line',ink='#526e5b',light='#f6f1e6';
 const color=c=>line?ink:c;
 function stroke(c,w=3){ctx.strokeStyle=color(c);ctx.lineWidth=line?Math.max(3,w*.68):w;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
 function fill(c){ctx.fillStyle=c;ctx.fill()}
 function pigment(x,y,w,h,count=400){
  if(line)return;ctx.save();ctx.clip();ctx.globalAlpha=.14;ctx.lineCap='round';
  for(let i=0;i<count;i++){
   const xx=x+texture()*w,yy=y+texture()*h,len=2+texture()*17,a=-.5+texture()*.8;
   ctx.lineWidth=1+texture()*2.8;ctx.strokeStyle=texture()<.58?'#f8f1d9':'#43574b';
   ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx+Math.cos(a)*len,yy+Math.sin(a)*len);ctx.stroke();
  }
  ctx.restore();
 }
 function outline(c,w=3){if(line)stroke(c,w);else fill(c)}
 function ellipse(x,y,rx,ry,c,rotation=0,solid=false){ctx.beginPath();ctx.ellipse(x,y,rx,ry,rotation,0,Math.PI*2);if(line&&!solid)stroke(c,3);else{fill(line?ink:c);if(rx>40&&ry>40)pigment(x-rx,y-ry,rx*2,ry*2,Math.floor(rx*ry*.08))}}
 function bezier(x,y,a,b,c,d,e,f,col,w){ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(a,b,c,d,e,f);stroke(col,w)}
 function dot(x,y,r,c){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);fill(c)}
 function leaf(x,y,len,width,angle,c){
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);
   ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(len*.26,-width,len*.77,-width*.8,len,0);ctx.bezierCurveTo(len*.68,width*.76,len*.24,width*.82,0,0);ctx.closePath();
   outline(c,3);if(line){ctx.beginPath();ctx.moveTo(3,0);ctx.lineTo(len*.82,0);stroke(c,1.6)}
   ctx.restore();
 }
 function branch(x,y,height,lean,leaves=5,thick=6){
  const bx=x+lean*.4,by=y-height*.5,ex=x+lean,ey=y-height;
  bezier(x,y,x-lean*.28,y-height*.25,bx,by,ex,ey,deep,thick);
  for(let i=0;i<leaves;i++){
   const t=(i+1)/(leaves+1),lx=x+lean*t*t,ly=y-height*t;
   const size=height*range(.20,.32);
   leaf(lx,ly,size,size*.29,-Math.PI*.85+range(-.22,.20),pick([deep,mid,far]));
   leaf(lx+2,ly-3,size*.90,size*.26,-Math.PI*.19+range(-.22,.20),pick([deep,mid,far]));
  }
  leaf(ex-2,ey+4,height*.25,height*.082,-1.6+lean/height,deep);
 }
 function grass(x,y,h,c=deep){
  bezier(x,y,x-7,y-h*.39,x-12,y-h*.76,x-20,y-h,c,range(1.8,3.7));
  bezier(x,y,x+4,y-h*.4,x+13,y-h*.8,x+24,y-h*.93,c,range(1.8,3.7));
 }
 function flower(x,y,h,c){
  const bend=range(-32,32),ex=x+bend,ey=y-h;
  bezier(x,y,x-bend*.2,y-h*.5,ex+7,ey+25,ex,ey,deep,3.7);
  leaf(x+bend*.3,y-h*.45,h*.36,h*.10,bend>0?-2.8:-.45,mid);
  const petals=5+Math.floor(random()*3),radius=range(10,17);
  for(let i=0;i<petals;i++){let a=2*Math.PI*i/petals;ellipse(ex+Math.cos(a)*radius,ey+Math.sin(a)*radius,radius*.80,radius*.48,c,a)}
  dot(ex,ey,radius*.38,line?ink:sun);
 }
 function bird(x,y,s){ctx.beginPath();ctx.moveTo(x-s,y+s*.15);ctx.quadraticCurveTo(x-s*.5,y-s*.36,x,y+s*.12);ctx.quadraticCurveTo(x+s*.5,y-s*.36,x+s,y+s*.15);stroke(deep,3.5)}
 function hill(y,amp,c,offset){
  const pts=[];for(let x=-150;x<=1150;x+=125){pts.push([x,y+Math.sin(x*.007+offset)*amp*.60+range(-amp*.35,amp*.35)])}
  ctx.beginPath();ctx.moveTo(...pts[0]);
  for(let i=1;i<pts.length-1;i++){const [x1,y1]=pts[i],[x2,y2]=pts[i+1];ctx.quadraticCurveTo(x1,y1,(x1+x2)/2,(y1+y2)/2)}
  ctx.lineTo(...pts.at(-1));ctx.lineTo(1150,1040);ctx.lineTo(-150,1040);ctx.closePath();if(line){fill(light);stroke(c,3.2)}else{fill(c);pigment(0,y-amp*1.5,1000,1000-y+amp*1.5,2800)}
 }
 function ribbon(kind,xy){
  const [x,y]=xy,dx=range(-220,220),end=range(220,780);
  ctx.beginPath();ctx.moveTo(x-9,y);ctx.bezierCurveTo(x+dx,y+120,end-130,780,end-160,1030);
  ctx.lineTo(end+220,1030);ctx.bezierCurveTo(end+60,820,x+dx+100,y+100,x+10,y);ctx.closePath();
  if(line){fill(light);stroke(kind==='water'?water:path,3);return}fill(kind==='water'?water:path)
 }
 function tree(x,y,scale,olive=false){
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  // Hand-shaped trunk and three open branches.
  const trunk=line?ink:'#806d53';
  bezier(0,0,-16,-80,28,-158,2,-246,trunk,22);
  bezier(6,-135,-28,-191,-60,-219,-99,-254,trunk,10);
  bezier(4,-151,50,-198,80,-221,115,-265,trunk,11);
  const crown=[[-112,-252,63],[-57,-301,73],[15,-320,82],[85,-298,70],[129,-254,62],[-13,-237,81]];
  for(const [cx,cy,r] of crown){
   const k=range(.83,1.12),rx=r*k,ry=r*range(.72,.94);
   if(olive||line){for(let j=0;j<(olive?8:5);j++){const a=range(0,Math.PI*2),px=cx+Math.cos(a)*rx*range(.15,.72),py=cy+Math.sin(a)*ry*range(.15,.70);leaf(px,py,range(24,50),range(7,14),a,pick([deep,mid,far]));}}
   else {ellipse(cx,cy,rx,ry,pick([deep,mid,far]),range(-.18,.18));for(let j=0;j<4;j++)leaf(cx+range(-rx*.65,rx*.5),cy+range(-ry*.5,ry*.5),range(20,39),range(4,9),range(-3,0),pick([deep,mid,far]));}
  }
  if(!olive){for(let i=0;i<5;i++)ellipse(range(-95,95),range(-270,-215),6,9,accent,range(-.4,.4))}
  ctx.restore();
 }
 ctx.fillStyle=line?light:paper;ctx.fillRect(0,0,1000,1000);
 const sx=range(200,800),sy=range(126,260),sr=range(55,100);
 if(data.theme!==3){ellipse(sx,sy,sr,sr,sun);if(data.theme===4){for(let i=0;i<11;i++){const a=Math.PI*2*i/11;ctx.beginPath();ctx.moveTo(sx+Math.cos(a)*(sr+15),sy+Math.sin(a)*(sr+15));ctx.lineTo(sx+Math.cos(a)*(sr+30+range(9,40)),sy+Math.sin(a)*(sr+30+range(9,40)));stroke(sun,3.8)}}}
 if(data.theme!==3){
  for(let i=0;i<Math.floor(range(1,4));i++){const bx=range(100,900),by=range(100,280);bird(bx,by,range(12,24))}
  const offset=range(0,Math.PI*2);hill(range(390,470),range(100,160),far,offset);hill(range(524,620),range(55,110),mid,offset+2);hill(range(710,790),range(70,100),deep,offset+4);
 }
 if(data.theme===0){
  const x=random()<.5?range(170,330):range(670,830);tree(x,range(790,850),range(1.15,1.4));
  for(let i=0;i<18;i++){const y=range(740,980);grass(range(50,950),y,range(17,40),line?ink:far)}
  for(let i=0;i<10;i++){const fx=range(40,960);flower(fx,range(860,1020),range(25,70),accent)}
 }else if(data.theme===1){
  ribbon('path',[range(400,610),range(475,580)]);
  for(const side of [170,820])for(let i=0;i<5;i++)branch(side+range(-80,80),range(845,1060),range(65,160),range(-40,40),3,3.7);
 }else if(data.theme===2){
  ribbon('water',[range(480,630),range(490,590)]);tree(random()<.5?range(190,300):range(690,800),range(775,860),range(1.2,1.45),true);
  for(let i=0;i<12;i++)grass(range(50,950),range(850,1020),range(20,50),far)
 }else if(data.theme===3){
  // Close-up renewal: a new plant, varied leaf shape, lean, and nearby seedlings.
  ellipse(range(360,640),338,220,220,sun);
  hill(785,85,mid,range(0,5));hill(900,55,deep,range(0,5));
  const x=range(410,590),y=range(820,880),hh=range(390,520),lean=range(-140,140);
  if(!line){ctx.globalAlpha=.22;ellipse(x,y+10,120,22,path);ctx.globalAlpha=1}
  branch(x,y,hh,lean,5,13);
  for(const bx of [range(160,260),range(740,840)])branch(bx,range(880,940),range(90,160),range(-40,40),3,5);
  for(let i=0;i<17;i++)grass(range(10,990),range(910,1040),range(18,50),far);
 }else if(data.theme===4){
  for(let i=0;i<4;i++){const x=range(80,920),y=range(180,365),w=range(50,130);bezier(x-w,y,x-w*.4,y-28,x+w*.4,y+12,x+w,y,line?ink:light,range(5,9))}
  for(let i=0;i<12;i++)branch(range(10,990),range(900,1040),range(40,105),range(-30,30),3,3.3);
 }else{
  ribbon('water',[range(430,580),range(510,600)]);
  for(const side of [180,800])for(let i=0;i<11;i++){
   const fx=side+range(-160,160),fy=range(840,1050),h=range(85,235);
   if(i%3===0)branch(fx,fy,h,range(-55,55),4,4);else flower(fx,fy,h,pick([accent,sun,light]));
  }
 }
 // Soft pastel pigment and paper flecks: deterministic from the same seed, never a photo overlay.
 ctx.save();ctx.globalAlpha=line?.055:.13;
 for(let i=0;i<(line?1900:6200);i++){
  const x=range(0,1000),y=range(0,1000),c=line?(random()<.5?ink:'#c9bfa9'):(random()<.55?light:'#385345');
  ctx.fillStyle=c;ctx.fillRect(x,y,range(.65,2.9),range(.65,2.3));
 }
 ctx.restore();
}
