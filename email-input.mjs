export const EMAIL_DOMAINS = Object.freeze(['naver.com','gmail.com','daum.net','hanmail.net','kakao.com','icloud.com','outlook.com']);
const validEmail = s => typeof s==='string' && s.length<=254 && /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(s);
export function splitEmail(value){
  const text=String(value||'').trim();
  if(!validEmail(text))return null;
  const i=text.lastIndexOf('@');
  return {local:text.slice(0,i),domain:text.slice(i+1).toLowerCase()};
}
export function composeEmail(local,selection='naver.com',custom=''){
  const value=String(local||'').trim();
  // Handle full-address paste and password-manager autofill as well.
  if(value.includes('@')){
    const parsed=splitEmail(value);return parsed?parsed.local+'@'+parsed.domain:null;
  }
  const domain=String(selection==='custom'?custom:selection).trim().replace(/^@/,'').toLowerCase();
  const address=value+'@'+domain;
  return validEmail(address)?address:null;
}
