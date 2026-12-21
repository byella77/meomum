// Public client helpers; authentication and recovery validation remain server-side.
export function accountUsername(user){
  const value=user?.app_metadata?.meomum_username;
  return typeof value==='string'&&/^[a-z0-9_]{3,24}$/.test(value)?value:'';
}
export function usernameInput(value){return String(value||'').trim().toLowerCase()}
export function validUsernameInput(value){return /^[a-z0-9_]{3,24}$/.test(value)}
export function validUsernamePassword(value){return typeof value==='string'&&value.length>=8&&new TextEncoder().encode(value).length<=72}
export function usernameError(code){
  return {
    invalid_input:'아이디, 이름, 비밀번호 또는 복구 코드를 확인해 주세요.',
    username_unavailable:'사용할 수 없는 아이디입니다. 다른 아이디를 선택해 주세요.',
    invalid_credentials:'아이디, 비밀번호 또는 복구 코드가 올바르지 않습니다.',
    rate_limited:'요청이 너무 많아요. 잠시 후 다시 시도해 주세요.',
    signup_failed:'회원가입을 완료하지 못했어요. 잠시 후 다시 시도해 주세요.',
    try_again:'요청이 완료되지 않았어요. 다시 시도해 주세요.'
  }[code]||'계정 서버에 연결하지 못했어요. 기존 기록은 이 기기에 그대로 저장됩니다.';
}
export async function usernameRequest(config,body,fetcher=fetch){
  if(config.usernameAccountsEnabled!==true)throw new Error('unavailable');
  const res=await fetcher(config.url+'/functions/v1/username-auth',{
    method:'POST',headers:{'Content-Type':'application/json','apikey':config.publishableKey},
    body:JSON.stringify(body),cache:'no-store',credentials:'omit'
  });
  const result=await res.json().catch(()=>null);
  if(!res.ok||!result||result.error)throw new Error(result?.error||'unavailable');
  return result;
}
