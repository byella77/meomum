import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../account-sync.mjs',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const render=source.slice(source.indexOf('function cleanDisplayName('),source.indexOf('function keepConflict('));
function fixture(){
 const dom=new Map();const $=id=>{if(!dom.has(id))dom.set(id,{hidden:false,textContent:'',dataset:{}});return dom.get(id)};
 const env=vm.createContext({$,user:null,client:{},recovery:false,accountConfig:{usernameAccountsEnabled:false},accountUsername:u=>u?.app_metadata?.meomum_username||'',renderConflicts(){},syncable:()=>({}),bridge:{guest:()=>({})}});
 vm.runInContext(render,env);return {env,$};
}
test('sign-in indicator is independent from sync status and removed on logout',()=>{
 const {env,$}=fixture();
 env.user={id:'test',email:'test@example.test'};env.renderAccount();
 assert.equal($('accountLoginState').textContent,'로그인됨');
 assert.equal($('accountLoginState').dataset.state,'signed');
 assert.equal($('headerAccountState').hidden,false);
 assert.equal($('accountForm').hidden,true);
 $('syncStatus').textContent='동기화 실패';assert.equal($('accountLoginState').textContent,'로그인됨');
 env.user=null;env.renderAccount();
 assert.equal($('accountLoginState').textContent,'로그인하지 않음');
 assert.equal($('headerAccountState').hidden,true);
 assert.equal($('accountForm').hidden,false);
 assert.match(html,/id="accountLoginState"/);assert.match(html,/id="headerAccountState" hidden/);
});
test('personal greeting uses only authenticated profile metadata and clears on sign-out',()=>{
 const {env,$}=fixture();
 env.user={id:'first',email:'private-id@example.test',user_metadata:{meomum_display_name:'가은'}};
 env.renderAccount();
 assert.equal($('greetingName').textContent,'가은님');
 assert.equal($('personalGreeting').hidden,false);
 assert.equal($('guestGreeting').hidden,true);
 assert.equal($('headerAccountState').textContent,'가은님 · 로그인됨');
 assert.equal($('accountDisplayName').value,'가은');
 env.user={id:'second',email:'another-user@example.test',user_metadata:{}};
 env.renderAccount();
 assert.equal($('greetingName').textContent,'another-user님');
 assert.equal($('accountDisplayName').value,'another-user');
 env.user=null;env.renderAccount();
 assert.equal($('greetingName').textContent,'');
 assert.equal($('accountDisplayName').value,'');
 assert.equal($('personalGreeting').hidden,true);
 assert.equal($('guestGreeting').hidden,false);
 assert.match(source,/auth\.updateUser\(\{data:\{meomum_display_name:name\}\}\)/);
});

test('guest sees a prominent direct login or signup entry; authenticated users see their name instead',()=>{
 const {env,$}=fixture();
 env.renderAccount();
 assert.equal($('headerGuestLogin').hidden,false);
 assert.equal($('headerGuestLogin').dataset.state,'guest');
 assert.equal($('headerGuestLogin').textContent,'로그인 / 회원가입');
 assert.equal($('headerAccountState').hidden,true);
 env.user={id:'test',user_metadata:{meomum_display_name:'가은'},email:'test@example.test'};
 env.renderAccount();
 assert.equal($('headerGuestLogin').hidden,true);
 assert.equal($('headerAccountState').hidden,false);
 assert.equal($('headerAccountState').textContent,'가은님 · 로그인됨');
 env.user=null;env.renderAccount();
 assert.equal($('headerGuestLogin').hidden,false);
 assert.equal($('headerGuestLogin').textContent,'로그인 / 회원가입');
 assert.match(html,/<button[^>]*id="headerGuestLogin"[^>]*onclick="show\('settings'\)"[^>]*>로그인 \/ 회원가입<\/button>/);
 assert.match(html,/#headerGuestLogin\[hidden\]\{display:none!important\}/);
});

test('account connection failures retain an accessible entry instead of hiding all account status',()=>{
 const {env,$}=fixture();
 env.client=null;
 env.renderAccount();
 assert.equal($('headerGuestLogin').dataset.state,'unconfigured');
 assert.equal($('headerGuestLogin').hidden,false);
 assert.equal($('headerGuestLogin').textContent,'계정 연결 확인');
 env.renderHeaderAccount('error');
 assert.equal($('headerGuestLogin').dataset.state,'error');
 assert.equal($('headerGuestLogin').hidden,false);
 assert.match(source,/renderHeaderAccount\('error'\)/);
});

test('staged username UI preserves legacy email flow; after activation new account details show username, not alias',()=>{
 const {env,$}=fixture();
 env.renderAccount();
 assert.equal($('usernameLoginPanel').hidden,true);
 assert.equal($('accountForm').hidden,false);
 env.accountConfig.usernameAccountsEnabled=true;env.renderAccount();
 assert.equal($('usernameLoginPanel').hidden,false);
 assert.equal($('accountForm').hidden,true);
 vm.runInContext('usernameLegacy=true;renderAccount()',env);
 assert.equal($('accountForm').hidden,false);
 assert.equal($('accountSignup').hidden,true);
 env.user={id:'newid',email:'opaque@accounts.meomum.invalid',app_metadata:{meomum_username:'gaeun'},user_metadata:{meomum_display_name:'가은'}};
 env.renderAccount();
 assert.equal($('accountEmail').textContent,'아이디: gaeun');
 assert.equal($('usernameLoginPanel').hidden,true);
 assert.equal($('usernameRotatePanel').hidden,false);
});
