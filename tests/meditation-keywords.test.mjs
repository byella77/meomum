import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const core=html.match(/\/\* highlight-core:start \*\/([\s\S]*?)\/\* highlight-core:end \*\//)[1];
const keywords=html.match(/\/\* meditation-keywords:start \*\/([\s\S]*?)\/\* meditation-keywords:end \*\//)[1];
const api=vm.runInNewContext(core+'\n'+keywords+'\n({verseRows,setAnnotationColor,manualKeywordCards,suggestPassageKeywords,appendKeyword,keywordIsLong,meditationBlocks,KEYWORD_TARGET})',{bookNames:['미가','요한복음'],shortNames:['미','요']});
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
test('human notes are optional and included in final meditation without changing older formats',()=>{
  const old={god:'하나님 발견',response:'기도',lesson:'교훈',apply:'적용'};
  assert.equal(api.meditationBlocks(old).length,4);
  const updated=plain(api.meditationBlocks({...old,human:'인간 발견'}));
  assert.equal(updated.length,5);assert.equal(updated[1].body,'인간 발견');
  assert.equal(updated.at(-1).body,'적용');
});
test('direct selection is the default; optional lightbulb exists in all meditation modes',()=>{
  assert.match(html,/keywordSuggestionsOpen=false/);
  assert.match(html,/id="keywordBulb"[^>]*aria-pressed="false"/);
  assert.match(html,/id="observeBulb"[^>]*aria-pressed="false"/);
  assert.match(html,/id="freeBulb"[^>]*aria-pressed="false"/);
  assert.match(html,/id="human"/);
});
