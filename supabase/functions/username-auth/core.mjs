export const normalizeUsername = input => typeof input==='string'?input.trim().toLowerCase():'';
export const validUsername = input => /^[a-z0-9_]{3,24}$/.test(input);
export const validPassword = input => typeof input==='string'&&input.length>=8&&new TextEncoder().encode(input).length<=72;
export const normalizeName = input => typeof input==='string'?Array.from(input.trim().replace(/[\u0000-\u001f\u007f-\u009f]/g,'')).slice(0,24).join(''):'';
export const normalizeRecovery = input => typeof input==='string'?input.replace(/[\s-]/g,'').toLowerCase():'';
export const validRecovery = input => /^[0-9a-f]{32}$/.test(input);
const hex = bytes => Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export function newRecoveryCode(){
  const raw=hex(crypto.getRandomValues(new Uint8Array(16)));
  return raw.match(/.{4}/g).join('-').toUpperCase();
}
export const hashRecovery = async code=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(normalizeRecovery(code)))));
export const newInternalAlias = ()=>'u-'+crypto.randomUUID()+'@accounts.meomum.invalid';
export function parseAction(body){
  if(!body||typeof body!=='object'||Array.isArray(body))return null;
  const {action,password}=body,username=normalizeUsername(body.username);
  if(!['signup','signin','recover','rotate'].includes(action)||!validUsername(username)||!validPassword(password))return null;
  const name=normalizeName(body.name),code=normalizeRecovery(body.code);
  if(action==='signup'&&!name)return null;
  if(action==='recover'&&!validRecovery(code))return null;
  return {action,username,password,name,code};
}
// The handler accepts a narrowly scoped adapter; no privilege lives in the browser.
// Recover claims the old code atomically, rotates it, then performs password reset.
export async function usernameAction(input, db){
  const p=parseAction(input);if(!p)return {status:400,error:'invalid_input'};
  const {action,username,password,name,code}=p;
  if(!await db.allow('global:'+action,action==='signup'?25:120))return {status:429,error:'rate_limited'};
  if(!await db.allow(action+':'+username,action==='signup'?3:10))return {status:429,error:'rate_limited'};
  const account=await db.find(username);
  if(action==='signup'){
    if(account)return {status:409,error:'username_unavailable'};
    const recoveryCode=newRecoveryCode(),internalEmail=newInternalAlias(),recoveryHash=await hashRecovery(recoveryCode);
    const created=await db.createUser(internalEmail,password,name,username);
    if(!created)return {status:503,error:'signup_failed'};
    const registered=await db.register({username,user_id:created,internal_email:internalEmail,recovery_hash:recoveryHash});
    if(!registered){
      // Only clean up the newly created auth user, never an existing user's account.
      await db.cleanup(created,username);
      return {status:409,error:'username_unavailable'};
    }
    const session=await db.signIn(internalEmail,password);
    if(!session)return {status:200,registered:true,recoveryCode}; // Account exists, retry sign-in.
    return {status:200,session,recoveryCode};
  }
  if(!account)return {status:401,error:'invalid_credentials'};
  if(action==='signin'){
    const session=await db.signIn(account.internal_email,password);
    return session?{status:200,session}:{status:401,error:'invalid_credentials'};
  }
  if(action==='rotate'){
    if(!await db.checkPassword(account.internal_email,password))return {status:401,error:'invalid_credentials'};
    const recoveryCode=newRecoveryCode(),nextHash=await hashRecovery(recoveryCode);
    if(!await db.replaceHash(username,account.recovery_hash,nextHash))return {status:409,error:'try_again'};
    return {status:200,recoveryCode};
  }
  const currentHash=await hashRecovery(code),recoveryCode=newRecoveryCode(),nextHash=await hashRecovery(recoveryCode);
  if(!await db.replaceHash(username,currentHash,nextHash))return {status:401,error:'invalid_credentials'};
  if(!await db.changePassword(account.user_id,password)){
    // Restore only if another request has not replaced the code meanwhile.
    await db.replaceHash(username,nextHash,currentHash);
    return {status:503,error:'try_again'};
  }
  const session=await db.signIn(account.internal_email,password);
  return session?{status:200,session,recoveryCode}:{status:200,registered:true,recoveryCode};
}
