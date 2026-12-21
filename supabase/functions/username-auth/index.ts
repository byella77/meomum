import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { usernameAction } from './core.mjs';

const allowedOrigin = 'https://byella77.github.io';
const headers = {
  'Access-Control-Allow-Origin': allowedOrigin,
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
  'Vary': 'Origin'
};
const response = (body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
const url=Deno.env.get('SUPABASE_URL');
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const anon=Deno.env.get('SUPABASE_ANON_KEY');
const options={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};

Deno.serve(async(req)=>{
  const origin=req.headers.get('origin');
  if(origin&&origin!==allowedOrigin)return response({error:'forbidden'},403);
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return response({error:'method_not_allowed'},405);
  if(!url||!service||!anon)return response({error:'unavailable'},503);
  try{
    // Bound body size. Never log credentials, recovery code, session, or raw requests.
    const reader=req.body?.getReader();if(!reader)return response({error:'invalid_input'},400);
    const pieces:Uint8Array[]=[];let length=0;
    while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>8192){await reader.cancel();return response({error:'too_large'},413)}pieces.push(value)}
    const bytes=new Uint8Array(length);let offset=0;for(const piece of pieces){bytes.set(piece,offset);offset+=piece.length}
    let body;try{body=JSON.parse(new TextDecoder().decode(bytes))}catch{return response({error:'invalid_input'},400)}
    const admin=createClient(url,service,options);
    if(body?.action==='status'){
      const {error}=await admin.from('meomum_username_accounts').select('username',{head:true}).limit(1);
      if(error)return response({error:'unavailable'},503);
      return response({ready:true,version:1});
    }
    const table=()=>admin.from('meomum_username_accounts');
    const newAuth=()=>createClient(url,anon,options);
    const db={
      async allow(scope:string,limit:number){
        const {data,error}=await admin.rpc('meomum_username_attempt',{p_scope:scope,p_limit:limit});
        if(error)throw new Error('throttle_unavailable');return data===true;
      },
      async find(username:string){
        const {data,error}=await table().select('user_id,internal_email,recovery_hash').eq('username',username).maybeSingle();
        if(error)throw new Error('lookup_unavailable');return data;
      },
      async createUser(email:string,password:string,name:string,username:string){
        const {data,error}=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{meomum_username:username},user_metadata:{meomum_display_name:name}});
        return error?null:data.user?.id;
      },
      async register(row:Record<string,string>){
        const {error}=await table().insert(row);
        if(!error)return true;
        // Re-check ambiguous network results. Do not remove an account whose mapping committed.
        const check=await table().select('user_id').eq('username',row.username).maybeSingle();
        if(check.error)throw new Error('registration_unknown');
        return check.data?.user_id===row.user_id;
      },
      async cleanup(uid:string,username:string){
        const {data,error}=await table().select('user_id').eq('username',username).maybeSingle();
        if(!error&&data?.user_id!==uid)await admin.auth.admin.deleteUser(uid);
      },
      async signIn(email:string,password:string){
        const {data,error}=await newAuth().auth.signInWithPassword({email,password});
        return error||!data.session?null:{access_token:data.session.access_token,refresh_token:data.session.refresh_token};
      },
      async checkPassword(email:string,password:string){
        const auth=newAuth().auth;const {data,error}=await auth.signInWithPassword({email,password});
        if(error||!data.session)return false;
        await auth.signOut({scope:'local'});return true;
      },
      async replaceHash(username:string,oldHash:string,nextHash:string){
        const {data,error}=await table().update({recovery_hash:nextHash}).eq('username',username).eq('recovery_hash',oldHash).select('username').maybeSingle();
        if(error)throw new Error('recovery_unavailable');return !!data;
      },
      async changePassword(uid:string,password:string){
        const {error}=await admin.auth.admin.updateUserById(uid,{password});return !error;
      }
    };
    const result=await usernameAction(body,db);
    const {status,...payload}=result;
    return response(payload,status);
  }catch{return response({error:'unavailable'},503)}
});
