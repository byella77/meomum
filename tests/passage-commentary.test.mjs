import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {parseMicahPassage,getPassageCommentary,getQuestionAnswer} from '../passage-commentary.mjs';

const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const limits=[0,16,13,12,13,15,16,20];
test('all seven Micah chapters are covered with no missing or duplicate verse ranges',()=>{
  for(let c=1;c<=7;c++){
    const data=getPassageCommentary('미가 '+c+':1~'+limits[c]);
    assert.ok(data.chapters[0].context&&data.chapters[0].lens);
    const verses=data.chapters[0].sections.flatMap(s=>Array.from({length:s.last-s.first+1},(_,i)=>s.first+i));
    assert.deepEqual(verses,Array.from({length:limits[c]},(_,i)=>i+1));
  }
});
test('commentary is scoped to the requested passage, including cross-chapter and related context',()=>{
  assert.deepEqual(parseMicahPassage('미가 4 : 1~5'),{start:4,first:1,end:4,last:5});
  assert.deepEqual(getPassageCommentary('미가 4:1~5').chapters[0].sections.map(x=>x.ref),['미가 4:1~2','미가 4:3~4','미가 4:5']);
  const multi=getPassageCommentary('미 3:12~4:2');
  assert.equal(multi.chapters.length,2);assert.equal(multi.chapters[0].sections[0].related,true);
  for(const v of ['미가 4:14','미가 4:5~1','미가 4:2~3:4','요한복음 3:16',''])assert.equal(getPassageCommentary(v),null);
});
test('historical question answers the actual question in the screenshot, not the reason for asking',()=>{
  const result=getQuestionAnswer('미가 4 : 1~5',{isQuestion:true,rowKey:'미:4:1',questionType:'background'});
  assert.match(result.answer,/기원전 8세기.*사마리아와 예루살렘.*회복.*평화/);
  assert.equal(result.ref,'미가 4 : 1~5');
  assert.match(result.source,/bskorea/);
});
test('questions have passage-specific answers for the currently archived passages',()=>{
  const questions=[['미가 2:1~13','2:1','sin'],['미가 2:1~13','2:6','prophet'],['미가 2:1~13','2:7','spirit'],['미가 2:1~13','2:13','leader'],['미가 3:1~12','3:1','justice'],['미가 3:1~12','3:4','silence'],['미가 3:1~12','3:5','prophet'],['미가 3:1~12','3:8','spirit'],['미가 3:1~12','3:10','zion'],['미가 4:1~5','4:2','zion'],['미가 4:1~5','4:3','justice'],['미가 4:1~5','4:4','imagery'],['미가 4:1~5','4:5','message']];
  for(const [passage,key,type] of questions)assert.ok(getQuestionAnswer(passage,{isQuestion:true,rowKey:'미:'+key,questionType:type})?.answer,passage+' '+type);
  assert.ok(getQuestionAnswer('미가 2:1~13',{isQuestion:true,rowKey:'미:2:1',questionType:'sin'}));
  for(const card of [{isQuestion:true,rowKey:'미:4:6',questionType:'background'},{isQuestion:true,rowKey:'요:4:1',questionType:'background'},{isQuestion:false,rowKey:'미:4:1',questionType:'background'},{isQuestion:true,rowKey:'미:4:1',questionType:'unknown'}])assert.equal(getQuestionAnswer('미가 4:1~5',card),null);
});
test('loading placeholders disappear on success and failure and never conceal a valid cached passage',()=>{
  const core=html.match(/\/\* loading-state:start \*\/([\s\S]*?)\/\* loading-state:end \*\//)[1];
  const state=vm.runInNewContext(core+'\nscriptureLoadingState',{normalizedPassage:s=>String(s||'').replace(/\s/g,'')});
  const empty={passage:'미가 4:1~5'};
  assert.equal(state('metadata',{}).homeSkeleton,true);
  assert.equal(state('ready',empty).homeSkeleton,false);
  assert.match(html,/\.skeleton\[hidden\]\s*\{\s*display:none!important\s*\}/);
  assert.equal(state('bible',empty).readerSkeleton,true);
  assert.equal(state('ready',empty).readerSkeleton,false);
  assert.equal(state('bible',{...empty,bible:'text',bibleRef:'미가4:1~5'}).readerSkeleton,false);
  assert.equal(state('bible',{...empty,bible:'stale',bibleRef:'미가3:1~12'}).hideBody,true);
  assert.match(html,/id="bibleSkeleton"[^>]*hidden/);
  assert.match(html,/prefers-reduced-motion:reduce/);
});
test('question answers are hidden until requested; keyword reasons retain their separate behavior',async()=>{
  const fn=html.slice(html.indexOf('function configureQuestionAnswer('),html.indexOf('function closeKeywordDetail('));
  const elements={};
  const el=id=>elements[id]??=( {hidden:false,open:true,children:[],firstElementChild:{},setAttribute(k,v){this[k]=v},replaceChildren(...v){this.children=v},append(...v){this.children.push(...v)}} );
  let calls=0;
  const api=vm.runInNewContext('let questionAnswerGeneration=0;let keywordContext="current";'+fn+'\nconfigureQuestionAnswer',{$:el,rec:()=>({passage:'미가 4:1~5'}),readingGuide:async()=>{calls++;return {getQuestionAnswer}},readingText:(tag,text)=>({tag,text}),makeSkeleton:()=>({tag:'skeleton'}),readingLink:(text,url)=>({text,url})});
  api({isQuestion:true,rowKey:'미:4:1',questionType:'background'},'current');
  assert.equal(el('keywordDetailWhy').hidden,true);assert.equal(el('questionAnswerContent').hidden,true);assert.equal(calls,0);
  await el('questionAnswerToggle').onclick();
  assert.equal(calls,1);assert.equal(el('questionAnswerContent').hidden,false);assert.match(el('questionAnswerContent').children[0].text,/기원전 8세기/);
  await el('questionAnswerToggle').onclick();assert.equal(el('questionAnswerContent').hidden,true);assert.equal(calls,1);
  api({isQuestion:false},'current');assert.equal(el('questionAnswer').hidden,true);assert.equal(el('keywordDetailWhy').hidden,false);
});

test('each Micah section provides distinct passage-grounded meditation directions for each field',async()=>{
  const {getMeditationDirection}=await import('../passage-commentary.mjs');
  const targets=['god','response','lesson','apply','human','reflection','freeNote'];
  for(let c=1;c<=7;c++){
    for(const sec of getPassageCommentary('미가 '+c+':1~'+limits[c]).chapters[0].sections){
      const results=targets.map(t=>getMeditationDirection(sec.ref,t));
      for(const result of results){
        assert.equal(result.ref,sec.ref);
        assert.equal(result.anchor,'미:'+c+':'+sec.first);
        assert.equal(result.kind,'curated');
        assert.ok(result.text.length>45);
      }
      assert.equal(new Set(results.slice(0,4).map(r=>r.text)).size,4);
    }
  }
  const today=targets.map(t=>getMeditationDirection('미가 4:1~5',t));
  assert.match(today[0].text,/평화.*하나님/);
  assert.match(today[1].text,/기도/);
  assert.match(today[2].text,/갈등.*화해/);
  assert.match(today[3].text,/오늘.*관계/);
  assert.equal(getMeditationDirection('미가 4:1','god'),null,'do not imply interpretation for a partially included section');
  assert.equal(getMeditationDirection('요한복음 3:16','god'),null);
  assert.equal(getMeditationDirection('미가 4:1~5','invalid'),null);
});
