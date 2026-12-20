import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const source=html.slice(html.indexOf("let bibleSheetContext="),html.indexOf("function showKeywordVerse(card)"));
function fixture(){
 const panel={open:false,showModal(){this.open=true},close(){this.open=false}};
 const scroll={scrollTop:0};
 const writer={scrollY:530,scrollTo(x,y){this.scrollY=y}};
 const env=vm.createContext({key:'guest',day:'2026-12-20',rec:()=>({passage:'미가 3:1~12'}),normalizedPassage:v=>v.replace(/\s/g,''),window:writer,$:id=>id==='readerPanel'?panel:scroll});
 vm.runInContext(source,env);
 return {env,panel,scroll,writer};
}
test('opening scripture preserves writing location and closing retains scripture scroll position',()=>{
 const {env,panel,scroll,writer}=fixture();
 env.openBibleSheet();assert.equal(panel.open,true);
 scroll.scrollTop=850;writer.scrollY=0;
 env.closeBibleSheet();assert.equal(panel.open,false);assert.equal(writer.scrollY,530);
 env.openBibleSheet();assert.equal(scroll.scrollTop,850);
});
test('changing date or account resets reader context and never carries scroll to another record',()=>{
 const {env,panel,scroll}=fixture();
 env.openBibleSheet();scroll.scrollTop=500;env.day='2026-12-21';env.prepareBibleSheetContext();
 assert.equal(panel.open,false);env.openBibleSheet();assert.equal(scroll.scrollTop,0);
 scroll.scrollTop=400;env.key='another-account';env.prepareBibleSheetContext();
 assert.equal(panel.open,false);env.openBibleSheet();assert.equal(scroll.scrollTop,0);
});
test('single reader dialog and direct highlights are hidden until requested without affecting record fields',()=>{
 assert.match(html,/<dialog id="readerPanel"[^>]*>/);
 assert.equal((html.match(/id="bibleText"/g)||[]).length,1);
 assert.match(html,/id="readerOpen"[^>]*onclick="openBibleSheet\(\)"/);
 assert.match(html,/group\.open=manualGroupsOpen\.has\(target\)/);
 assert.match(html,/label\.textContent=card\.text;/);
 assert.match(html,/button\.innerHTML=KEYWORD_LIGHTBULB;/);
 assert.match(html,/function openReading\(\)\{show\('study'\);openBibleSheet\(\);\}/);
});
