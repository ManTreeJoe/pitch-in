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
async function account(req,DB,sql,user,device,b,reply){
 const legacy=async()=>!!await sql('SELECT 1 FROM sheets WHERE owner=? LIMIT 1',device).first()
 if(req.method==='GET')return reply({username:user?.username,legacy:await legacy()})
 const cookie=(token,seconds)=>Response.json({}, {headers:{'Cache-Control':'no-store','Set-Cookie':'__Host-pitch='+token+'; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age='+seconds}})
 if(b.action==='logout'){
  if(user)await sql('DELETE FROM sessions WHERE token=?',user.token).run()
  return cookie('',0)
 }
 if(b.action==='claim'&&user){
  await sql('UPDATE sheets SET owner=?,rev=rev+1 WHERE owner=?',user.id,device).run()
  return reply({})
 }
 if(!['register','login'].includes(b.action)||typeof b.username!=='string'||typeof b.password!=='string')return reply('Invalid request.',400)
 const name=b.username.trim().toLowerCase()
 if(!/^[a-z0-9_-]{3,32}$/.test(name)||b.password.length<12||b.password.length>128)return reply('Use 3–32 letters, numbers, underscores or hyphens for your username and 12–128 characters for your password.',400)
 const now=Date.now(),bucket=Math.floor(now/600000)
 const ip=await digest(bucket+':'+(req.headers.get('CF-Connecting-IP')||device))
 await DB.prepare('CREATE TABLE IF NOT EXISTS attempts(ip TEXT PRIMARY KEY, bucket INTEGER, hits INTEGER)').run()
 await sql('DELETE FROM attempts WHERE bucket<?',bucket).run()
 const limit=await sql('INSERT INTO attempts VALUES(?,?,1) ON CONFLICT(ip) DO UPDATE SET hits=hits+1 RETURNING hits',ip,bucket).first()
 if(limit.hits>20)return reply('Too many attempts. Please try again in 10 minutes.',429)
 await DB.prepare('CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, username TEXT UNIQUE, salt TEXT, verifier TEXT)').run()
 await DB.prepare('CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user TEXT,expires INTEGER)').run()
 let id
 if(b.action==='register'){
  const salt=crypto.randomUUID()
  id='account:'+crypto.randomUUID()
  const result=await sql('INSERT OR IGNORE INTO users VALUES(?,?,?,?)',id,name,salt,await passwordHash(b.password,salt)).run()
  if(!result.meta.changes)return reply('That username is taken. Choose another or log in.',409)
 }else{
  const record=await sql('SELECT * FROM users WHERE username=?',name).first()
  const hash=await passwordHash(b.password,record?.salt||crypto.randomUUID())
  if(!record||await digest(hash)!==await digest(record.verifier))return reply('Incorrect username or password.',401)
  id=record.id
 }
 const token=crypto.randomUUID(),seconds=30*86400
 await sql('DELETE FROM sessions WHERE expires<=? OR token=?',now,user?.token||'').run()
 await sql('INSERT INTO sessions VALUES(?,?,?)',await digest(token),id,now+seconds*1000).run()
 return cookie(token,seconds)
}
