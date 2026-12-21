// Privacy-first, locally selected picture-book scenes. No personal note is sent or drawn.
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
export function certificationData(record,date,offset=0,showTopic=true){
 if(record?.done!==true||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
 const publicText=v=>typeof v==='string'?v.trim().replace(/\s+/g,' ').slice(0,180):'';
 return {headline:CARD_HEADLINE,date,passage:publicText(record.passage),topic:showTopic?publicText(record.topic):'',theme:cardTheme(record,date,offset)};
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
function round(ctx,x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.clip()}
export function renderCertificationCard(canvas,data,atlas){
 if(!data||!atlas||!Number.isInteger(data.theme)||data.theme<0||data.theme>=THEMES.length)throw Error('Invalid certification data');
 canvas.width=1080;canvas.height=1350;const ctx=canvas.getContext('2d');
 ctx.fillStyle='#F8F9F5';ctx.fillRect(0,0,1080,1350);
 center(ctx,'머묾.',84,45,'800','#31563D');
 center(ctx,data.date.replaceAll('-','.'),132,28,'500','#65806a');
 const col=data.theme%3,row=Math.floor(data.theme/3),iw=atlas.naturalWidth||atlas.width,ih=atlas.naturalHeight||atlas.height;
 const panelW=iw/3,panelH=ih/2;
 // Stay inside panel edges and use a date-based, modest crop for variation.
 const variation=hash(data.date+'|'+data.theme),crop=Math.min(panelW,panelH)*.91;
 const sx=col*panelW+(panelW-crop)*(0.33+((variation%31)/100));
 const sy=row*panelH+(panelH-crop)*(0.32+(((variation>>>8)%31)/100));
 ctx.save();round(ctx,70,165,940,940,27);ctx.drawImage(atlas,sx,sy,crop,crop,70,165,940,940);ctx.restore();
 center(ctx,data.headline,1180,57,'800','#31563D');
 const topics=lines(ctx,data.topic,940,32,'600',2);
 const refs=lines(ctx,data.passage,940,28,'500',1);
 let y=1231;
 for(const t of topics){center(ctx,t,y,32,'600','#263D30');y+=39}
 for(const t of refs){center(ctx,t,y+5,28,'500','#52775B');y+=32}
 return canvas;
}
