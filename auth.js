const encode=s=>new TextEncoder().encode(s)
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')
async function passwordHash(password,salt){
 const key=await crypto.subtle.importKey('raw',encode(password),'PBKDF2',false,['deriveBits'])
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encode(salt),iterations:100000},key,256))
}
async function digest(s){return hex(await crypto.subtle.digest('SHA-256',encode(s)))}
async function currentUser(req,sql){
 const token=req.headers.get('Cookie')?.match(/(?:^|; *)__Host-pitch=([a-f0-9-]{36})(?:;|$)/)?.[1]
 if(!token)return null
 return sql('SELECT users.id,users.username,sessions.token FROM sessions JOIN users ON users.id=sessions.user WHERE token=? AND expires>?',await digest(token),Date.now()).first()
}
async function account(req,env,sql,user,device,b,reply){
 const mail=mailEnabled(env)
 if(req.method==='GET'){
  const legacy=!!await sql('SELECT 1 FROM sheets WHERE owner=? LIMIT 1',device).first()
  const profile=user&&await sql('SELECT email,alerts FROM contacts WHERE user=?',user.id).first()
  return reply({username:user?.username,legacy,mail,siteKey:challengeEnabled(env)?env.TURNSTILE_SITE_KEY:null,...profile})
 }
 const cookie=(token,seconds)=>Response.json({}, {headers:{'Cache-Control':'no-store','Set-Cookie':'__Host-pitch='+token+'; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age='+seconds}})
 const {action,password,code}=b
 const email=normalize(b.email),name=normalize(b.username)
 if(action==='logout'){
  if(user)await sql('DELETE FROM sessions WHERE token=?',user.token).run()
  return cookie('',0)
 }
 if(action==='claim'&&user){
  await sql('UPDATE sheets SET owner=?,rev=rev+1 WHERE owner=?',user.id,device).run()
  return reply({})
 }
 if(action==='alerts'&&user){
  await sql('UPDATE contacts SET alerts=? WHERE user=?',b.enabled===true?1:0,user.id).run()
  return reply({})
 }
 if(action==='sendCode'||action==='forgot'){
  if(!mail)return reply('Email delivery is not configured.',503)
  if(!emailOK(email))return reply('Enter a valid email address.',400)
  if(await exceeds(sql,'inbox',email,3))return reply('Please wait 10 minutes before requesting another email.',429)
  const reset=action==='forgot'
  const contact=await sql('SELECT user FROM contacts WHERE email=?',email).first()
  if(reset&&!contact)return reply({})
  if(!reset&&contact)return reply('This address is already registered. Try logging in.',409)
  const token=await issue(sql,reset?'reset':'verify',reset?contact.user:email)
  const sent=await deliver(env,email,reset?'Reset your Pitch In password':'Confirm your Pitch In email',
   'Enter this '+(reset?'password reset':'verification')+' code in Pitch In within 15 minutes:\n\n'+token+'\n\nNever share this code. If you did not request it, ignore this email.')
  if(!sent)return reply('Email delivery failed. Please try again later.',503)
  return reply({})
 }
 if(action==='reset'){
  if(!passwordOK(password))return reply('Use 12–128 characters.',400)
  const record=await byName(sql,name)
  if(!record||!await consume(sql,code,b.backup?'backup':'reset',record.id))return reply('The code is invalid or expired.',400)
  const salt=crypto.randomUUID()
  await sql('UPDATE users SET salt=?,verifier=? WHERE id=?',salt,await passwordHash(password,salt),record.id).run()
  return cookie('',0)
 }
 if(['backup','password','email','logoutAll'].includes(action)){
  if(!user)return reply('Log in again.',401)
  const existing=await byName(sql,user.username)
  if(!passwordOK(password)||await passwordHash(password,existing.salt)!==existing.verifier)return reply('Incorrect current password.',403)
  if(action==='backup')return reply({code:await issue(sql,'backup',user.id)})
  if(action==='email'){
   if(!emailOK(email)||!await consume(sql,code,'verify',email))return reply('Enter the email and its valid verification code.',400)
   const result=await sql('INSERT OR IGNORE INTO contacts(user,email) VALUES(?,?) ON CONFLICT(user) DO UPDATE SET email=excluded.email,alerts=0',user.id,email).run().catch(()=>null)
   if(!result?.meta.changes)return reply('That address is in use.',409)
   await sql("DELETE FROM proofs WHERE purpose='reset' AND subject=?",user.id).run()
   return reply({})
  }
  if(action==='password'){
   if(!passwordOK(b.next))return reply('Use 12–128 characters.',400)
   const salt=crypto.randomUUID()
   await sql('UPDATE users SET salt=?,verifier=? WHERE id=? AND verifier=?',salt,await passwordHash(b.next,salt),user.id,existing.verifier).run()
  }else await sql('DELETE FROM sessions WHERE user=?',user.id).run()
  return cookie('',0)
 }
 if(!['register','login'].includes(action)||!passwordOK(password)||(!/^[a-z0-9_-]{3,32}$/.test(name)&&!(action==='login'&&emailOK(name))))return reply('Check your username and password. Passwords must be 12–128 characters.',400)
 let id
 if(action==='register'){
  if(await byName(sql,name))return reply('That username is taken.',409)
  if(mail&&(!emailOK(email)||!await consume(sql,code,'verify',email)))return reply('Enter the code sent to your email.',400)
  const salt=crypto.randomUUID()
  id='account:'+crypto.randomUUID()
  const create=sql('INSERT INTO users VALUES(?,?,?,?)',id,name,salt,await passwordHash(password,salt))
  try{
   if(mail)await env.DB.batch([create,sql('INSERT INTO contacts(user,email) VALUES(?,?)',id,email)])
   else await create.run()
  }catch{return reply('Could not register. Check your username and email.',409)}
 }else{
  const record=await byName(sql,name)
  const hash=await passwordHash(password,record?.salt||crypto.randomUUID())
  if(!record||await digest(hash)!==await digest(record.verifier))return reply('Incorrect login or password.',401)
  id=record.id
 }
 const token=crypto.randomUUID(),seconds=30*86400
 await sql('DELETE FROM sessions WHERE expires<=? OR token=?',Date.now(),user?.token||'').run()
 await sql('INSERT INTO sessions VALUES(?,?,?)',await digest(token),id,Date.now()+seconds*1000).run()
 return cookie(token,seconds)
}
