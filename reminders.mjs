const $=id=>document.getElementById(id);
const defaults={morning:false,morningTime:'07:00',evening:false,eveningTime:'21:00',skipDone:true};
const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
const status=message=>{$('reminderStatus').textContent=message};
const settingsKey=uid=>'meomum-reminders-v1:'+uid;
let currentUid=null,registration=null,busy=false;
function localSettings(uid){try{return {...defaults,...JSON.parse(localStorage.getItem(settingsKey(uid))||'{}')}}catch{return {...defaults}}}
function readForm(){return {morning:$('reminderMorning').checked,morningTime:$('reminderMorningTime').value,evening:$('reminderEvening').checked,eveningTime:$('reminderEveningTime').value,skipDone:$('reminderSkip').checked,timezone:zone()}}
function fillForm(settings){$('reminderMorning').checked=settings.morning;$('reminderMorningTime').value=settings.morningTime;$('reminderEvening').checked=settings.evening;$('reminderEveningTime').value=settings.eveningTime;$('reminderSkip').checked=settings.skipDone;$('reminderTimezone').textContent='시간대: '+zone()}
const api=()=>window.meomumReminderAccount;
function decodeVapid(s){const b=atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'='));return Uint8Array.from(b,c=>c.charCodeAt(0))}
function support(){return !!(window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window)}
async function worker(){if(!support())throw Error('이 기기는 웹 푸시를 지원하지 않아요. 아이폰은 Safari에서 홈 화면에 추가한 머묾을 열어 주세요.');return registration??=await navigator.serviceWorker.register('./sw.js',{scope:'./'})}
async function call(body){if(!api()?.uid)throw Error('먼저 로그인해 주세요.');try{return await api().call(body)}catch{throw Error('알림 서버에 연결하지 못했어요. 서버 배포와 인터넷 연결을 확인해 주세요. 실제 알림은 아직 활성화되지 않았습니다.')}}
async function disable({silent=false}={}){
 if(!support())return;
 const reg=await worker(),sub=await reg.pushManager.getSubscription();
 if(sub){try{if(api()?.uid)await call({action:'disable',endpoint:sub.endpoint})}finally{await sub.unsubscribe()}}
 if(currentUid)localStorage.setItem(settingsKey(currentUid),JSON.stringify(defaults));
 fillForm(defaults);if(!silent)status('이 기기의 푸시 알림을 껐어요.');
}
window.meomumReminderBeforeLogout=()=>disable({silent:true}).catch(()=>{});
function refreshAccount(){
 const uid=api()?.uid||null;if(uid===currentUid)return;currentUid=uid;fillForm(uid?localSettings(uid):defaults);
 status(uid?'아침과 저녁 알림을 설정한 뒤 저장해 주세요.':'로그인 후 알림을 설정할 수 있어요.');
}
window.addEventListener('meomum-account-changed',refreshAccount);fillForm(defaults);refreshAccount();
$('reminderSave').onclick=async()=>{
 if(busy)return;const uid=api()?.uid;if(!uid){status('먼저 로그인해 주세요.');return}
 const settings=readForm();if(!settings.morning&&!settings.evening){try{await disable()}catch(e){status(e.message)}return}
 if(!support()){status('아이폰은 Safari에서 공유 → 홈 화면에 추가 후, 홈 화면에서 머묾을 열어 주세요.');return}
 busy=true;$('reminderSave').disabled=true;let created=null;
 try{
  // Ask permission directly from the button gesture.
  const permission=await Notification.requestPermission();
  if(permission!=='granted')throw Error('알림 권한이 허용되지 않았어요. 기기의 알림 설정을 확인해 주세요.');
  const reg=await worker(),config=await call({action:'config'});
  if(api()?.uid!==uid)throw Error('계정이 변경되었습니다. 다시 시도해 주세요.');
  let sub=await reg.pushManager.getSubscription();
  if(!sub){sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:decodeVapid(config.publicKey)});created=sub}
  await call({action:'save',subscription:sub.toJSON(),settings});
  localStorage.setItem(settingsKey(uid),JSON.stringify(settings));status('알림 설정이 저장되었습니다. 설정한 시간에 푸시 알림을 받을 수 있어요.');
 }catch(e){if(created)await created.unsubscribe().catch(()=>{});status(e.message||'알림을 설정하지 못했어요.')}
 finally{busy=false;$('reminderSave').disabled=false}
};
$('reminderDisable').onclick=async()=>{try{await disable()}catch(e){status('이 기기의 알림 구독 해제를 시도했어요. '+e.message)}};
