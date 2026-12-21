// Push only: no caching or interception of private records.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('push',event=>{
 let data={};try{data=event.data?.json()||{}}catch{}
 const page=data.page==='practice'?'practice':'study';
 event.waitUntil(self.registration.showNotification(data.title||'오늘도 말씀 앞에 머물러요.',{
  body:data.body||'하나님과 함께하는 시간을 가져보세요.',
  icon:new URL('./assets/meomum-icon-192.png',self.registration.scope).href,
  badge:new URL('./assets/meomum-icon-32.png',self.registration.scope).href,
  tag:'meomum-'+page+'-'+String(data.date||''),data:{page}
 }));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const page=event.notification.data?.page==='practice'?'practice':'study';
 const url=new URL('./?page='+page,self.registration.scope).href;
 event.waitUntil((async()=>{
  const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const existing=list.find(c=>c.url.startsWith(self.registration.scope));
  if(existing){await existing.navigate(url);return existing.focus()}
  return self.clients.openWindow(url)
 })());
});
