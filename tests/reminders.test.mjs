import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
function fixture(){
 const handlers={},notices=[],tabs=[];
 const self={addEventListener:(kind,fn)=>handlers[kind]=fn,registration:{scope:'https://byella77.github.io/meomum/',showNotification:async(title,options)=>notices.push({title,options})},clients:{matchAll:async()=>[],openWindow:async url=>tabs.push(url)},skipWaiting(){}};
 vm.runInNewContext(sw,{self,URL});
 async function emit(event,value){let wait;handlers[event]({...value,waitUntil:p=>wait=p});await wait}
 return {notices,tabs,emit};
}
test('push uses original Meomum app icon, handles evening practice, and opens the correct deep link',async()=>{
 const {notices,tabs,emit}=fixture();
 await emit('push',{data:{json:()=>({title:'오늘의 실천',date:'2026-12-22',page:'practice'})}});
 assert.equal(notices[0].options.icon,'https://byella77.github.io/meomum/assets/meomum-icon-192.png');
 assert.equal(notices[0].options.data.page,'practice');
 await emit('notificationclick',{notification:{data:notices[0].options.data,close(){}}});
 assert.equal(tabs[0],'https://byella77.github.io/meomum/?page=practice');
 await emit('push',{data:{json(){throw Error('bad payload')}}});
 assert.equal(notices[1].options.data.page,'study');
 assert.ok(notices[1].title);
});
test('the service worker never caches or intercepts private QT records',()=>{
 assert.doesNotMatch(sw,/addEventListener\(['"]fetch|caches\./);
});
test('backend handles independent daily claims, timezones and completion suppression with service-only subscriptions',()=>{
 const src=fs.readFileSync(new URL('../supabase/functions/meomum-push/index.ts',import.meta.url),'utf8');
 const sql=fs.readFileSync(new URL('../supabase/push-schema.sql',import.meta.url),'utf8');
 assert.match(src,/timeZone:timezone/);assert.match(src,/kind==="morning"\?"done":"practiceDone"/);
 assert.match(src,/col\+"\.is\.null,"\+col\+"\.lt\."\+local\.date/);
 assert.match(src,/db\.auth\.getUser\(token\)/);assert.match(src,/MEOMUM_CRON_SECRET/);
 assert.match(sql,/enable row level security/);assert.match(sql,/revoke all .* from anon, authenticated/);
});
