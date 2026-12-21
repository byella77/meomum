import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
const env=(k:string)=>Deno.env.get(k)||"";
const allowedOrigin="https://byella77.github.io";
const cors={"Access-Control-Allow-Origin":allowedOrigin,"Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type, x-meomum-cron","Access-Control-Allow-Methods":"POST, OPTIONS","Vary":"Origin"};
const json=(value:unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{...cors,"Content-Type":"application/json"}});
const table="meomum_push_subscriptions";
const morning=["오늘도 말씀 앞에 머물러요.","하루의 첫 시간을 말씀과 함께.","잠시 멈추고 말씀을 읽어요."];
const evening=["오늘의 말씀을 삶으로.","말씀으로 살아낸 하루를 돌아봐요.","오늘의 작은 실천을 기억해요."];
function validEndpoint(endpoint:string){
 try{const u=new URL(endpoint);return u.protocol==="https:"&&!u.port&&!u.username&&!u.password&&/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/.test(u.hostname)}catch{return false}
}
function validSettings(s:any){try{return s&&typeof s.morning==="boolean"&&typeof s.evening==="boolean"&&typeof s.skipDone==="boolean"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s.morningTime)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s.eveningTime)&&typeof s.timezone==="string"&&s.timezone.length<80&&!!new Intl.DateTimeFormat("en",{timeZone:s.timezone}).format()}catch{return false}}
function localTime(now:Date,timezone:string){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now);
 const read=(k:string)=>parts.find(p=>p.type===k)?.value||"";
 return {date:read("year")+"-"+read("month")+"-"+read("day"),minute:+read("hour")*60+ +read("minute")};
}
const minutes=(s:string)=>{const [h,m]=s.split(":").map(Number);return h*60+m};
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try {
  const db=createClient(env("SUPABASE_URL"),env("SUPABASE_SERVICE_ROLE_KEY"),{auth:{persistSession:false}});
  const publicKey=env("MEOMUM_VAPID_PUBLIC"),privateKey=env("MEOMUM_VAPID_PRIVATE");
  if(!publicKey||!privateKey||!env("MEOMUM_VAPID_SUBJECT"))return json({error:"Push server needs configuration"},503);
  const body=await req.json();
  if(body.action==="dispatch"){
   if(!env("MEOMUM_CRON_SECRET")||req.headers.get("x-meomum-cron")!==env("MEOMUM_CRON_SECRET"))return json({error:"Unauthorized"},401);
   webpush.setVapidDetails(env("MEOMUM_VAPID_SUBJECT"),publicKey,privateKey);
   const now=new Date();let sent=0,failed=0;
   // Paginate using a stable endpoint key so deleting an expired endpoint does not skip rows.
   let cursor="";
   while(true){
    const {data:rows,error}=await db.from(table).select("*").gt("endpoint",cursor).order("endpoint").limit(200);
    if(error)throw error;if(!rows?.length)break;cursor=rows.at(-1).endpoint;
    for(const row of rows){
     if(!validSettings(row.settings)||!validEndpoint(row.endpoint))continue;
     const local=localTime(now,row.settings.timezone);
     for(const kind of ["morning","evening"] as const){
      const settings=row.settings,col=kind+"_sent",time=minutes(settings[kind+"Time"]);
      // Scheduled every minute. A 15-minute grace period handles short scheduler delays.
      if(!settings[kind]||row[col]===local.date||local.minute<time||local.minute>=time+15)continue;
      if(settings.skipDone){
       const {data:record,error:re}=await db.from("meomum_records").select("payload").eq("user_id",row.user_id).eq("day",local.date).maybeSingle();
       if(re){failed++;continue}
       if(record?.payload?.[kind==="morning"?"done":"practiceDone"]===true)continue;
      }
      // Atomically claim this date before delivery to prevent duplicate pushes.
      const {data:claim,error:ce}=await db.from(table).update({[col]:local.date}).eq("endpoint",row.endpoint).eq("user_id",row.user_id).or(col+".is.null,"+col+".lt."+local.date).select("endpoint");
      if(ce||!claim?.length)continue;
      const variants=kind==="morning"?morning:evening;
      const index=Math.floor(Date.parse(local.date+"T00:00:00Z")/86400000)%variants.length;
      try{await webpush.sendNotification(row.subscription,JSON.stringify({title:variants[index],body:kind==="morning"?"하나님과 함께 하루를 시작해요.":"오늘 묵상한 말씀을 어떻게 실천했나요?",page:kind==="morning"?"study":"practice",date:local.date}),{TTL:900,timeout:8000});sent++}
      catch(e:any){failed++;if(e.statusCode===404||e.statusCode===410)await db.from(table).delete().eq("endpoint",row.endpoint);else await db.from(table).update({[col]:null}).eq("endpoint",row.endpoint).eq(col,local.date)}
     }
    }
   }
   return json({sent,failed});
  }
  const token=req.headers.get("authorization")?.replace(/^Bearer /i,"");
  if(!token)return json({error:"Unauthorized"},401);
  const {data:{user},error}=await db.auth.getUser(token);
  if(error||!user)return json({error:"Unauthorized"},401);
  if(body.action==="config")return json({publicKey});
  if(body.action==="disable"){
   if(!validEndpoint(body.endpoint))return json({error:"Invalid endpoint"},400);
   const {error:e}=await db.from(table).delete().eq("endpoint",body.endpoint).eq("user_id",user.id);if(e)throw e;return json({ok:true});
  }
  if(body.action==="save"){
   const s=body.subscription,settings=body.settings;
   if(!validEndpoint(s?.endpoint)||!validSettings(settings)||!/^[-_A-Za-z0-9]{80,100}$/.test(s?.keys?.p256dh||"")||!/^[-_A-Za-z0-9]{20,30}$/.test(s?.keys?.auth||""))return json({error:"Invalid subscription"},400);
   // Only the device possessing the subscription's encryption keys can receive it.
   const {error:e}=await db.from(table).upsert({endpoint:s.endpoint,user_id:user.id,subscription:{endpoint:s.endpoint,keys:{p256dh:s.keys.p256dh,auth:s.keys.auth}},settings,updated_at:new Date().toISOString()},{onConflict:"endpoint"});
   if(e)throw e;return json({ok:true});
  }
  return json({error:"Unknown action"},400);
 }catch{return json({error:"Push service unavailable"},500)}
});
