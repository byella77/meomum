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

test('all guided writing questions appear in order on a single screen, including legacy step 4 and 5',()=>{
  const source=html.match(/\/\* writing-navigation:start \*\/([\s\S]*?)\/\* writing-navigation:end \*\//)[1];
  const panes=[0,1,2,3,4,5,5].map(n=>({dataset:{step:String(n)},hidden:false}));
  const elements=new Map();
  const $=id=>{if(!elements.has(id))elements.set(id,{hidden:false,textContent:''});return elements.get(id)};
  const record={step:5,god:'기존 하나님 기록',response:'기존 기도',lesson:'기존 교훈',apply:'기존 적용'};
  const ctx=vm.createContext({$,document:{querySelectorAll:()=>panes},rec:()=>record,save(){},window:{scrollTo(){}}});
  vm.runInContext('let step=0;'+source,ctx);
  for(const legacy of [3,4,5]){
    ctx.setStep(legacy);assert.deepEqual(panes.map(p=>p.hidden),[true,true,true,false,false,false,false]);
    assert.equal($('writingJump').hidden,false);
    assert.equal($('nextStep').hidden,true);
  }
  ctx.moveStep(-1);assert.equal(record.step,2);assert.deepEqual(panes.map(p=>p.hidden),[true,true,false,true,true,true,true]);
  assert.equal($('writingJump').hidden,true);assert.equal($('writeNow').hidden,false);
  ctx.moveStep(1);assert.equal(record.step,3);assert.equal(record.god,'기존 하나님 기록');assert.equal(record.lesson,'기존 교훈');
  $('guidedPane').hidden=true;ctx.updateWritingNav();assert.equal($('writingJump').hidden,true);
  const order=['god','response','lesson','apply'].map(id=>html.indexOf('<textarea id="'+id+'"'));
  assert.ok(order.every((value,i)=>i===0||value>order[i-1]));
  assert.ok(html.indexOf('<textarea id="human"')<order[0]);
  for(const id of ['god','response','lesson','apply'])assert.ok(html.includes("onclick=\"jumpMeditation('"+id+"')\""));
});
