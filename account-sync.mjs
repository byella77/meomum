import {accountConfig} from './account-config.js?v=20261221-7';
import {accountUsername,usernameInput,validUsernameInput,validUsernamePassword,usernameError,usernameRequest} from './username-auth-client.mjs';
import {syncable, syncPayload, mergeRecord, mergePreservingBible, equal} from './sync-core.mjs';
import {composeEmail, splitEmail, EMAIL_DOMAINS} from './email-input.mjs';
import {authPending, authSuccess, authFailure} from './auth-feedback.mjs';

const $=id=>document.getElementById(id);
const bridge=window.meomumAccountBridge;
let client=null,user=null,epoch=0,timer=null,running=false,again=false,applying=false,recovery=false;
let base={},conflictBackups={};
const baseKey=uid=>'meomum-sync-base-v1:'+uid;
const conflictKey=uid=>'meomum-sync-conflicts-v1:'+uid;
const getJSON=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback}catch{return fallback}};
function persist(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
function status(message){$('syncStatus').textContent=message}
function authStatus(message,state='notice'){const el=$('authStatus');el.textContent=message;el.dataset.state=state;}
function pendingConflicts(){return Object.entries(conflictBackups).filter(([,c])=>!c.resolved)}
function renderConflicts(){
  const list=$('syncConflicts');list.replaceChildren();
  for(const [day,c] of pendingConflicts()){
    const item=document.createElement('div'), heading=document.createElement('p');
    heading.textContent=day+(c.kind==='import'?' · 기존 기기 기록과 충돌':' · 두 기기에서 동시에 수정됨');item.append(heading);
    for(const [label,choice] of [['이 기기 기록 유지','local'],[c.kind==='import'?'가져온 기록 유지':'서버 기록 유지','remote']]){
      const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent=label;
      button.onclick=()=>resolveConflict(day,choice);item.append(button);
    }
    list.append(item);
  }
  $('conflictBackup').hidden=!Object.keys(conflictBackups).length;
}
function cleanDisplayName(value){
  return typeof value==='string'?Array.from(value.replace(/[\u0000-\u001f\u007f-\u009f]/g,'').trim()).slice(0,24).join(''):'';
}
function displayNameFor(account){
  if(!account)return '';
  const metadata=account.user_metadata||{};
  for(const possible of [metadata.meomum_display_name,metadata.display_name,metadata.full_name,metadata.name]){const value=cleanDisplayName(possible);if(value)return value}
  return cleanDisplayName((account.email||'').split('@')[0])||'묵상자';
}
function honorificName(value){return value.endsWith('님')?value:value+'님'}
let profileFieldAccount=null,profileFieldValue='';
let usernameMode='signin',usernameLegacy=false,usernameBusy=false;
function usernameAvailable(){return accountConfig.usernameAccountsEnabled===true}
function clearUsernameCode(){
  $('usernameCodeValue').textContent='';
  $('usernameCodePanel').hidden=true;
  $('usernameCopyStatus').textContent='';
}
function renderUsernameMode(){
  $('usernameNameRow').hidden=usernameMode!=='signup';
  $('usernameCodeRow').hidden=usernameMode!=='recover';
  $('usernameHelp').hidden=usernameMode!=='signup';
  $('usernamePassword').autocomplete=usernameMode==='signin'?'current-password':'new-password';
  $('usernamePasswordLabel').textContent=usernameMode==='recover'?'새 비밀번호':'비밀번호';
  $('usernameSubmit').textContent={signin:'로그인',signup:'회원가입',recover:'비밀번호 재설정'}[usernameMode];
  $('usernameRecoverTab').hidden=usernameMode==='recover';
  $('usernameSigninTab').setAttribute?.('aria-pressed',String(usernameMode==='signin'));
  $('usernameSignupTab').setAttribute?.('aria-pressed',String(usernameMode==='signup'));
}

function renderHeaderAccount(state,honorific=''){
  const signed=state==='signed',signedBadge=$('headerAccountState'),login=$('headerGuestLogin');
  signedBadge.hidden=!signed;
  signedBadge.textContent=signed?honorific+' · 로그인됨':'';
  login.hidden=signed;login.dataset.state=state;
  const unavailable=state==='error'||state==='unconfigured';
  login.textContent=unavailable?'계정 연결 확인':'로그인 / 회원가입';
  login.setAttribute?.('aria-label',unavailable?'계정 연결 확인':'로그인 또는 회원가입');
}

function renderAccount(){
  const signed=!!user;
  const indicator=$('accountLoginState');indicator.textContent=signed?'로그인됨':client?'로그인하지 않음':'계정 연결 전';indicator.dataset.state=signed?'signed':'guest';
  const name=displayNameFor(user),honorific=signed?honorificName(name):'';
  renderHeaderAccount(signed?'signed':client?'guest':'unconfigured',honorific);
  $('personalGreeting').hidden=!signed;$('guestGreeting').hidden=signed;$('greetingName').textContent=honorific;
  const field=$('accountDisplayName');
  if(profileFieldAccount!==user?.id){
    profileFieldAccount=user?.id;field.value=signed?name:'';$('profileStatus').textContent='';
  }else if(field.value===profileFieldValue){field.value=signed?name:''}
  profileFieldValue=signed?name:'';
  const enabled=usernameAvailable(),id=accountUsername(user);
  $('usernameLoginPanel').hidden=!enabled||signed||!client||usernameLegacy;
  $('usernameLegacySwitch').hidden=!enabled||signed||!client;
  $('usernameLegacySwitch').textContent=usernameLegacy?'아이디 계정으로 돌아가기':'기존 이메일 계정으로 로그인';
  $('accountForm').hidden=signed||!client||(enabled&&!usernameLegacy);
  $('accountSignup').hidden=enabled;
  $('usernameRotatePanel').hidden=!enabled||!signed||!id;
  $('accountSession').hidden=!signed;
  $('accountEmail').textContent=id?'아이디: '+id:user?.email||'';
  $('importGuest').hidden=!signed||!Object.values(syncable(bridge.guest())).some(r=>Object.keys(r).some(k=>!['passage','topic'].includes(k)));
  $('accountRecovery').hidden=!recovery;
  if(signed)renderConflicts();
}
function keepConflict(day,baseValue,local,remote,revision,kind="sync"){
  const merged=mergeRecord(baseValue,local,remote);
  if(!merged.conflicts.length)return true;
  const existing=conflictBackups[day];
  const snapshot={base:baseValue,local,remote,revision,kind,conflicts:merged.conflicts,at:new Date().toISOString(),resolved:false};
  if(existing && !existing.resolved && existing.kind===kind && equal(existing.local,local)&&equal(existing.remote,remote))return true;
  const next={...conflictBackups,[day]:snapshot};
  if(existing)next[day+':'+existing.at]={...existing,resolved:true};
  if(!persist(conflictKey(user.id),next))return false;
  conflictBackups=next;renderConflicts();return true;
}
function updateBase(day,value){const next={...base,[day]:value};if(!persist(baseKey(user.id),next))return false;base=next;return true}
function schedule(ms=700){
  if(!client||!user||applying)return;
  clearTimeout(timer);timer=setTimeout(()=>syncNow(),ms);
}
window.meomumSyncChanged=()=>schedule();
function applyDay(day,cloud){
  applying=true;
  try{bridge.setRecord(day,mergePreservingBible(bridge.current()[day],cloud))}
  finally{applying=false}
}
function sameSession(id,run){return user?.id===id&&epoch===run}
async function getRows(uid){
  const all=[];for(let offset=0;;offset+=100){
    const {data,error}=await client.from('meomum_records').select('day,payload,revision').eq('user_id',uid).order('day').range(offset,offset+99);
    if(error)throw error;all.push(...data);if(data.length<100)return all;
  }
}
async function syncNow(){
  if(!client||!user)return;
  if(running){again=true;return}
  if(!navigator.onLine){status('오프라인 · 이 기기에 저장됨');return}
  running=true;again=false;const id=user.id,run=epoch;status('동기화 중…');
  try{
    const rows=await getRows(id);if(!sameSession(id,run))return;
    const remoteByDay=Object.fromEntries(rows.map(r=>[r.day,r]));
    const days=new Set([...Object.keys(syncable(bridge.current())),...Object.keys(remoteByDay)]);
    let changed=false;
    for(const day of [...days].sort()){
      if(!sameSession(id,run))return;
      if(conflictBackups[day]?.kind==='import'&&!conflictBackups[day].resolved)continue;
      const remote=remoteByDay[day],current=bridge.current()[day],local=current?syncPayload(current):undefined;
      const server=remote?.payload||{},prior=base[day]||{};
      // A missing local record is restored, never interpreted as a deletion.
      if(!local){if(remote){if(!updateBase(day,server))throw Error('local storage unavailable');applyDay(day,server);changed=true}continue}
      if(!remote&&!Object.keys(local).length)continue;
      const merge=remote?mergeRecord(prior,local,server):{record:local,conflicts:[]};
      if(merge.conflicts.length){
        if(!keepConflict(day,prior,local,server,remote?.revision))throw Error('conflict backup storage unavailable');
        continue;
      }
      let saved=server;
      if(!remote||!equal(merge.record,server)){
        let result;
        if(remote){
          result=await client.from('meomum_records').update({payload:merge.record}).eq('user_id',id).eq('day',day).eq('revision',remote.revision).select('payload,revision');
          if(!sameSession(id,run))return;
          if(result.error)throw result.error;
          if(result.data.length!==1){again=true;continue}
        }else{
          result=await client.from('meomum_records').insert({user_id:id,day,payload:merge.record}).select('payload,revision');
          if(!sameSession(id,run))return;
          if(result.error?.code==='23505'){again=true;continue}
          if(result.error)throw result.error;
          if(result.data.length!==1)throw Error('insert was not acknowledged');
        }
        saved=result.data[0].payload;
      }
      // Preserve edits made while the network request was in flight.
      const latest=syncPayload(bridge.current()[day]||{});
      const after=mergeRecord(local,latest,saved);
      if(!updateBase(day,saved))throw Error('local storage unavailable');
      if(after.conflicts.length){
        if(!keepConflict(day,local,latest,saved,remote?.revision))throw Error('conflict backup storage unavailable');
        continue;
      }
      if(!equal(latest,after.record)){applyDay(day,after.record);changed=true}
      if(!equal(after.record,saved))again=true;
    }
    if(!sameSession(id,run))return;
    if(changed){bridge.refresh();} 
    if(pendingConflicts().length)status('기록 충돌 '+pendingConflicts().length+'건 · 두 버전 보존됨');
    else status('동기화 완료 · '+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'}));
    renderConflicts();
  }catch(e){if(sameSession(id,run))status('동기화 실패 · 이 기기에 저장됨. 다시 시도해 주세요.')}
  finally{running=false;if(again&&user)schedule(1200)}
}
async function resolveConflict(day,choice){
  if(!user)return;
  const conflict=conflictBackups[day];if(!conflict||conflict.resolved)return;
  if(!confirm(day+' 기록의 '+(choice==='local'?'이 기기':conflict.kind==='import'?'가져온':'서버')+' 버전을 우선 사용합니다. 다른 버전은 충돌 백업에 보존됩니다. 계속할까요?'))return;
  const current=syncPayload(bridge.current()[day]||{});
  const result=choice==='local'?mergeRecord(conflict.base,current,conflict.remote):mergeRecord(conflict.base,conflict.remote,current);
  const next={...conflictBackups,[day]:{...conflict,resolved:true,resolution:choice}};
  if(!persist(conflictKey(user.id),next)||(conflict.kind!=='import'&&!updateBase(day,conflict.remote))){status('충돌 백업 저장에 실패했습니다. 기존 기록을 유지합니다.');return}
  conflictBackups=next;applyDay(day,result.record);bridge.refresh();renderConflicts();schedule(0);
}
function importGuest(){
  if(!user||!confirm('이 기기에 기존 저장된 묵상 기록을 현재 계정에 가져올까요? 원래 기기 기록은 그대로 남습니다.'))return;
  applying=true;
  try{
    for(const [day,r] of Object.entries(syncable(bridge.guest()))){
      const current=syncPayload(bridge.current()[day]||{});
      const merged=mergeRecord({},current,r);
      if(merged.conflicts.length){
        if(!keepConflict(day,{},current,r,null,'import')){status('가져오기 백업 저장 실패 · 기존 데이터 유지');return}
        continue;
      }
      bridge.setRecord(day,mergePreservingBible(bridge.current()[day],merged.record));
    }
    bridge.refresh();
  }finally{applying=false}
  renderConflicts();schedule(0);
}
function downloadConflicts(){
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(conflictBackups,null,2)],{type:'application/json'}));
  a.href=url;a.download='meomum-conflict-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function sessionChanged(session,event){
  const next=session?.user||null;
  if(event==='PASSWORD_RECOVERY')recovery=true;
  if(next?.id===user?.id){user=next;if(!next)status('기기 저장 모드 · 로그인하면 계정에 동기화됩니다.');renderAccount();return}
  if(user?.id&&user.id!==next?.id)clearUsernameCode();
  epoch++;clearTimeout(timer);user=next;base={};conflictBackups={};
  if(user){
    base=getJSON(baseKey(user.id),{});conflictBackups=getJSON(conflictKey(user.id),{});
    bridge.activate(user.id);status('계정 연결 · 기록 불러오는 중…');
    authStatus('로그인되었습니다. 기존 기기 기록은 가져오기를 이용할 수 있습니다.','success');
    schedule(0);
  }else{
    bridge.activate(null);recovery=false;status('기기 저장 모드 · 로그인하면 계정에 동기화됩니다.');authStatus('로그아웃되었습니다. 기기 기록은 보존됩니다.');
  }
  renderAccount();
}
let authBusy=false;
async function authAction(kind){
  if(authBusy||usernameBusy||kind==='signup'&&usernameAvailable())return;
  if(!client){authStatus('계정 서버에 연결하지 못했습니다. 잠시 후 새로고침해 주세요.','error');return}
  const email=composeEmail($('accountId').value,$('accountDomain').value,$('accountCustomDomain').value),password=$('accountPassword').value;
  if(!email){authStatus('올바른 이메일 아이디와 주소를 입력해 주세요.','error');return}
  if((kind==='signup'||kind==='signin')&&password.length<8){authStatus('비밀번호는 8자 이상으로 입력해 주세요.','error');return}
  authBusy=true;
  const buttons=[...$('accountForm').querySelectorAll('button')];
  buttons.forEach(button=>button.disabled=true);
  $('accountForm').setAttribute('aria-busy','true');
  authStatus(authPending(kind),'pending');
  try{
    const redirectTo=location.origin+location.pathname;
    let res;
    if(kind==='reset')res=await client.auth.resetPasswordForEmail(email,{redirectTo});
    else if(kind==='resend')res=await client.auth.resend({type:'signup',email,options:{emailRedirectTo:redirectTo}});
    else if(kind==='signup')res=await client.auth.signUp({email,password,options:{emailRedirectTo:redirectTo}});
    else res=await client.auth.signInWithPassword({email,password});
    if(res.error)throw res.error;
    if(kind==='signup'||kind==='signin')$('accountPassword').value='';
    const feedback=authSuccess(kind,res.data,email);
    authStatus(feedback.text,feedback.state);
  }catch(err){authStatus(authFailure(err,kind),'error')}
  finally{
    authBusy=false;buttons.forEach(button=>button.disabled=false);
    $('accountForm').removeAttribute('aria-busy');
  }
}
$('accountForm').addEventListener('submit',e=>{e.preventDefault();authAction('signin')});
$('accountSignup').onclick=()=>authAction('signup');
$('accountResend').onclick=()=>authAction('resend');
$('accountReset').onclick=()=>authAction('reset');
function switchUsernameMode(mode){
  if(usernameBusy)return;
  usernameMode=mode;$('usernamePassword').value='';$('usernameRecoveryCode').value='';
  authStatus('');renderUsernameMode();
}
$('usernameSigninTab').onclick=()=>switchUsernameMode('signin');
$('usernameSignupTab').onclick=()=>switchUsernameMode('signup');
$('usernameRecoverTab').onclick=()=>switchUsernameMode('recover');
$('usernameLegacySwitch').onclick=()=>{
  if(usernameBusy||authBusy)return;
  usernameLegacy=!usernameLegacy;$('accountPassword').value='';$('usernamePassword').value='';$('usernameRecoveryCode').value='';
  authStatus('');renderAccount();
};
function showUsernameCode(code){
  if(typeof code!=='string'||!/^(?:[A-F0-9]{4}-){7}[A-F0-9]{4}$/.test(code))return;
  $('usernameCodeValue').textContent=code;$('usernameCodePanel').hidden=false;$('usernameCopyStatus').textContent='';
}
$('usernameHideCode').onclick=()=>clearUsernameCode();
$('usernameCopyCode').onclick=async()=>{
  try{await navigator.clipboard.writeText($('usernameCodeValue').textContent);$('usernameCopyStatus').textContent='복구 코드를 복사했어요.'}
  catch{$('usernameCopyStatus').textContent='코드를 길게 눌러 직접 복사해 주세요.'}
};
async function submitUsername(action){
  if(!usernameAvailable()||!client||usernameBusy||authBusy)return;
  const rotate=action==='rotate';
  if(rotate&&!accountUsername(user)||!rotate&&user)return;
  const uid=user?.id,username=rotate?accountUsername(user):usernameInput($('usernameId').value);
  const password=$(rotate?'usernameRotatePassword':'usernamePassword').value;
  const name=$('usernameName').value.trim(),code=$('usernameRecoveryCode').value;
  if(!validUsernameInput(username)||!validUsernamePassword(password)||action==='signup'&&!name||action==='recover'&&!code.trim()){
    authStatus('아이디는 영문·숫자·밑줄 3~24자, 비밀번호는 8자 이상으로 입력해 주세요. 필요한 입력을 모두 확인해 주세요.','error');return;
  }
  usernameBusy=true;
  const button=rotate?$('usernameRotateForm').querySelector('button[type=submit]'):$('usernameSubmit');
  button.disabled=true;authStatus('계정 요청 처리 중…','pending');
  try{
    const result=await usernameRequest(accountConfig,{action,username,password,name:action==='signup'?name:undefined,code:action==='recover'?code:undefined});
    if(rotate&&user?.id!==uid||!rotate&&user)return;
    $(rotate?'usernameRotatePassword':'usernamePassword').value='';$('usernameRecoveryCode').value='';
    if(result.recoveryCode)showUsernameCode(result.recoveryCode);
    if(result.session){
      const {data,error}=await client.auth.setSession(result.session);
      if(error||!data.session)throw new Error('unavailable');
      sessionChanged(data.session,'SIGNED_IN');
      authStatus('로그인되었습니다. 기록을 동기화합니다.','success');
    }else if(result.registered){
      usernameMode='signin';renderUsernameMode();
      authStatus('계정 처리가 완료되었어요. 아이디와 비밀번호로 로그인해 주세요. 복구 코드도 안전하게 저장해 주세요.','notice');
    }else if(rotate){$('usernameRotateForm').hidden=true;authStatus('새 복구 코드를 발급했어요.','success')}
    else throw new Error('unavailable');
  }catch(error){authStatus(usernameError(error?.message),'error')}
  finally{usernameBusy=false;button.disabled=false}
}
$('usernameForm').addEventListener('submit',e=>{e.preventDefault();submitUsername(usernameMode)});
$('usernameRotateOpen').onclick=()=>{$('usernameRotateForm').hidden=!$('usernameRotateForm').hidden;$('usernameRotatePassword').value=''};
$('usernameRotateForm').addEventListener('submit',e=>{e.preventDefault();submitUsername('rotate')});
renderUsernameMode();
function toggleCustomDomain(){
  const custom=$('accountDomain').value==='custom';
  $('accountCustomDomain').hidden=!custom;
  $('accountCustomDomain').disabled=!custom;
  $('accountCustomDomain').required=custom;
}
$('accountDomain').onchange=toggleCustomDomain;
$('accountId').addEventListener('input',()=>{
  const parsed=splitEmail($('accountId').value);
  if(!parsed)return;
  $('accountId').value=parsed.local;
  const known=EMAIL_DOMAINS.includes(parsed.domain);
  $('accountDomain').value=known?parsed.domain:'custom';
  if(!known)$('accountCustomDomain').value=parsed.domain;
  toggleCustomDomain();
});
toggleCustomDomain();
$('saveDisplayName').onclick=async()=>{
  if(!client||!user)return;
  const field=$('accountDisplayName'),button=$('saveDisplayName'),message=$('profileStatus'),name=cleanDisplayName(field.value);
  if(!name){message.textContent='표시할 이름을 입력해 주세요.';return}
  const uid=user.id,version=epoch;
  button.disabled=true;message.textContent='이름 저장 중…';
  try{
    const {data,error}=await client.auth.updateUser({data:{meomum_display_name:name}});
    if(error)throw error;if(uid!==user?.id||version!==epoch)return;
    if(data?.user?.id===uid)user=data.user;
    field.value=name;renderAccount();message.textContent='이름이 저장되었습니다.';
  }catch{if(uid===user?.id&&version===epoch)message.textContent='이름을 저장하지 못했습니다. 다시 시도해 주세요.'}
  finally{button.disabled=false}
};
$('syncNow').onclick=()=>schedule(0);
$('importGuest').onclick=importGuest;
$('conflictBackup').onclick=downloadConflicts;
$('accountLogout').onclick=async()=>{
  if(!confirm('로그아웃할까요? 이 계정의 기기 저장 기록은 별도 보존되며, 로그아웃하면 기본 기기 기록으로 돌아갑니다.'))return;
  const {error}=await client.auth.signOut({scope:'local'});
  if(error)authStatus('로그아웃에 실패했습니다. 다시 시도해 주세요.');
  else sessionChanged(null,'SIGNED_OUT');
};
$('accountRecovery').addEventListener('submit',async e=>{
  e.preventDefault();const pw=$('accountNewPassword').value;$('accountNewPassword').value='';
  if(pw.length<8){authStatus('비밀번호는 8자 이상으로 입력해 주세요.');return}
  const {error}=await client.auth.updateUser({password:pw});if(error)authStatus('비밀번호 변경 실패. 다시 시도해 주세요.');
  else{recovery=false;renderAccount();authStatus('비밀번호를 변경했습니다.')}
});
window.addEventListener('online',()=>schedule(0));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(0)});
setInterval(()=>schedule(0),45000);
if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(accountConfig.url)||!accountConfig.publishableKey){
  $('accountSetup').hidden=false;status('동기화 미연결 · 현재 기록은 이 기기에 저장됩니다.');renderAccount();
}else{
  try{
    const {createClient}=await import('./vendor/supabase.js');
    client=createClient(accountConfig.url,accountConfig.publishableKey,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    $('accountSetup').hidden=true;
    client.auth.onAuthStateChange((event,session)=>setTimeout(()=>sessionChanged(session,event),0));
    const {data,error}=await client.auth.getSession();if(error)throw error;
    sessionChanged(data.session,'INITIAL_SESSION');
    renderAccount();
  }catch{const indicator=$('accountLoginState');indicator.textContent='로그인 상태 확인 실패';indicator.dataset.state='error';renderHeaderAccount('error');$('personalGreeting').hidden=true;$('guestGreeting').hidden=false;$('greetingName').textContent='';status('계정 연결 오류 · 기기 기록은 그대로 보존됩니다.');authStatus('계정 서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.','error');}
}
