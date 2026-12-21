import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../meomum-motion.css',import.meta.url),'utf8');
const source=html.match(/\/\* page-motion:start \*\/([\s\S]*?)\/\* page-motion:end \*\//)[1];
function fixture(){
 const handlers={},nodes=new Map(),changes=[];
 let navReads=0;
 const nav={getBoundingClientRect(){navReads++;return {left:20,top:600}}};
 const doc={documentElement:{clientWidth:390},querySelector:()=>nav};
 const $=id=>{
  if(!nodes.has(id))nodes.set(id,{
   style:{},classList:{add:c=>changes.push([id,'add',c]),remove:c=>changes.push([id,'remove',c])},
   querySelector:()=>({getBoundingClientRect:()=>({left:doc.documentElement.clientWidth/4,top:610,width:49})})
  });
  return nodes.get(id);
 };
 const window={innerWidth:390,innerHeight:650,addEventListener:(type,fn)=>handlers[type]=fn};
 vm.runInNewContext(source,{$,document:doc,window});
 return {$,doc,window,changes,handlers,reads:()=>navReads};
}
test('Safari toolbar height changes do not replay entrance motion or force navigation geometry reads',()=>{
 const f=fixture();f.window.meomumPageChanged('home');
 assert.deepEqual(f.changes,[['home','add','page-enter']]);assert.equal(f.reads(),1);
 for(let i=0;i<100;i++){f.window.innerHeight=650+i;f.handlers.resize()}
 assert.deepEqual(f.changes,[['home','add','page-enter']]);assert.equal(f.reads(),1);
 f.window.meomumPageChanged('home');assert.equal(f.reads(),1);
});
test('rotation recalculates indicator geometry without animating the active page',()=>{
 const f=fixture();f.window.meomumPageChanged('home');
 const prior=f.$('navIndicator').style.transform;
 f.doc.documentElement.clientWidth=844;f.window.innerWidth=844;f.handlers.resize();
 assert.notEqual(f.$('navIndicator').style.transform,prior);
 assert.equal(f.reads(),2);assert.equal(f.changes.length,1);
});
test('real page changes animate once, including navigating back; completion and practice route to study',()=>{
 const f=fixture();f.window.meomumPageChanged('home');f.window.meomumPageChanged('study');
 f.window.meomumPageChanged('completion');f.window.meomumPageChanged('practicePage');f.window.meomumPageChanged('home');
 assert.deepEqual(f.changes.filter(x=>x[1]==='add').map(x=>x[0]),['home','study','completion','practicePage','home']);
 assert.equal(f.changes.filter(x=>x[1]==='remove').length,4);
 assert.equal(f.$('navIndicator').style.opacity,'1');
});
test('fixed navigation avoids backdrop blur and page entrance has no lingering transform layer',()=>{
 const nav=html.match(/\.app-nav\{[^}]+\}/)[0];
 assert.match(nav,/background:#fafcf8/);assert.doesNotMatch(nav,/backdrop-filter/);
 assert.match(css,/#home\.page-enter \.today-card\{animation:meomumEnter [^}]* backwards\}/);
 assert.match(css,/#settings\.page-enter\{animation:meomumEnter [^}]* backwards\}/);
 assert.doesNotMatch(source,/offsetWidth/);
});
