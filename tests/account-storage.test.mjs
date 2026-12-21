import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const script=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
class El {
  constructor(){this.value='';this.hidden=false;this.style={};this.dataset={};this.children=[];this.classList={toggle(){},remove(){},add(){}};this.textContent=''}
  append(...x){this.children.push(...x)}
  replaceChildren(){this.children=[]}
  setAttribute(){}
}
function fixture(){
 const elements=new Map();
 const get=id=>{if(!elements.has(id))elements.set(id,new El());return elements.get(id)};
 const panes=Array.from({length:6},(_,i)=>{const e=new El();e.dataset.step=i;return e});
 const doc={getElementById:get,createElement:()=>new El(),querySelectorAll:()=>panes,addEventListener(){},activeElement:null};
 const date=new Date();const day=date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
 const data=new Map([['meomum-v1',JSON.stringify({[day]:{passage:'미가 3:1~12',freeNote:'기존 개인 기록',done:true}})]]);
 const localStorage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)};
 const window={scrollTo(){}};
 const context=vm.createContext({document:doc,localStorage,window,fetch:async()=>({ok:false}),setInterval(){},setTimeout(){},clearTimeout(){},confirm:()=>true,alert(){}});
 vm.runInContext(script,context);
 return {window,day,data,get,context};
}
test('guest records remain unchanged when activating an account',()=>{
 const {window,day,data}=fixture();const b=window.meomumAccountBridge;
 assert.equal(b.current()[day].freeNote,'기존 개인 기록');
 b.activate('user-a');assert.notEqual(b.current()[day]?.freeNote,'기존 개인 기록');
 b.setRecord(day,{freeNote:'계정 A',done:true});
 b.activate('user-b');assert.notEqual(b.current()[day]?.freeNote,'계정 A');
 b.setRecord(day,{freeNote:'계정 B'});
 b.activate('user-a');assert.equal(b.current()[day].freeNote,'계정 A');
 b.activate(null);assert.equal(b.current()[day].freeNote,'기존 개인 기록');
 assert.equal(JSON.parse(data.get('meomum-v1'))[day].freeNote,'기존 개인 기록');
});
test('explicit record writes notify the sync engine',()=>{
 const {window,day}=fixture();let called=0;window.meomumSyncChanged=()=>called++;
 window.meomumAccountBridge.setRecord(day,{freeNote:'new'});assert.equal(called,1);
});

test('meditation and evening practice persist independently without growing the garden twice',()=>{
 const {window,day,context,get}=fixture(),bridge=window.meomumAccountBridge;
 bridge.setRecord(day,{passage:'미가 4:1~5',apply:'말씀을 따라 살아가기',reflection:'기존 기록',acted:true});
 vm.runInContext("finishPractice()",context);
 assert.equal(bridge.current()[day].practiceDone,true);
 assert.equal(bridge.current()[day].done,undefined);
 assert.equal(bridge.current()[day].reflection,'기존 기록');
 assert.equal(vm.runInContext('plantMetrics(db,iso(new Date())).total',context),0);
 vm.runInContext("complete();complete()",context);
 assert.equal(bridge.current()[day].done,true);
 assert.equal(bridge.current()[day].practiceDone,true);
 assert.equal(vm.runInContext('plantMetrics(db,iso(new Date())).total',context),1);
 assert.equal(bridge.current()[day].apply,'말씀을 따라 살아가기');
 assert.equal(get('completionDate').textContent,day.replaceAll('-','.'));
});
