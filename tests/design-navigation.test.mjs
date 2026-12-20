import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('all four bottom destinations have meaningful named controls, settings remain available',()=>{
 for(const [id,label] of [['home','홈'],['study','묵상'],['history','기록'],['gardenPage','정원']]){
   assert.ok(html.includes('id="nav-'+id+'"'));
   assert.match(html,new RegExp('id="nav-'+id+'"[^>]*>[\\s\\S]*?<span>'+label+'<\\/span><\\/button>'));
 }
 assert.match(html,/id="settingsIcon"[^>]*aria-label="설정 열기"/);
 assert.equal((html.match(/id="garden"/g)||[]).length,1);
 assert.equal((html.match(/id="gardenStats"/g)||[]).length,1);
});
test('garden navigation moves existing garden and statistics, preserving one instance and returning home',()=>{
 const nodes=new Map();
 function $(id){
   if(!nodes.has(id))nodes.set(id,{id,attrs:{},children:[],hidden:false,parentNode:null,
     classList:{toggle(name,value){$(id).hidden=value}},
     setAttribute(name,v){this.attrs[name]=v},
     append(...items){for(const item of items){if(item.parentNode)item.parentNode.children=item.parentNode.children.filter(x=>x!==item);item.parentNode=this;this.children.push(item)}}
   });
   return nodes.get(id);
 }
 $('homeGardenSlot').append($('garden'),$('gardenStats'));
 const source=html.match(/function show\(id\)\{[\s\S]*?\}\$\('date'\)\.onchange/)[0].replace(/\$\('date'\)\.onchange$/,'');
 const show=vm.runInNewContext(source+';show',{$,render(){},window:{scrollTo(){}}});
 show('gardenPage');
 assert.equal($('gardenPage').hidden,false);assert.equal($('home').hidden,true);
 assert.deepEqual($('gardenPageSlot').children.map(x=>x.id),['garden','gardenStats']);
 assert.equal($('nav-gardenPage').attrs['aria-current'],'page');
 show('gardenPage');assert.equal($('gardenPageSlot').children.length,2);
 show('settings');assert.equal($('settings').hidden,false);assert.equal($('settingsIcon').attrs['aria-current'],'page');
 assert.deepEqual($('homeGardenSlot').children.map(x=>x.id),['garden','gardenStats']);
 show('home');assert.equal($('home').hidden,false);assert.equal($('nav-home').attrs['aria-current'],'page');
});
test('step and mode selection reflect actual guided workflow without changing stored record fields',()=>{
 assert.match(html,/id="guidedModeButton"[^>]*aria-pressed="true"/);
 assert.match(html,/id="freeModeButton"[^>]*aria-pressed="false"/);
 assert.match(html,/\$\('guidedProgress'\)\.hidden=mode==='free'/);
 for (const id of ['stepNumber','stepbar','readerSummaryRef','observe','god','human','lesson','response','apply','freeNote'])assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
});
