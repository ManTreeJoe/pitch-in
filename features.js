let widget,turnstileReady
async function protect(body){
 if(!body||!['register','login','sendCode','forgot','join','offer','create'].includes(body.action))return
 const host=dlg.open?dlg:main
 body.website=host.querySelector('[name=website]')?.value||''
 if(!accountInfo.siteKey)return
 if(!turnstileReady)turnstileReady=new Promise((ok,fail)=>{
  const script=document.createElement('script')
  script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  script.onload=ok
  script.onerror=()=>fail(Error('Cannot load the spam check. Refresh to retry.'))
  document.head.append(script)
 })
 await turnstileReady
 const target=host.querySelector('#check')
 if(widget!==undefined)turnstile.remove(widget)
 body.challenge=await new Promise((ok,fail)=>{
  const stop=()=>fail(Error('Please retry the spam check.'))
  widget=turnstile.render(target,{sitekey:accountInfo.siteKey,action:body.action,size:'flexible',callback:ok,'error-callback':stop,'expired-callback':stop})
  target.scrollIntoView({block:'nearest'})
 })
}
const currentPassword='<label>Current password<input type=password name=password required autocomplete=current-password maxlength=128></label>'
const newPassword='<label>New password<input type=password required name=next minlength=12 maxlength=128 autocomplete=new-password placeholder="At least 12 characters"></label><label>Repeat new password<input type=password name=repeat required autocomplete=new-password></label>'
const emailInput='<label>Email address<input type=email name=email maxlength=254 autocomplete=email required></label>'
const codeInput='<label>Code<input name=code autocomplete=one-time-code required maxlength=80 spellcheck=false autocapitalize=none></label>'
const emailFields=emailInput+'<button type=button class=soft onclick="sendCode(this)">Send verification code</button><small id=sent>Enter the code from your email below.</small>'+codeInput
async function sendCode(button){
 const field=dlg.querySelector('[name=email]')
 if(!field.reportValidity())return
 button.disabled=true
 try{
  await accountRequest({action:'sendCode',email:field.value})
  $('#sent').textContent='Check your inbox. The code expires in 15 minutes.'
  button.textContent='Send another code'
 }catch(e){say(e.message)}finally{button.disabled=false}
}
async function refreshAccount(){
 accountInfo=await accountRequest()
 dlg.close()
 render()
}
function settings(){
 const u=accountInfo
 modal('Account settings',`<p>Signed in as <strong>${esc(u.username)}</strong></p>
 <section class="pref stack"><h3>Sign-up notifications</h3><p>New sign-ups appear on your sheets. Open a sheet to mark them as read.</p>
 ${u.email?`<small>Verified · ${esc(u.email)}</small>`:''}
 ${u.mail?`${u.email?`<label class=openOption><input type=checkbox ${u.alerts?'checked':''} onchange="toggleAlerts(this)">Email me about sign-ups</label>`:''}
 <button type=button onclick="security('email')">${u.email?'Change':'Verify'} email</button>`:'<small>Email delivery is not set up. Save a recovery code to regain access if you forget your password.</small>'}</section>
 <button type=button onclick="security('backup')">Generate recovery code</button>
 <button type=button onclick="security('password')">Change password</button>
 <button type=button onclick="security('logoutAll')">Log out everywhere</button>
 <button type=button onclick="logout()">Log out</button>`,'Done',()=>dlg.close())
}
async function toggleAlerts(input){
 input.disabled=true
 try{
  await accountRequest({action:'alerts',enabled:input.checked})
  accountInfo.alerts=input.checked
 }catch(e){input.checked=!input.checked;say(e.message)}finally{input.disabled=false}
}
function security(action){
 const title={backup:'Generate recovery code',password:'Change password',email:'Verify email',logoutAll:'Log out everywhere'}[action]
 const extra={backup:'<p>This replaces any previous recovery code. Save it in a password manager.</p>',password:newPassword+'<small>This logs out all devices and invalidates old recovery codes.</small>',email:emailFields,logoutAll:'<p>All devices, including this one, will need to log in again.</p>'}[action]
 modal(title,currentPassword+extra,title,async f=>{
  if(f.get('next')!==f.get('repeat'))throw Error('Passwords don’t match.')
  const result=await accountRequest({...Object.fromEntries(f),action})
  if(action==='backup')return modal('Save your recovery code',`<p>Use this once with your username to reset your password. Store it securely. You won’t see it again.</p><input aria-label="Recovery code" readonly onclick="this.select()" value="${esc(result.code)}">`,'I saved it',()=>dlg.close())
  if(action==='email'){accountInfo=await accountRequest();return settings()}
  await refreshAccount()
 })
}
function recover(backup=!accountInfo.mail,email=''){
 if(!backup&&!email)return modal('Forgot password?',emailInput+'<button type=button class="bare link" onclick="recover(true)">Use a recovery code</button>','Send reset code',async f=>{
  await accountRequest({action:'forgot',email:f.get('email')})
  recover(false,f.get('email'))
 })
 modal('Reset password', (backup?'<p>Use the one-time recovery code you saved in Account settings.</p><label>Username<input name=username autocomplete=username required></label>':'<p>If this address is registered, check your inbox for a reset code. It expires in 15 minutes.</p>')+codeInput+newPassword+'<small>Resetting signs you out everywhere. Generate a new recovery code after you log in.</small>','Reset password',async f=>{
  if(f.get('next')!==f.get('repeat'))throw Error('Passwords don’t match.')
  await accountRequest({action:'reset',backup,username:email||f.get('username'),password:f.get('next'),code:f.get('code')})
  login()
  say('Password reset. Log in with your new password.')
 })
}
function deleteSheet(){
 const {id,title,rev}=sheet
 modal('Delete sheet?',`<p>This permanently deletes <b>${esc(title)}</b> and all its sign-ups. The shared link will stop working.</p>`,'Delete permanently',async()=>{
  await api(id,{action:'delete',rev})
  dlg.close();home()
 })
 dlg.querySelector('form .green').classList.add('danger')
}
function privacy(){
 main.innerHTML=`<article class="detail box stack"><h1>Privacy policy</h1>
 <p>Pitch In helps groups coordinate events. Share sheet links only with people you trust. Anyone who receives a link can open it, including people it’s forwarded to.</p>
 <h2>What others see</h2><p>Anyone with the link sees the event details, sign-up counts, items and item descriptions. Your organizer and anyone with the private admin link can see the names of everyone who signs up, edit entries, or delete the sheet. Keep the private link secret. Other guests see only their own names. A shared browser can show previous sign-ups.</p>
 <p>Use a nickname and avoid putting phone numbers, private addresses or sensitive information in public fields. Adults should coordinate sign-ups for children under 13. Children under 13 should not submit personal information.</p>
 <h2>What we store</h2><p>Cloudflare hosts the app and stores sheets, entries, device identifiers, accounts, salted password hashes, verified emails and notification settings. We use a browser identifier in local storage to recognize your sign-ups and sheets created without an account, tab storage for private links you open, and a secure session cookie for organizer login. Sessions last up to 30 days. Practice sheets stay in the browser.</p>
 <h2>Service providers</h2><p>Cloudflare processes connection data to serve the site and prevent spam. We use short-lived counts linked to hashed network or browser identifiers. Cloudflare Turnstile can check traffic for abuse when enabled. When email is enabled, Resend processes addresses and sends verification, reset and optional sign-up messages. QR codes are generated in your browser.</p>
 <h2>Retention and requests</h2><p>Entries stay until the organizer removes them or deletes the sheet. Closing a sheet keeps its data. Custom link names remain reserved after deletion so old invitations cannot lead to another event. Contact your organizer to correct or remove an entry. Accounts remain until removed. For account or privacy requests, contact the site operator through your organizer. Do not send passwords or codes. Verification and email reset codes expire after 15 minutes. Recovery codes expire when used, replaced or the password changes.</p>
 <button onclick="history.length>1?history.back():location.hash=''">Back</button></article>`
}
let installEvent
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installEvent=event})
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})
async function installApp(){
 if(installEvent){const prompt=installEvent;installEvent=null;await prompt.prompt();return}
 modal('Install Pitch In','<p><b>iPhone or iPad</b> · Open this site in Safari, tap Share, then Add to Home Screen and Add.</p><p><b>Android or desktop</b> · In Chrome or Edge, open the browser menu and choose Install app or Add to Home screen.</p><small>An internet connection is needed to view and change sheets.</small>','Done',()=>dlg.close())
}
function qrImage(url){
 const qr=qrcode(0,'M')
 qr.addData(url);qr.make()
 const canvas=document.createElement('canvas'),size=qr.getModuleCount()
 canvas.width=canvas.height=(size+8)*10
 const pen=canvas.getContext('2d')
 pen.fillStyle='white';pen.fillRect(0,0,canvas.width,canvas.height)
 pen.fillStyle='#12372e'
 for(let i=0;i<size;i++)for(let j=0;j<size;j++)if(qr.isDark(i,j))pen.fillRect((j+4)*10,(i+4)*10,10,10)
 return canvas.toDataURL()
}
