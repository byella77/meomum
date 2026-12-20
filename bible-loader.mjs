// Byte-offset index for the existing external source. No Bible text is hosted in this repository.
export const REVISION='883e8f89b65710dd00a50f675b256cb2709cc90f';
export const BIBLE_URL='https://raw.githubusercontent.com/stranger828/bibleAPI/'+REVISION+'/bible_structured.json';
const INDEX_URL=new URL('./bible-index.json?v='+REVISION,import.meta.url);
const CACHE_KEY='meomum-bible-cache-v1:'+REVISION;
const MAX_CACHE_CHARS=180000;
const keyFor=({book,start,end,first,last})=>[book,start,first,end,last].join(':');
const okRow=r=>r&&typeof r.book==='string'&&Number.isInteger(r.chapter)&&Number.isInteger(r.verse)&&r.verse>0&&typeof r.content==='string'&&r.content.trim();
function validateIndex(index){
  if(index?.revision!==REVISION||!Number.isInteger(index.bytes)||!index.books||Object.keys(index.books).length!==66||Object.values(index.books).reduce((n,c)=>n+c.length,0)!==1189)throw Error('Invalid Bible index');
  return index;
}
function chapterEntries(index,{book,start,end,first,last}){
  const chapters=index.books[book];
  if(!chapters||start<1||end<start||end>chapters.length||first<1||last<1||(start===end&&last<first))throw new RangeError('Invalid Bible range');
  const entries=chapters.slice(start-1,end);
  if(entries.some(e=>!Array.isArray(e)||e.length!==4||e.some(n=>!Number.isInteger(n))||e[0]<0||e[1]<=e[0]||e[1]>index.bytes||e[2]<1||e[3]<1))throw Error('Invalid offsets');
  for(let i=1;i<entries.length;i++)if(entries[i][0]<entries[i-1][1])throw Error('Invalid offset order');
  if(first>entries[0][3]||last>entries.at(-1)[3])throw new RangeError('Invalid verse range');
  return entries;
}
function validateRange(rows,range,entries){
  if(!Array.isArray(rows)||rows.length!==entries.reduce((n,e)=>n+e[2],0))throw Error('Unexpected range length');
  let pos=0;
  for(let i=0;i<entries.length;i++){
    let prior=0;
    for(let j=0;j<entries[i][2];j++){
      const r=rows[pos++];
      if(!okRow(r)||r.book!==range.book||r.chapter!==range.start+i||r.verse<=prior)throw Error('Unexpected verse');
      prior=r.verse;
    }
    if(prior!==entries[i][3])throw Error('Unexpected chapter end');
  }
  return rows;
}
export function formatPassage(rows,{book,start,end,first,last}){
  const chapters=new Map();
  for(const r of rows){
    if(r.book!==book||r.chapter<start||r.chapter>end)continue;
    if(!okRow(r))throw Error('Invalid verse data');
    if(!chapters.has(r.chapter))chapters.set(r.chapter,[]);
    chapters.get(r.chapter).push(r);
  }
  const lines=[];let missing=0;
  for(let chapter=start;chapter<=end;chapter++){
    const verses=(chapters.get(chapter)||[]).sort((a,b)=>a.verse-b.verse);
    const min=chapter===start?first:1,max=chapter===end?last:verses.at(-1)?.verse;
    if(!max||min>max)throw new RangeError('Invalid verse range');
    const seen=new Set();
    for(const r of verses){
      if(r.verse<min||r.verse>max)continue;
      if(seen.has(r.verse))throw Error('Duplicate verse');
      seen.add(r.verse);
      lines.push((start===end?r.verse:r.chapter+':'+r.verse)+' '+r.content.trim());
    }
    missing+=max-min+1-seen.size;
  }
  if(!lines.length)throw Error('No verses returned');
  return {lines,missing};
}
export function createBibleLoader({fetcher=(...a)=>fetch(...a),storage}={}){
  let indexPromise,fullPromise;
  const pending=new Map(),memory=new Map();
  const cacheStorage=()=>{try{return storage??globalThis.localStorage}catch{return null}};
  function readCache(){
    try{const data=JSON.parse(cacheStorage()?.getItem(CACHE_KEY)||'[]');return Array.isArray(data)?data:[]}catch{return []}
  }
  function validCached(v){return v&&Array.isArray(v.lines)&&v.lines.length&&v.lines.every(x=>typeof x==='string')&&Number.isInteger(v.missing)&&v.missing>=0}
  function cached(key){
    if(memory.has(key))return memory.get(key);
    const hit=readCache().find(x=>Array.isArray(x)&&x[0]===key&&validCached(x[1]));
    if(hit){memory.set(key,hit[1]);return hit[1]}
  }
  function remember(key,result){
    if(!validCached(result))return;
    memory.set(key,result);
    try{
      const items=[[key,result],...readCache().filter(x=>Array.isArray(x)&&x[0]!==key&&validCached(x[1]))].slice(0,100);
      while(items.length&&JSON.stringify(items).length>MAX_CACHE_CHARS)items.pop();
      cacheStorage()?.setItem(CACHE_KEY,JSON.stringify(items));
    }catch{/* quota or unavailable storage does not block reading */}
  }
  function loadIndex(){
    if(!indexPromise)indexPromise=fetcher(INDEX_URL).then(async r=>{if(!r.ok)throw Error('Bible index unavailable');return validateIndex(await r.json())}).catch(e=>{indexPromise=null;throw e});
    return indexPromise;
  }
  function loadFull(){
    if(!fullPromise)fullPromise=fetcher(BIBLE_URL).then(async r=>{if(!r.ok)throw Error('Bible source unavailable');const data=await r.json();if(!Array.isArray(data)||data.length<30000||!okRow(data[0]))throw Error('Invalid full Bible');return data}).catch(e=>{fullPromise=null;throw e});
    return fullPromise;
  }
  async function fetchPassage(range){
    let index;
    try{index=await loadIndex()}catch{return formatPassage(await loadFull(),range)}
    const entries=chapterEntries(index,range),start=entries[0][0],end=entries.at(-1)[1]-1;
    try{
      const r=await fetcher(BIBLE_URL,{headers:{Range:'bytes='+start+'-'+end}});
      if(r.status===206){
        const data=await r.arrayBuffer();
        if(data.byteLength!==end-start+1)throw Error('Unexpected byte count');
        const contentRange=r.headers?.get('content-range');
        if(contentRange&&contentRange!=='bytes '+start+'-'+end+'/'+index.bytes)throw Error('Unexpected content range');
        const rows=JSON.parse('['+new TextDecoder('utf-8',{fatal:true}).decode(data)+']');
        return formatPassage(validateRange(rows,range,entries),range);
      }
      if(r.status===200){
        // Some proxies ignore Range and return the entire array.
        const data=await r.json();
        if(!Array.isArray(data)||data.length<30000||!okRow(data[0]))throw Error('Invalid full Bible');
        fullPromise=Promise.resolve(data);
        return formatPassage(data,range);
      }
      throw Error('Partial source unavailable');
    }catch(e){if(e instanceof RangeError)throw e;return formatPassage(await loadFull(),range)}
  }
  return {
    load(range,{force=false}={}){
      const key=keyFor(range);
      if(!force){const hit=cached(key);if(hit)return Promise.resolve(hit)}
      if(pending.has(key))return pending.get(key);
      const task=fetchPassage(range).then(result=>{remember(key,result);return result}).finally(()=>pending.delete(key));
      pending.set(key,task);return task;
    }
  };
}
