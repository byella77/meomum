import {test} from 'node:test';
import assert from 'node:assert/strict';
import {composeEmail,splitEmail,EMAIL_DOMAINS} from '../email-input.mjs';
test('Naver is the first/default domain',()=>{
 assert.equal(EMAIL_DOMAINS[0],'naver.com');
 assert.equal(composeEmail('ella'),'ella@naver.com');
});
test('choose a different domain',()=>assert.equal(composeEmail('ella','gmail.com'),'ella@gmail.com'));
test('manual domain with optional @',()=>assert.equal(composeEmail('ella','custom','@school.ac.kr'),'ella@school.ac.kr'));
test('full pasted address and autofill preserve domain',()=>{
 assert.deepEqual(splitEmail('ella@NAVER.COM'),{local:'ella',domain:'naver.com'});
 assert.equal(composeEmail('ella+qt@my-school.ac.kr','naver.com'),'ella+qt@my-school.ac.kr');
});
test('incomplete or malformed email is rejected',()=>{
 for(const address of ['', 'bad@','a@@naver.com','hello world','a@naver','a@.naver.com','a@naver..com'])
 assert.equal(composeEmail(address),null,address);
 assert.equal(composeEmail('ella','custom',''),null);
});
