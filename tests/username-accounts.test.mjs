import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {usernameAction,parseAction,newRecoveryCode,hashRecovery,newInternalAlias} from '../supabase/functions/username-auth/core.mjs';
import {accountUsername,usernameRequest,validUsernameInput} from '../username-auth-client.mjs';
import {accountConfig} from '../account-config.js';
const password='password123!';
const signup=(username='gaeun')=>({action:'signup',username,password,name:'가은'});
function fixture(){
  const auth=new Map(),rows=new Map(),limits=new Map();let count=0;
  return {auth,rows,db:{
    allow:async(scope,max)=>{const n=(limits.get(scope)||0)+1;limits.set(scope,n);return n<=max},
    find:async username=>rows.get(username)||null,
    createUser:async(email,password,name,username)=>{const id=String(++count);auth.set(id,{email,password,name,username});return id},
    register:async r=>{if(rows.has(r.username))return false;rows.set(r.username,{...r});return true},
    cleanup:async(uid,username)=>{if(rows.get(username)?.user_id!==uid)auth.delete(uid)},
    signIn:async(email,password)=>{const found=[...auth.entries()].find(([,a])=>a.email===email&&a.password===password);return found?{access_token:'access-'+found[0],refresh_token:'refresh-'+found[0]}:null},
    checkPassword:async(email,password)=>[...auth.values()].some(a=>a.email===email&&a.password===password),
    replaceHash:async(username,oldHash,newHash)=>{const a=rows.get(username);if(!a||a.recovery_hash!==oldHash)return false;a.recovery_hash=newHash;return true},
    changePassword:async(uid,password)=>{const a=auth.get(uid);if(!a)return false;a.password=password;return true}
  }};
}
test('normalizes username only, rejects invalid ID/password, and never requires a deliverable email',()=>{
  assert.equal(parseAction(signup('  GAEUN ')).username,'gaeun');
  for(const username of ['a','person@example.com','한글','a/b','x'.repeat(25)])assert.equal(parseAction(signup(username)),null);
  assert.equal(parseAction({...signup(),password:'short'}),null);
  assert.equal(parseAction({...signup(),password:'가'.repeat(25)}),null);
  assert.equal(parseAction({...signup(),name:' '}),null);
  assert.equal(validUsernameInput('gaeun'),true);
  assert.match(newInternalAlias(),/^u-[a-f0-9-]+@accounts\.meomum\.invalid$/);
  assert.notEqual(newInternalAlias(),newInternalAlias());
});
test('signup issues a random one-time recovery code, distinct IDs and preserves legacy users',async()=>{
  const {db,auth,rows}=fixture();
  auth.set('legacy',{email:'legacy@example.test',password:'legacy-pass'});
  const a=await usernameAction(signup(),db),b=await usernameAction(signup('ella'),db);
  assert.equal(a.status,200);assert.equal(b.status,200);
  assert.notEqual(a.session.access_token,b.session.access_token);
  assert.notEqual(a.recoveryCode,b.recoveryCode);
  assert.match(a.recoveryCode,/^(?:[A-F0-9]{4}-){7}[A-F0-9]{4}$/);
  assert.equal(rows.get('gaeun').recovery_hash,await hashRecovery(a.recoveryCode));
  assert.notEqual(rows.get('gaeun').recovery_hash,a.recoveryCode);
  assert.equal(auth.get('legacy').email,'legacy@example.test');
  assert.equal((await usernameAction(signup('GAEUN'),db)).status,409);
  assert.equal((await usernameAction({action:'signin',username:'gaeun',password},db)).session.access_token,a.session.access_token);
  assert.equal((await usernameAction({action:'signin',username:'gaeun',password:'wrong-password'},db)).status,401);
});
test('recovery code works only once, changes only the intended password, and rotates on authenticated request',async()=>{
  const {db}=fixture();
  const a=await usernameAction(signup(),db),b=await usernameAction(signup('ella'),db);
  const reset={action:'recover',username:'gaeun',password:'new-password!',code:a.recoveryCode};
  assert.equal((await usernameAction({...reset,code:b.recoveryCode},db)).status,401);
  const result=await usernameAction(reset,db);
  assert.equal(result.status,200);assert.notEqual(result.recoveryCode,a.recoveryCode);
  assert.equal(result.session.access_token,a.session.access_token);
  assert.equal((await usernameAction(reset,db)).status,401);
  assert.equal((await usernameAction({action:'signin',username:'gaeun',password},db)).status,401);
  assert.equal((await usernameAction({action:'signin',username:'ella',password},db)).status,200);
  assert.equal((await usernameAction({action:'rotate',username:'gaeun',password},db)).status,401);
  const rotated=await usernameAction({action:'rotate',username:'gaeun',password:reset.password},db);
  assert.equal(rotated.status,200);
  assert.equal((await usernameAction({...reset,code:result.recoveryCode},db)).status,401);
});
test('concurrent duplicate signup never overwrites an existing account or deletes its auth user',async()=>{
  const {db,rows,auth}=fixture();
  const a=await Promise.all([usernameAction(signup(),db),usernameAction(signup(),db)]);
  assert.deepEqual(a.map(x=>x.status).sort(),[200,409]);
  assert.equal(rows.size,1);assert.equal(auth.size,1);assert.ok(auth.has(rows.get('gaeun').user_id));
});
test('rate limit fails closed before auth operations',async()=>{
  const {db}=fixture();db.allow=async()=>false;db.find=()=>{throw Error('must not perform lookup')};
  assert.equal((await usernameAction(signup(),db)).status,429);
});
test('client feature is staged off; public requests contain no admin secret; signed usernames come from trusted app metadata',async()=>{
  assert.equal(accountConfig.usernameAccountsEnabled,false);
  let calls=0;
  await assert.rejects(usernameRequest(accountConfig,signup(),async()=>{calls++}),/unavailable/);
  assert.equal(calls,0);
  assert.equal(accountUsername({user_metadata:{meomum_username:'spoof'}}),'');
  assert.equal(accountUsername({app_metadata:{meomum_username:'gaeun'}}),'gaeun');
  await usernameRequest({url:'https://example.test',publishableKey:'public',usernameAccountsEnabled:true},signup(),async(url,opts)=>{
    assert.equal(url,'https://example.test/functions/v1/username-auth');
    assert.equal(opts.headers.apikey,'public');assert.equal(opts.cache,'no-store');
    return {ok:true,json:async()=>({session:{access_token:'public-session',refresh_token:'refresh'}})};
  });
});
test('username tables and limiter are restricted to service role; legacy records untouched',()=>{
  const sql=readFileSync(new URL('../supabase/username-accounts.sql',import.meta.url),'utf8');
  assert.match(sql,/meomum_username_accounts enable row level security/);
  assert.match(sql,/meomum_username_limits enable row level security/);
  assert.match(sql,/revoke all on public\.meomum_username_accounts from public, anon, authenticated/);
  assert.match(sql,/revoke all on function public\.meomum_username_attempt/);
  assert.doesNotMatch(sql,/alter table public\.meomum_records|delete from public\.meomum_records/);
});
