import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readRecoveryLink,recoveryRequestError,newPasswordProblem,RECOVERY_PATH} from '../app/lib/passwordRecovery.ts';

test('the e-mailed token_hash link is read without verifying it yet',()=>{
 assert.deepEqual(readRecoveryLink('?token_hash=pkce_abc&type=recovery',''),{kind:'token',tokenHash:'pkce_abc'});
 assert.deepEqual(readRecoveryLink('?token_hash=abc',''),{kind:'token',tokenHash:'abc'});
 assert.deepEqual(readRecoveryLink('?token_hash=abc&type=signup',''),{kind:'missing'});
});

test('Supabase default-template results in the fragment are understood too',()=>{
 assert.deepEqual(readRecoveryLink('','#access_token=a&refresh_token=r&expires_in=3600&type=recovery'),{kind:'session',accessToken:'a',refreshToken:'r'});
 assert.deepEqual(readRecoveryLink('','#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'),{kind:'expired'});
 assert.deepEqual(readRecoveryLink('?error=access_denied',''),{kind:'expired'});
 assert.deepEqual(readRecoveryLink('',''),{kind:'missing'});
 assert.deepEqual(readRecoveryLink('','#access_token=a&refresh_token=r&type=magiclink'),{kind:'missing'});
});

test('request errors become calm German messages without revealing whether an account exists',()=>{
 assert.match(recoveryRequestError({status:429,code:'over_email_send_rate_limit',message:'For security purposes, you can only request this after 42 seconds.'}),/gerade einen Link angefordert/);
 assert.match(recoveryRequestError({status:429,code:'over_email_send_rate_limit',message:'email rate limit exceeded'}),/zu viele Links/);
 assert.match(recoveryRequestError({status:400,code:'email_address_invalid'}),/gültige E-Mail/);
 assert.match(recoveryRequestError({status:500,message:'Error sending recovery email'}),/konnte gerade nicht verschickt werden/);
 assert.match(recoveryRequestError({}),/konnte gerade nicht verschickt werden/);
});

test('new passwords follow the backend rule',()=>{
 assert.equal(newPasswordProblem('x'.repeat(12),'x'.repeat(12)),'');
 assert.match(newPasswordProblem('kurz','kurz'),/12–128/);
 assert.match(newPasswordProblem('x'.repeat(129),'x'.repeat(129)),/12–128/);
 assert.match(newPasswordProblem('x'.repeat(12),'y'.repeat(12)),/stimmen nicht überein/);
});

test('the login offers Passwort vergessen and sends the link to the recovery page',async()=>{
 const app=await readFile(new URL('../app/components/SECApplication.tsx',import.meta.url),'utf8');
 assert.match(app,/>Passwort vergessen\?</);
 assert.match(app,/resetPasswordForEmail\(email\.trim\(\),\{redirectTo:window\.location\.origin\+RECOVERY_PATH\}\)/);
 assert.equal(RECOVERY_PATH,'/passwort-neu');
 const page=await readFile(new URL('../app/passwort-neu/page.tsx',import.meta.url),'utf8');
 assert.match(page,/referrer: 'no-referrer'/);
 const recovery=await readFile(new URL('../app/components/PasswordRecovery.tsx',import.meta.url),'utf8');
 // Verified only on submit, then the backend sets the password; the token leaves the address bar at once.
 assert(recovery.indexOf("verifyOtp({ type: 'recovery'")>recovery.indexOf('async function submit'));
 assert.match(recovery,/'\/auth\/recovery-password'/);
 assert.match(recovery,/history\.replaceState\(null, '', window\.location\.pathname\)/);
});
