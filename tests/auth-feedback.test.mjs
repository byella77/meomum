import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {authPending,authSuccess,authFailure} from '../auth-feedback.mjs';
import {composeEmail} from '../email-input.mjs';

test('signup without session reports request accepted, not verified delivery or login',()=>{
  const r=authSuccess('signup',{user:{id:'test'},session:null},'user@naver.com');
  assert.equal(r.state,'notice');
  assert.match(r.text,/접수/);assert.match(r.text,/user@naver.com/);
  assert.match(r.text,/스팸함/);assert.match(r.text,/메일 도착 여부는 확인할 수 없습니다/);
  assert.match(r.text,/링크를 누른 뒤 로그인/);
});
test('only actual session reports signed in; reset and resend do not',()=>{
  assert.equal(authSuccess('signup',{session:{access_token:'test'}},'test@naver.com').state,'success');
  assert.equal(authSuccess('signin',{session:null},'test@naver.com').state,'error');
  assert.equal(authSuccess('resend',{},'test@naver.com').state,'notice');
  assert.equal(authSuccess('reset',{},'test@naver.com').state,'notice');
});
test('server errors show meaningful guidance without raw sensitive error detail',()=>{
  const cases=[
    ['email_address_not_authorized',/발송할 수 없습니다/],
    ['over_email_send_rate_limit',/횟수 제한/],
    ['email_not_confirmed',/인증이 완료되지 않았습니다/],
    ['invalid_credentials',/올바르지 않습니다/],
    ['weak_password',/비밀번호가 안전하지 않습니다/],
    ['signup_disabled',/비활성화/],
  ];
  for(const [code,pattern] of cases)assert.match(authFailure({code},'signup'),pattern);
  assert.match(authFailure({message:'Error sending confirmation email'},'signup'),/발송에 실패/);
  assert.match(authFailure({name:'AuthRetryableFetchError'},'signin'),/서버에 연결하지 못했습니다/);
});
const source=readFileSync(new URL('../account-sync.mjs',import.meta.url),'utf8');
const action=source.slice(source.indexOf('let authBusy=false;'),source.indexOf("$('accountForm').addEventListener('submit'"));
function harness(auth){
  const buttons=[{disabled:false},{disabled:false},{disabled:false},{disabled:false}];
  const attrs={};const statuses=[];
  const elements={accountId:{value:'user'},accountDomain:{value:'naver.com'},accountCustomDomain:{value:''},accountPassword:{value:'password123'},accountForm:{querySelectorAll:()=>buttons,setAttribute:(k,v)=>attrs[k]=v,removeAttribute:k=>delete attrs[k]}};
  const context=vm.createContext({$:id=>elements[id],client:{auth},usernameBusy:false,usernameAvailable:()=>false,composeEmail,authPending,authSuccess,authFailure,authStatus:(text,state)=>statuses.push({text,state}),location:{origin:'https://byella77.github.io',pathname:'/meomum/'}});
  vm.runInContext(action+';globalThis.run=authAction;',context);
  return {run:context.run,elements,statuses,buttons,attrs};
}
test('signup immediately displays progress, blocks repeated requests, then reports acceptance', async()=>{
  let resolve;let calls=0;
  const h=harness({signUp:(args)=>{calls++;assert.equal(args.email,'user@naver.com');assert.equal(args.options.emailRedirectTo,'https://byella77.github.io/meomum/');return new Promise(r=>resolve=r)}});
  const pending=h.run('signup');
  assert.equal(h.statuses.at(-1).state,'pending');assert.ok(h.buttons.every(b=>b.disabled));
  await h.run('signup');assert.equal(calls,1);
  resolve({data:{session:null},error:null});await pending;
  assert.equal(h.statuses.at(-1).state,'notice');assert.ok(h.buttons.every(b=>!b.disabled));assert.equal(h.elements.accountPassword.value,'');
});
test('failed signup keeps entered password and shows the actual error category',async()=>{
  const h=harness({signUp:async()=>({error:{code:'email_address_not_authorized'}})});
  await h.run('signup');assert.equal(h.statuses.at(-1).state,'error');assert.match(h.statuses.at(-1).text,/발송할 수 없습니다/);assert.equal(h.elements.accountPassword.value,'password123');
});
test('resend works without password and validation prevents empty signup calls',async()=>{
  let calls=0;
  const h=harness({resend:async args=>{calls++;assert.equal(args.type,'signup');assert.equal(args.email,'user@naver.com');return {data:{},error:null}}});
  h.elements.accountPassword.value='';await h.run('resend');assert.equal(calls,1);assert.match(h.statuses.at(-1).text,/재발송 요청이 접수/);
  h.elements.accountId.value='';await h.run('signup');assert.equal(h.statuses.at(-1).state,'error');
});
