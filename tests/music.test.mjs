import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TRACKS, trackForDay, createMusicController } from '../music.mjs';

function fixture(overrides={}) {
  const calls=[], map=new Map(), sources=[];
  const context={
    state:'running',currentTime:12,destination:{},
    resume(){calls.push('resume');return Promise.resolve()},
    decodeAudioData(bytes){calls.push('decode');return Promise.resolve({bytes})},
    createBufferSource(){
      const source={loop:false, connect(){},disconnect(){},
        start(){calls.push('start')},stop(t){calls.push(['stop',t])}};
      sources.push(source);return source;
    },
    createGain(){return {connect(){},disconnect(){},gain:{
      setValueAtTime:(...v)=>calls.push(['value',...v]),
      setTargetAtTime:(...v)=>calls.push(['target',...v]),
      cancelScheduledValues:(...v)=>calls.push(['cancel',...v]),
    }}},
  };
  const storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
  const options={contextFactory:()=>context,storage,fetchAudio:async f=>{calls.push(['fetch',f]);return new ArrayBuffer(4)},...overrides};
  return {music:createMusicController(options),calls,map,sources,options};
}

test('three distinct consecutive days, repeat schedule, valid mp3 files',()=>{
  const days=['2026-12-22','2026-12-23','2026-12-24'];
  assert.equal(new Set(days.map(d=>trackForDay(d).id)).size,3);
  assert.equal(trackForDay(days[0]),trackForDay('2026-12-25'));
  for(const t of TRACKS){
    const a=fs.readFileSync(new URL('../assets/music/'+t.file,import.meta.url));
    assert.ok(a.length>10000);assert.equal(a.subarray(0,3).toString(),'ID3');
  }
});
test('no autoplay, resume before fetch, quiet default, looping, no restart',async()=>{
  const {music,calls,sources}=fixture();
  assert.equal(music.state().status,'idle');assert.equal(calls.length,0);
  assert.equal(await music.begin('2026-12-22'),true);
  assert.equal(calls[0],'resume');assert.equal(calls[1][0],'fetch');
  assert.equal(sources[0].loop,true);
  assert.ok(calls.some(c=>Array.isArray(c)&&c[0]==='target'&&c[1]===.2));
  await music.begin('2026-12-22');assert.equal(sources.length,1);
});
test('volume persists, completion fades, subsequent meditation can restart',async()=>{
  const {music,calls,map,options}=fixture();
  await music.begin('2026-12-22');music.setVolume(35);
  assert.equal(map.get('meomum-music-volume'),'35');
  assert.ok(calls.some(c=>Array.isArray(c)&&c[0]==='target'&&c[1]===.35));
  music.finish();
  assert.equal(music.state().status,'idle');assert.equal(music.state().enabled,true);
  assert.ok(calls.some(c=>Array.isArray(c)&&c[0]==='stop'&&c[1]>12));
  assert.equal(createMusicController(options).state().volume,35);
  assert.equal(await music.begin('2026-12-22'),true);
  assert.equal(calls.filter(c=>c==='decode').length,1);
});
test('mute persists, header play explicitly re-enables music',async()=>{
  const {music,options}=fixture();
  await music.begin('2026-12-22');await music.toggle('2026-12-22');
  assert.equal(music.state().enabled,false);
  const restored=createMusicController(options);
  assert.equal(await restored.begin('2026-12-23'),false);
  assert.equal(await restored.toggle('2026-12-23'),true);
  assert.equal(restored.state().enabled,true);
});
test('completion cancels asynchronous loading, no late playback',async()=>{
  let resolve;
  const {music,calls}=fixture({fetchAudio:()=>new Promise(r=>resolve=r)});
  const play=music.begin('2026-12-22');
  await Promise.resolve();music.finish();resolve(new ArrayBuffer(4));
  assert.equal(await play,false);assert.ok(!calls.includes('start'));
});
test('fetch failure permits retry without blocking meditation',async()=>{
  let calls=0;
  const {music}=fixture({fetchAudio:async()=>{if(++calls===1)throw Error('offline');return new ArrayBuffer(4)}});
  assert.equal(await music.begin('2026-12-22'),false);assert.equal(music.state().status,'error');
  assert.equal(await music.begin('2026-12-22'),true);
});
test('real app exposes settings and uses user gestures; successfully saved completion fades',()=>{
  const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html,/class="today-primary" onclick="window\.meomumMusic\?\.begin\(day\);show\('study'\)"/);
  assert.match(html,/id="musicToggle"/);
  assert.match(html,/id="musicPreference" checked/);
  assert.match(html,/id="musicVolume" min="0" max="100"/);
  assert.match(html,/window\.meomumMusic\?\.finish\(\);\s*openCompletion\(first,before\)/);
  assert.match(html,/src="\.\/music\.mjs\?v=/);
});
