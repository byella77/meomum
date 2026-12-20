import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBibleLoader,formatPassage,BIBLE_URL,REVISION} from '../bible-loader.mjs';
const index=JSON.parse(readFileSync(new URL('../bible-index.json',import.meta.url),'utf8'));
const range={book:'미',start:3,end:3,first:1,last:3};
const rows=[1,2,3].map(verse=>({book:'미',chapter:3,verse,content:'테스트 구절 '+verse}));
const chunk=new TextEncoder().encode(rows.map(r=>JSON.stringify(r)).join(',\n'));
function fixture(){
  const idx=structuredClone(index);idx.books['미'][2]=[100,100+chunk.byteLength,3,3];
  const calls=[],map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const fetcher=async(url,options)=>{
    const address=String(url);calls.push({address,options});
    if(address.includes('bible-index.json'))return {ok:true,json:async()=>idx};
    assert.equal(address,BIBLE_URL);assert.equal(options.headers.Range,'bytes=100-'+(100+chunk.byteLength-1));
    return {status:206,headers:{get:()=>null},arrayBuffer:async()=>chunk.buffer};
  };
  return {idx,calls,fetcher,storage,map};
}
test('offset index covers 66 books and 1189 chapters with no scripture text',()=>{
  assert.equal(index.revision,REVISION);assert.equal(Object.keys(index.books).length,66);
  assert.equal(Object.values(index.books).flat().length,1189);
  assert.ok(Object.values(index.books).flat().every(e=>e.length===4&&e.every(Number.isInteger)));
  assert.equal(index.books['미'][2][1]-index.books['미'][2][0],3015);
});
test('one chapter byte range loads without the entire Bible; repeated requests use persistent cache',async()=>{
  const {calls,fetcher,storage}=fixture();
  const loader=createBibleLoader({fetcher,storage});
  const [a,b]=await Promise.all([loader.load(range),loader.load(range)]);
  assert.deepEqual(a,b);assert.equal(a.lines.length,3);assert.equal(a.missing,0);
  assert.equal(calls.length,2);
  const next=createBibleLoader({fetcher:async()=>{throw Error('offline')},storage});
  assert.deepEqual(await next.load(range),a);
});
test('multi-chapter verse numbers remain distinct and omissions explicitly counted',()=>{
  const data=[
    {book:'미',chapter:2,verse:12,content:'테스트 A'},
    {book:'미',chapter:2,verse:13,content:'테스트 B'},
    {book:'미',chapter:3,verse:1,content:'테스트 C'},
    {book:'미',chapter:3,verse:3,content:'테스트 D'}];
  const result=formatPassage(data,{book:'미',start:2,end:3,first:12,last:3});
  assert.deepEqual(result.lines.map(x=>x.split(' ')[0]),['2:12','2:13','3:1','3:3']);
  assert.equal(result.missing,1);
});
test('invalid range is rejected before a network chapter read',async()=>{
  const {calls,fetcher,storage}=fixture();
  await assert.rejects(createBibleLoader({fetcher,storage}).load({...range,last:4}),RangeError);
  assert.equal(calls.length,1);
});
test('a missing Range response falls back to full original source without false partial text',async()=>{
  const {idx,storage}=fixture();let calls=0;
  const data=[...rows,...Array.from({length:30000},(_,i)=>({book:'창',chapter:1,verse:i+1,content:'테스트'}))];
  const fetcher=async(url,options)=>{
    calls++;
    if(String(url).includes('bible-index.json'))return {ok:true,json:async()=>idx};
    if(options?.headers?.Range)return {status:206,arrayBuffer:async()=>new ArrayBuffer(0)};
    return {ok:true,json:async()=>data};
  };
  assert.equal((await createBibleLoader({fetcher,storage}).load(range)).lines.length,3);
  assert.equal(calls,3);
});
test('unavailable local cache does not prevent passage reading',async()=>{
  const {fetcher}=fixture();const storage={getItem(){throw Error('disabled')},setItem(){throw Error('quota')}};
  assert.equal((await createBibleLoader({fetcher,storage}).load(range)).lines.length,3);
});
