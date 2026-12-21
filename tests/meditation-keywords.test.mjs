import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const core=html.match(/\/\* highlight-core:start \*\/([\s\S]*?)\/\* highlight-core:end \*\//)[1];
const keywords=html.match(/\/\* meditation-keywords:start \*\/([\s\S]*?)\/\* meditation-keywords:end \*\//)[1];
const api=vm.runInNewContext(core+'\n'+keywords+'\n({verseRows,setAnnotationColor,manualKeywordCards,suggestPassageKeywords,appendKeyword,keywordIsLong,meditationBlocks,KEYWORD_TARGET,suggestQuestions,keywordAllows,keywordReason,buildQuestionCopy,fallbackMeditationDirection})',{bookNames:['미가','요한복음'],shortNames:['미','요']});
const plain=x=>JSON.parse(JSON.stringify(x));
test('manual partial highlights extract only the exact highlighted expression and use the correct field',()=>{
  const r={passage:'미가 3:1~2',bible:'1 정의를 행하라\n2 마음에 악을 품었다'};
  const rows=api.verseRows(r);
  api.setAnnotationColor(r,rows[0],0,2,'#f5e6a5');
  api.setAnnotationColor(r,rows[1],4,6,'#f1d4da');
  const cards=plain(api.manualKeywordCards(r,rows));
  assert.equal(cards[0].text,'정의');assert.equal(cards[0].rowKey,'미:3:1');
  assert.equal(api.KEYWORD_TARGET[cards[0].color],'god');
  assert.equal(api.KEYWORD_TARGET[cards[1].color],'human');
  assert.equal(cards[0].kind,'manual');
});
test('erased and stale annotations do not create keyword cards for new text',()=>{
  const r={passage:'미가 3:1',bibleRef:'미가3:1',bible:'1 정의로운 삶'};
  let rows=api.verseRows(r);
  api.setAnnotationColor(r,rows[0],0,2,'#f5e6a5');
  assert.equal(api.manualKeywordCards(r,rows).length,1);
  api.setAnnotationColor(r,rows[0],0,2,'transparent');
  assert.equal(api.manualKeywordCards(r,rows).length,0);
  api.setAnnotationColor(r,rows[0],0,2,'#f5e6a5');
  r.bible='1 다른 본문';assert.equal(api.manualKeywordCards(r,api.verseRows(r)).length,0);
  r.bible='1 정의로운 삶';r.passage='요한복음 3:1';assert.equal(api.manualKeywordCards(r,api.verseRows(r)).length,0);
});
test('automatic suggestions read the entire passage without any highlight and preserve source anchors',()=>{
  const r={passage:'미가 3:1~4',bible:'1 여호와의 영이 역사하신다\n2 뇌물로 정직을 버린다\n3 정의를 행하라\n4 여호와께서 불의에 심판하신다'};
  const rows=api.verseRows(r);
  assert.equal(api.manualKeywordCards(r,rows).length,0);
  const cards=plain(api.suggestPassageKeywords(rows));
  assert.ok(cards.some(c=>c.text==='하나님의 영'&&c.rowKey==='미:3:1'&&c.color==='#f5e6a5'));
  assert.ok(cards.some(c=>c.text==='뇌물과 돈'&&c.rowKey==='미:3:2'&&c.color==='#f1d4da'));
  assert.ok(cards.some(c=>c.text==='정의'&&c.color==='#d7e3f5'));
  assert.ok(cards.every(c=>rows[c.index].key===c.rowKey&&c.kind==='suggestion'));
  assert.equal(cards.filter(c=>c.color==='#d6e8c9').length,0,'no forced grace claim when no matching evidence');
  assert.equal(r.god,undefined,'suggestions do not write meditation');
});
test('keyword insertion adds only a short expression, preserves original writing, and rejects duplicates',()=>{
  assert.deepEqual(plain(api.appendKeyword('기존 묵상','공의')), {text:'기존 묵상\n공의',added:true});
  assert.deepEqual(plain(api.appendKeyword('기존 묵상\n공의','공의')), {text:'기존 묵상\n공의',added:false});
  assert.equal(api.keywordIsLong('이 문장은 매우 길어서 키워드를 직접 정해야 하는 테스트 문장입니다'),true);
  assert.equal(api.keywordIsLong('하나님의 영'),false);
});
test('final guided format has exactly four ordered headings and preserves observation and lesson text',()=>{
  const old={god:'하나님 발견',response:'기도',lesson:'교훈',apply:'적용'};
  const headings=['1-1. 하나님은 누구신가?','1-2. 반응','2-1. 교훈 및 깨달음','2-2. 적용'];
  assert.deepEqual(plain(api.meditationBlocks(old)).map(x=>x.title),headings);
  const original={...old,human:'인간 발견'};
  const updated=plain(api.meditationBlocks(original));
  assert.deepEqual(updated.map(x=>x.title),headings);
  assert.equal(updated[2].body,'인간 발견\n\n교훈');
  assert.equal(updated.at(-1).body,'적용');
  assert.equal(original.human,'인간 발견');assert.equal(original.lesson,'교훈');
  assert.equal(api.meditationBlocks({human:'관찰 기록'})[2].body,'관찰 기록');
});
test('direct selection is the default; optional lightbulb exists in all meditation modes',()=>{
  assert.match(html,/keywordSuggestionsOpen=new Set\(\)/);
  assert.match(html,/id="keywordBulb"[^>]*aria-pressed="false"/);
  assert.match(html,/id="observeBulb"[^>]*aria-pressed="false"/);
  assert.match(html,/id="freeBulb"[^>]*aria-pressed="false"/);
  assert.match(html,/id="human"/);
});

test('questions are complete, anchored to actual passage text and remain optional',()=>{
  const rows=api.verseRows({passage:'미가 3:1~5',bible:'1 정의를 알라\n2 악을 행한다\n3 여호와의 영이 임한다\n4 여호와께서 응답하지 아니하신다\n5 선지자에 관한 말씀'});
  const questions=plain(api.suggestQuestions(rows));
  assert.equal(questions.length,5);
  assert.ok(questions.every(c=>c.isQuestion&&c.text.endsWith('?')&&c.reason&&rows[c.index].text.includes(c.evidence)));
  assert.ok(questions.some(c=>c.rowKey==='미:3:1'&&c.text.includes('정의')));
  assert.ok(questions.some(c=>c.rowKey==='미:3:4'&&c.text.includes('이유')));
  assert.equal(api.suggestQuestions([]).length,0);
  assert.ok(api.suggestQuestions([{text:'낯선 문장',key:'test',hash:'x'}]).every(c=>c.text.endsWith('?')));
});
test('field-specific suggestions support prayer, action, reflection without inventing personal notes',()=>{
  const god={kind:'suggestion',color:'#f5e6a5',text:'하나님의 영',evidence:'여호와의 영'};
  const human={kind:'suggestion',color:'#f1d4da',text:'불의',evidence:'불의'};
  assert.ok(api.keywordAllows('response',god));
  assert.ok(!api.keywordAllows('response',human));
  assert.ok(api.keywordAllows('apply',human)&&api.keywordAllows('reflection',human));
  assert.ok(!api.keywordAllows('observe',god));
  assert.match(api.keywordReason('response',god),/여호와의 영.*기도|여호와의 영.*간구/);
  assert.match(api.keywordReason('apply',human),/구체적인 행동/);
  for(const id of ['humanBulb','lessonBulb','responseBulb','applyBulb','reflectionBulb'])assert.match(html,new RegExp('id="'+id+'"[^>]*aria-pressed="false"'));
});
test('question copy contains only passage and selected or written question; long questions append intact',()=>{
  const long='이 본문이 처음 전달된 역사적 상황과 수신자들은 어떤 관계가 있었으며, 그들에게 어떠한 메시지가 전해졌나요?';
  assert.equal(api.buildQuestionCopy('미가 3:1~12','  '+long+'  '),'미가 3:1~12\n\n'+long);
  assert.equal(api.buildQuestionCopy('미가 3:1~12','  '),'');
  assert.equal(api.appendKeyword('기존 기록',long,300).text,'기존 기록\n'+long);
  assert.equal(api.appendKeyword(long,long,300).added,false);
});
test('manual highlights display the full selected span, and card click opens detail before writing',()=>{
  assert.match(html,/label.textContent=card.text;/);
  assert.match(html,/button.onclick=\(\)=>openKeywordDetail\(target,card\)/);
  assert.match(html,/keywordDetailVerse'\).textContent=row.text/);
});

test('unprepared passages receive field-specific verse-grounded prompts, not invented interpretations',()=>{
  const record={passage:'요한복음 3:1~2',bible:'1 한 사람이 있었다\n2 예수께 와서 말했다'};
  const rows=api.verseRows(record);
  const prompts=['god','response','lesson','apply','human','freeNote','reflection'].map(t=>api.fallbackMeditationDirection(t,rows));
  assert.ok(prompts.every(p=>p.kind==='prompt'&&rows.some(r=>r.key===p.anchor)));
  assert.equal(new Set(prompts.map(p=>p.text)).size,prompts.length);
  assert.match(prompts[0].text,/하나님/);
  assert.match(prompts[1].text,/기도/);
  assert.match(prompts[2].text,/내가/);
  assert.match(prompts[3].text,/오늘 언제, 누구에게, 무엇을/);
  assert.equal(record.god,undefined);
  assert.equal(api.fallbackMeditationDirection('god',[]),null);
});

test('direction card is optional, read-only and does not render automatic keyword chips',()=>{
  const source=html.slice(html.indexOf('async function renderMeditationDirection('),html.indexOf('function toggleKeywordSuggestions('));
  assert.match(source,/keywordSuggestionsOpen.has\(target\)&&node.isConnected/);
  assert.match(source,/if\(directionOpen\)renderMeditationDirection/);
  assert.match(source,/auto=open&&target==='observe'/);
  assert.doesNotMatch(source,/추천 키워드/);
  assert.doesNotMatch(source,/\b(?:save|addKeyword)\(/);
});
