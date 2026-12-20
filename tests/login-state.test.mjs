import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../account-sync.mjs',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const render=source.slice(source.indexOf('function cleanDisplayName('),source.indexOf('function keepConflict('));
function fixture(){
 const dom=new Map();const $=id=>{if(!dom.has(id))dom.set(id,{hidden:false,textContent:'',dataset:{}});return dom.get(id)};
 const env=vm.createContext({$,user:null,client:{},recovery:false,renderConflicts(){},syncable:()=>({}),bridge:{guest:()=>({})}});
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
