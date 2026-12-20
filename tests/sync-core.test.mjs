import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validDate,syncable,mergeRecord,mergePreservingBible,equal} from '../sync-core.mjs';
test('reject invalid dates and ignore cache-only fields',()=>{
 assert.equal(validDate('2026-02-30'),false);
 assert.equal(validDate('2026-12-20'),true);
 assert.deepEqual(syncable({'2026-12-20':{passage:'미가 3:1~12',bible:'cached',bibleRef:'미가3:1~12',bibleVersion:'개역개정',freeNote:'기록'},bad:{x:1}}),{'2026-12-20':{passage:'미가 3:1~12',freeNote:'기록'}});
});
test('independent edits merge without losing notes',()=>{
 const base={freeNote:'old',god:'old',highlights:{1:'yellow'}};
 const m=mergeRecord(base,{...base,freeNote:'new',highlights:{1:'yellow',2:'green'}},{...base,god:'remote',highlights:{1:'yellow',3:'pink'}});
 assert.equal(m.conflicts.length,0);
 assert.equal(equal(m.record,{freeNote:'new',god:'remote',highlights:{1:'yellow',2:'green',3:'pink'}}),true);
});
test('simultaneous edits retain both values as conflict',()=>{
 const m=mergeRecord({freeNote:'base'},{freeNote:'phone'},{freeNote:'tablet'});
 assert.equal(m.record.freeNote,'phone');assert.deepEqual(m.conflicts,[{path:['freeNote'],base:'base',local:'phone',remote:'tablet'}]);
});
test('remote completion and local text merge',()=>{
 const m=mergeRecord({done:false,freeNote:'a'},{done:false,freeNote:'b'},{done:true,freeNote:'a'});
 assert.equal(equal(m.record,{done:true,freeNote:'b'}),true);
});
test('local cache retained only when passage stays the same',()=>{
 const local={passage:'미가',bible:'local',bibleRef:'미가3:1',bibleVersion:'개역개정'};
 assert.equal(mergePreservingBible(local,{passage:'미가'}).bible,'local');
 assert.equal(mergePreservingBible(local,{passage:'다른 범위'}).bible,undefined);
});
