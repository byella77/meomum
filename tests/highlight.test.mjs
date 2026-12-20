import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const core=html.match(/\/\* highlight-core:start \*\/([\s\S]*?)\/\* highlight-core:end \*\//)[1];
const api=vm.runInNewContext(core+'\n({verseRows,verseFingerprint,recolorRanges,migrateLegacyAnnotations,setAnnotationColor,annotationSegments,wordRanges})',{bookNames:['미가','요한복음'],shortNames:['미','요']});
const plain=x=>JSON.parse(JSON.stringify(x));
const yellow='#f5e6a5',green='#d6e8c9';
test('partial range paints only chosen text',()=>{
 const r={passage:'미가 3:1~3',bible:'1 일어나 말씀을 들으라'};
 const row=api.verseRows(r)[0];const selected=row.text.indexOf('말씀을');
 assert.deepEqual(plain(api.setAnnotationColor(r,row,selected,selected+3,yellow)),[[selected,selected+3,yellow]]);
 assert.equal(row.text.slice(selected,selected+3),'말씀을');
});
test('overlapping ranges replace only the selected section, eraser leaves neighbors',()=>{
 const a=api.recolorRanges([[0,10,yellow]],3,7,green,10);
 assert.deepEqual(plain(a),[[0,3,yellow],[3,7,green],[7,10,yellow]]);
 const b=api.recolorRanges(a,4,6,'transparent',10);
 assert.deepEqual(plain(b),[[0,3,yellow],[3,4,green],[6,7,green],[7,10,yellow]]);
 assert.deepEqual(plain(api.recolorRanges(b,0,10,yellow,10)),[[0,10,yellow]]);
});
test('legacy highlight and memo remain and migrate to stable verse reference',()=>{
 const r={passage:'미가 3:1~3',bible:'1 첫 문장\n2 두 번째 문장\n3 세 번째 문장',highlights:{1:yellow},verseMemos:{1:'기존 메모'}};
 const rows=api.verseRows(r);assert.equal(api.migrateLegacyAnnotations(r,rows),true);
 assert.equal(r.verseAnnotations['미:3:2'].memo,'기존 메모');
 assert.deepEqual(plain(api.annotationSegments(r,rows[1])),[[0,rows[1].text.length,yellow]]);
 assert.equal(r.highlights[1],yellow);assert.equal(r.verseMemos[1],'기존 메모');
 r.bible='2 두 번째 문장\n3 세 번째 문장';
 assert.equal(api.verseRows(r)[0].key,'미:3:2');
 assert.deepEqual(plain(api.annotationSegments(r,api.verseRows(r)[0])),[[0,rows[1].text.length,yellow]]);
 assert.equal(api.migrateLegacyAnnotations(r,api.verseRows(r)),false);
});
test('multi-chapter labels identify separate verses, including same verse number',()=>{
 const r={passage:'요한복음 3:15~4:2',bible:'3:15 앞\n3:16 가운데\n4:1 다음\n4:2 끝'};
 assert.deepEqual(plain(api.verseRows(r).map(x=>x.key)),['요:3:15','요:3:16','요:4:1','요:4:2']);
});
test('changed verse text hides old positional range without deleting it',()=>{
 const r={passage:'미가 3:1',bible:'1 첫 문장'};const old=api.verseRows(r)[0];
 api.setAnnotationColor(r,old,0,2,yellow);r.bible='1 다른 문장';const revised=api.verseRows(r)[0];
 assert.equal(revised.key,old.key);assert.deepEqual(plain(api.annotationSegments(r,revised)),[]);
 assert.deepEqual(plain(api.annotationSegments(r,old)),[[0,2,yellow]]);
});
test('word boundaries include Korean and preserve spaces',()=>{
 assert.deepEqual(plain(api.wordRanges('말씀 앞에  머묾')),[[0,2],[3,5],[7,9]]);
});
test('manual lines with no reliable verse numbers are not matched by index alone',()=>{
 const r={passage:'미가 3:1~3',bible:'말씀 앞에\n묵상하기'};const a=api.verseRows(r)[0];
 r.bible='다른 문장\n말씀 앞에';const b=api.verseRows(r)[0];
 assert.notEqual(a.key,b.key);
});

const guideSource=html.match(/\/\* highlight-guide:start \*\/([\s\S]*?)\/\* highlight-guide:end \*\//)[1];
const guide=vm.runInNewContext(core+'\n'+guideSource+'\n({HIGHLIGHT_GUIDE,HIGHLIGHT_ERASER,highlightIcon,HIGHLIGHT_COLORS})',{bookNames:['미가'],shortNames:['미']});
test('every highlight meaning retains its original stored color and accessible icon',()=>{
 const byColor=Object.fromEntries(guide.HIGHLIGHT_GUIDE.map(item=>[item.color,item.label]));
 assert.equal(byColor['#f5e6a5'],'하나님은 누구신가?');
 assert.equal(byColor['#f1d4da'],'인간은 어떤 존재인가?');
 assert.equal(byColor['#d6e8c9'],'하나님의 은혜');
 assert.equal(byColor['#d7e3f5'],'교훈과 명령');
 assert.equal(byColor['#e5d9f2'],'질문과 더 깊은 묵상');
 assert.equal(new Set(guide.HIGHLIGHT_GUIDE.map(i=>i.icon)).size,5);
 for(const item of [...guide.HIGHLIGHT_GUIDE,guide.HIGHLIGHT_ERASER])assert.match(guide.highlightIcon(item),/aria-hidden="true"/);
 assert.match(html,/id="highlightHelpToggle"[^>]*aria-controls="highlightHelp"[^>]*aria-expanded="false"/);
 assert.match(html,/id="highlightHelp"[^>]*hidden/);
});
