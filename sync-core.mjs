const clone = x => x === undefined ? undefined : JSON.parse(JSON.stringify(x));
const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
function stable(x) {
  if (isObject(x)) return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';
  if (Array.isArray(x)) return '['+x.map(stable).join(',')+']';
  return JSON.stringify(x);
}
export const equal = (a,b) => stable(a)===stable(b);
export function validDate(s) {
  if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d=new Date(s+'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0,10)===s;
}
// Public scripture is fetched separately and is not replicated into the online account.
export function syncPayload(record) {
  const r=clone(record)||{};
  if(r.bibleVersion==='개역개정' && r.bibleRef){delete r.bible;delete r.bibleRef;delete r.bibleVersion;delete r.bibleMissing;}
  return r;
}
export function syncable(db) {
  return Object.fromEntries(Object.entries(db||{}).filter(([k,v])=>validDate(k)&&isObject(v)).map(([k,v])=>[k,syncPayload(v)]).filter(([,v])=>Object.keys(v).length));
}
// Three-way merge. A conflict is never silently overwritten: keep the local
// choice in memory, preserve both versions in a dedicated conflict backup.
export function mergeRecord(base,local,remote) {
  const conflicts=[];
  function merge(b,l,r,path) {
    if(equal(l,r)) return clone(l);
    if(equal(l,b)) return clone(r);
    if(equal(r,b)) return clone(l);
    if(isObject(l)&&isObject(r)&&(b===undefined||isObject(b))){
      const out=Object.create(null);
      for(const key of new Set([...Object.keys(b||{}),...Object.keys(l),...Object.keys(r)])){
        if(['__proto__','constructor','prototype'].includes(key)) continue;
        const v=merge(b?.[key],l[key],r[key],[...path,key]);
        if(v!==undefined) out[key]=v;
      }
      return out;
    }
    conflicts.push({path,base:clone(b),local:clone(l),remote:clone(r)});
    return clone(l);
  }
  return {record:merge(base||{},local||{},remote||{},[]),conflicts};
}
export function mergePreservingBible(local,cloud) {
  const actual=clone(cloud)||{};
  if(local?.bibleVersion==='개역개정'&&local?.bibleRef && local.passage===actual.passage && !actual.bible){
    for(const k of ['bible','bibleRef','bibleVersion','bibleMissing']) if(local[k]!==undefined)actual[k]=local[k];
  }
  return actual;
}
