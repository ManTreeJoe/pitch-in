// Keep the original users and sheets tables intact on upgrades.
async function accountTables(DB){
 for(const definition of [
  'users(id TEXT PRIMARY KEY, username TEXT UNIQUE, salt TEXT, verifier TEXT)',
  'sessions(token TEXT PRIMARY KEY,user TEXT,expires INTEGER)',
  'contacts(user TEXT PRIMARY KEY,email TEXT UNIQUE,alerts INTEGER DEFAULT 0)',
  'proofs(token TEXT PRIMARY KEY,purpose TEXT,subject TEXT,expires INTEGER,UNIQUE(purpose,subject))'
 ])await DB.prepare('CREATE TABLE IF NOT EXISTS '+definition).run()
 await DB.prepare(`CREATE TRIGGER IF NOT EXISTS changed_password AFTER UPDATE OF verifier ON users
 BEGIN
 DELETE FROM sessions WHERE user=NEW.id;
 DELETE FROM proofs WHERE subject=NEW.id AND purpose IN ('reset','backup');
 END`).run()
}
async function exceeds(sql,scope,identity,max){
 const bucket=Math.floor(Date.now()/600000)
 const ip=await digest(scope+':'+bucket+':'+identity)
 await sql('DELETE FROM attempts WHERE bucket<?',bucket).run()
 const row=await sql('INSERT INTO attempts VALUES(?,?,1) ON CONFLICT(ip) DO UPDATE SET hits=hits+1 RETURNING hits',ip,bucket).first()
 return row.hits>max
}
const mailEnabled=env=>Boolean(env.RESEND_API_KEY&&env.EMAIL_FROM)
const challengeEnabled=env=>Boolean(env.TURNSTILE_SECRET_KEY&&env.TURNSTILE_SITE_KEY)
async function protectedPost(env,req,b,sql,device){
 if(b.website)return false
 const ip=req.headers.get('CF-Connecting-IP')||device
 const signup=['join','offer'].includes(b.action)
 if(await exceeds(sql,signup?'guest':'auth',ip,signup?120:30))return false
 if(signup&&await exceeds(sql,'device',device,20))return false
 if(challengeEnabled(env)&&['register','sendCode','forgot','join','offer','create','login'].includes(b.action)){
  if(typeof b.challenge!=='string'||!b.challenge)return false
  try{
   const res=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:b.challenge})})
   const check=await res.json()
   return check.success&&check.hostname===new URL(req.url).hostname&&check.action===b.action
  }catch{return false}
 }
 return true
}
async function deliver(env,to,subject,text){
 if(!mailEnabled(env))return false
 try{
  const response=await fetch('https://api.resend.com/emails',{method:'POST',
   headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},
   body:JSON.stringify({from:env.EMAIL_FROM,to:[to],subject,text}),signal:AbortSignal.timeout(8000)})
  return response.ok
 }catch{return false}
}
async function issue(sql,purpose,subject){
 const code=crypto.randomUUID().replaceAll('-','')
 await sql('DELETE FROM proofs WHERE expires<?',Date.now()).run()
 await sql('INSERT OR REPLACE INTO proofs VALUES(?,?,?,?)',await digest(code),purpose,subject,purpose==='backup'?Number.MAX_SAFE_INTEGER:Date.now()+900000).run()
 return code
}
async function consume(sql,code,purpose,subject){
 if(typeof code!=='string'||code.length>80)return false
 return !!await sql('DELETE FROM proofs WHERE token=? AND purpose=? AND subject=? AND expires>? RETURNING token',await digest(code.trim()),purpose,subject,Date.now()).first()
}
async function byName(sql,name){
 return name.includes('@')?sql('SELECT users.* FROM users JOIN contacts ON users.id=contacts.user WHERE email=?',name).first():sql('SELECT * FROM users WHERE username=?',name).first()
}
const normalize=value=>typeof value==='string'?value.trim().toLowerCase():''
const emailOK=email=>email.length<=254&&/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)
const passwordOK=v=>typeof v==='string'&&v.length>=12&&v.length<=128
async function notifyOwner(env,sql,owner,path){
 if(!mailEnabled(env))return
 const contact=await sql('SELECT email FROM contacts WHERE user=? AND alerts=1',owner).first()
 if(!contact||await exceeds(sql,'mail-alert',owner,10))return
 const origin=env.APP_ORIGIN||'https://pitchinlist.com'
 const ok=await deliver(env,contact.email,'New sign-up on Pitch In','Someone signed up for your event. View the sheet at '+origin+'/'+path+'\n\nTo stop these messages, turn off email alerts in Account.')
 if(!ok)console.warn('Signup email unavailable')
}
