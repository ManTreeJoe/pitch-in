// First 8 and last 12 hex digits are random in UUIDv4. Encode those 80
// bits as 16 lowercase characters, excluding easily confused letters.
const alphabet='0123456789abcdefghjkmnpqrstvwxyz'
const linkKey="substr(id,1,8)||substr(id,-12)"
function sheetCode(id){
 const bits=BigInt('0x'+id.slice(0,8)+id.slice(-12))
 let code=''
 for(let shift=75n;shift>=0n;shift-=5n)code+=alphabet[Number((bits>>shift)&31n)]
 return code
}
function decodeCode(code){
 let bits=0n
 for(const char of code.toLowerCase()){
  const n=alphabet.indexOf(char)
  if(n<0)return null
  bits=(bits<<5n)|BigInt(n)
 }
 return bits.toString(16).padStart(20,'0')
}
// A retired name stays tied to its original sheet. Old invitations must
// never send families to an unrelated event.
function allowedSlug(value){
 if(typeof value!=='string'||value.length<3||value.length>48)return false
 if(!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(value))return false
 if(/^(sample[0-9]+|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.test(value))return false
 if(value.length===16&&decodeCode(value))return false
 return !['api','account','privacy','sheets','mine','login','logout','signup','register','admin','settings','support','help','terms','reset','tour','example','assets','contact','about'].includes(value)
}
// The link is a bearer credential for one sheet. Only its digest is stored.
async function issueAdminLink(sheet,id){
 const token=hex(crypto.getRandomValues(new Uint8Array(24)))
 sheet.adminHash=await digest(id+':'+token)
 return '#admin/'+sheetCode(id)+'/'+token
}
// Use the potluck preview only on the homepage.
const homepage=page.replace('<style>', `<meta property="og:type" content="website">
<meta property="og:title" content="Pitch In · Simple sign-up sheets">
<meta property="og:description" content="Plan a potluck or fill volunteer shifts with one link. No accounts required.">
<meta property="og:url" content="https://pitchinlist.com/">
<meta property="og:image" content="https://pitchinlist.com/pitch-in.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Pitch In asks who’s bringing the ice. Clip, a smiling clipboard, stands above an open sign-up spot.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Pitch In · Simple sign-up sheets">
<meta name="twitter:description" content="Plan a potluck or fill volunteer shifts with one link. No accounts required.">
<meta name="twitter:image:alt" content="Clip, a smiling clipboard, asks who’s bringing the ice. One sign-up link for the whole group.">
<meta name="twitter:image" content="https://pitchinlist.com/pitch-in.png">
<style>`)
// Only the site owner sets the public tip destination. Never include the current sheet URL.
function tipLink(value){
 if(!value)return ''
 let url
 try{url=new URL(value)}catch{return ''}
 if(url.protocol!=='https:'||url.username||url.password)return ''
 const href=url.href.replaceAll('&','&amp;').replaceAll('"','&quot;')
 return `<a class="coffee" href="${href}" target="_blank" rel="noopener noreferrer">
 <svg width="25" height="25" viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
  <path d="M8 7c2-2-2-3 0-5m5 5c2-2-2-3 0-5m5 5c2-2-2-3 0-5M20 11h2a4 4 0 0 1 0 8h-3M3 25h20"/>
  <path fill="#fffdf5" d="M4 10h16v5a8 8 0 0 1-16 0Z"/>
  <path fill="#e46846" stroke="none" d="M12 20c-1-1-4-3-4-5a2.2 2.2 0 0 1 4-1 2.2 2.2 0 0 1 4 1c0 2-3 4-4 5Z"/>
 </svg>Buy me a coffee</a>`
}
const ready=new WeakSet()
export default {async fetch(req,env,ctx) {
 const {DB}=env
 const url=new URL(req.url)
 if(Object.hasOwn(assets,url.pathname)){
  const [mime,data]=assets[url.pathname]
  return new Response(Uint8Array.from(atob(data),c=>c.charCodeAt(0)),{headers:{'Content-Type':mime,'Cache-Control':'no-cache'}})
 }
 if(!['/api','/account'].includes(url.pathname)){
  const html=url.pathname==='/'?homepage:page
  return new Response(html.replace('<!--TIP_LINK-->',()=>tipLink(env.TIP_URL)),{headers:{'Content-Type':'text/html;charset=utf-8','Referrer-Policy':'no-referrer',...(url.pathname==='/'?{}:{'X-Robots-Tag':'noindex, nofollow'})}})
 }
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
 const device=req.headers.get('x-device')
 if(!/^[a-f0-9-]{36}$/.test(device||''))return reply('Device key missing',400)
 const sql=(s,...p)=>DB.prepare(s).bind(...p)
 if(!ready.has(DB)){
 await accountTables(DB)
 await DB.prepare('CREATE TABLE IF NOT EXISTS attempts(ip TEXT PRIMARY KEY,bucket INTEGER,hits INTEGER)').run()
 await DB.prepare('CREATE TABLE IF NOT EXISTS sheets(id TEXT PRIMARY KEY,owner TEXT,body TEXT,rev INTEGER DEFAULT 0)').run()
 await DB.prepare('CREATE UNIQUE INDEX IF NOT EXISTS sheet_link ON sheets('+linkKey+')').run()
 await DB.prepare('CREATE TABLE IF NOT EXISTS sheet_names(name TEXT PRIMARY KEY, sheet TEXT NOT NULL)').run()
 await DB.prepare(`CREATE TRIGGER IF NOT EXISTS reserve_sheet_name AFTER UPDATE OF body ON sheets
 WHEN json_extract(NEW.body,'$.slug') IS NOT NULL AND json_extract(NEW.body,'$.slug') IS NOT json_extract(OLD.body,'$.slug')
 BEGIN
 INSERT OR IGNORE INTO sheet_names VALUES(json_extract(NEW.body,'$.slug'), NEW.id);
 SELECT RAISE(ABORT,'name taken') WHERE EXISTS(SELECT 1 FROM sheet_names WHERE name=json_extract(NEW.body,'$.slug') AND sheet<>NEW.id);
 END`).run()
 ready.add(DB)
 }
 if(Number(req.headers.get('Content-Length'))>32000)return reply('Request too large.',413)
 if(req.method!=='GET'&&req.method!=='POST')return reply('Invalid method',405)
 if(req.method==='POST'&&req.headers.has('Origin')&&req.headers.get('Origin')!==url.origin)return reply('Invalid origin',403)
 const b=req.method==='POST'?await req.json().catch(()=>null):{}
 if(!b||typeof b!=='object')return reply('Invalid input',400)
 if(['register','login','join','offer','sendCode','forgot','password','backup','email','reset','logoutAll','create'].includes(b.action)&&!await protectedPost(env,req,b,sql,device))return reply('Please retry the spam check or wait 10 minutes before trying again.',429)
 const user=await currentUser(req,sql)
 if(url.pathname==='/account')return account(req,env,sql,user,device,b,reply)
 const key=user?.id||device
 const secret=req.headers.get('x-sheet-admin')
 let authorizedId
 const canManage=r=>r.owner===key||r.id===authorizedId
 const show=r=>{
 const {adminHash,...s}=JSON.parse(r.body)
 const admin=canManage(r),owner=r.owner===key
 return {...s,id:r.id,code:sheetCode(r.id),admin,owner,hasAdminLink:owner&&!!adminHash,rev:r.rev,unread:admin?s.unread||0:0,slots:s.slots.map(t=>({...t,people:t.people.map(p=>({name:admin||key===p.key?p.name:'Reserved',detail:p.detail||"",mine:key===p.key,id:p.id}))}))}
 }
 let id=url.searchParams.get('id')
 if(id&&allowedSlug(id.toLowerCase())){
  const match=await sql("SELECT id FROM sheet_names JOIN sheets ON sheet=id WHERE name=? AND json_extract(body,'$.slug')=name",id.toLowerCase()).first()
  if(!match)return reply('Sheet unavailable.',404)
  id=match.id
 }else if(id?.length===16){
  const keyHex=decodeCode(id)
  const match=keyHex&&await sql('SELECT id FROM sheets WHERE '+linkKey+'=?',keyHex).first()
  if(!match)return reply('Sheet unavailable.',404)
  id=match.id
 }
 if(req.method==='GET'&&!id)return reply((await sql('SELECT * FROM sheets WHERE owner=? OR EXISTS(SELECT 1 FROM json_tree(body) WHERE key=\'key\' AND value=?)',key,key).all()).results.map(show))

 const current=id?await sql('SELECT * FROM sheets WHERE id=?',id).first():null
 if(id&&!current)return reply('Sheet unavailable.',404)
 if(current&&secret&&/^[0-9a-f]{48}$/.test(secret)){
  if(JSON.parse(current.body).adminHash===await digest(id+':'+secret))authorizedId=id
 }
 let valid=(v,n)=>typeof v==='string'&&v.trim()&&v.length<=n
 if((!id&&b.action==='create')||(id&&b.action==='edit')){
 if(!id&&b.accountRequired&&!user)return reply('Your session expired. Log in again or create the sheet without an account.',401)
 const {title,date,time,place,kind,notes,slots}=b
 if(!valid(title,60)||!valid(place,90)||!/^\d{4}-\d\d-\d\d$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||![0,1,2].includes(kind)||typeof notes!='string'||notes.length>500||!Array.isArray(slots)||(!slots.length&&b.openList!==true)||slots.length>50||slots.some(t=>!t||!valid(t.label,60)||!Number.isInteger(t.max)||t.max<1||t.max>100))return reply('Check the sheet details.',400)
 const draft={title,date,time,place,kind,notes,openList:b.openList===true,slots:slots.map(({label,max})=>({label,max,people:[]}))}
 if(!id){
  id=crypto.randomUUID()
  const adminLink=await issueAdminLink(draft,id)
  await sql('INSERT INTO sheets(id,owner,body) VALUES(?,?,?)',id,key,JSON.stringify(draft)).run()
  return reply({id,adminLink})
 }
 const original=current
 if(!canManage(original))return reply('Only the organizer can edit this sheet.',403)
 const previous=JSON.parse(original.body)
 const used=new Set()
 for(const [i,input] of slots.entries()){
  if(input.index==null)continue
  const old=previous.slots[input.index]
  if(!Number.isInteger(input.index)||!old||old.custom||used.has(input.index)||old.people.length>input.max)return reply('Keep enough spots for everyone already signed up.',400)
  used.add(input.index)
  draft.slots[i].people=old.people
 }
 if(previous.slots.some((t,i)=>!t.custom&&t.people.length&&!used.has(i)))return reply('Remove sign-ups before removing an occupied row.',400)
 draft.slots.push(...previous.slots.filter(t=>t.custom))
 draft.adminHash=previous.adminHash
 draft.slug=previous.slug
 draft.closed=!!previous.closed
 draft.unread=previous.unread||0
 if(original.rev!==b.rev||!(await sql('UPDATE sheets SET body=?,rev=rev+1 WHERE id=? AND rev=?',JSON.stringify(draft),id,b.rev).run()).meta.changes)return reply('Sheet changed. Refresh and try again.',409)
 return reply({id})
 }
 const r=current
 if(!r)return reply('Sheet unavailable.',404)
 if(req.method==='GET')return reply(show(r))
 const s=JSON.parse(r.body)
 if(!canManage(r)&&!['join','offer'].includes(b.action))return reply('Only the organizer can change or remove sign-ups.',403)
 if(['replaceAdminLink','revokeAdminLink'].includes(b.action)){
  if(r.owner!==key)return reply('Only the sheet owner can manage private links.',403)
  delete s.adminHash
  const adminLink=b.action==='replaceAdminLink'?await issueAdminLink(s,id):null
  if(b.rev!==r.rev||!(await sql('UPDATE sheets SET body=?,rev=rev+1 WHERE id=? AND owner=? AND rev=?',JSON.stringify(s),id,key,r.rev).run()).meta.changes)return reply('Sheet changed. Refresh and try again.',409)
  return reply({adminLink})
 }
 if(b.action==='link'){
  if(typeof b.slug!=='string')return reply('Invalid link.',400)
  const slug=b.slug.trim().toLowerCase()
  if(slug&&!allowedSlug(slug))return reply('Choose a different name. Use 3–48 letters, numbers or single hyphens. Some names are reserved.',400)
  if((s.slug||'')!==b.previous)return reply('The link changed. Refresh before editing.',409)
  if(slug)s.slug=slug
  else delete s.slug
  try{
   const result=await sql('UPDATE sheets SET body=?,rev=rev+1 WHERE id=? AND owner=? AND rev=?',JSON.stringify(s),id,r.owner,r.rev).run()
   if(!result.meta.changes)return reply('Sheet changed. Refresh and try again.',409)
  }catch(error){
   if(String(error).includes('name taken'))return reply('That link is taken. Try adding a date or group name.',409)
   throw error
  }
  return reply(show({...r,rev:r.rev+1,body:JSON.stringify(s)}))
 }
 if(b.action==='delete'){
  if(b.rev!==r.rev||!(await sql('DELETE FROM sheets WHERE id=? AND owner=? AND rev=?',id,r.owner,b.rev).run()).meta.changes)return reply('Sheet changed. Refresh before deleting.',409)
  return reply({deleted:true})
 }
 const detail=b.detail??''
 if(typeof detail!=='string'||detail.length>120)return reply('Use up to 120 characters for item details.',400)
 if(b.action==='read'&&b.rev===r.rev)s.unread=0
 else if(b.action==='close'&&canManage(r))s.closed=!s.closed
 else if(b.action==='enableList'&&canManage(r))s.openList=true
 else if(b.action==='offer'){
 if(!s.openList||s.closed)return reply('This sheet is not accepting items.',409)
 if(!valid(b.label,60)||!valid(b.name,40))return reply('Enter an item and your name.',400)
 s.slots.push({custom:true,label:b.label.trim(),max:1,people:[{name:b.name.trim(),detail:detail.trim(),id:crypto.randomUUID(),key}]})
 }
 else{
 let t=s.slots[b.index]
 if(!Number.isInteger(b.index)||!t)return reply('Invalid spot',400)
 if(b.action==='join'&&b.label!==undefined&&b.label!==t.label)return reply('This spot changed. Refresh the sheet.',409)
 if(b.action==='join'&&!t.custom&&valid(b.name,40)&&!s.closed&&t.people.length<t.max)t.people.push({name:b.name.trim(),detail:detail.trim(),id:crypto.randomUUID(),key})
 else if(b.action==='detail'){
 const person=t.people.find(p=>p.id===b.pid)
 if(!person)return reply('Sign-up not found. Refresh the sheet.',409)
 if(b.name!==undefined){
 if(!valid(b.name,40))return reply('Enter a name.',400)
 person.name=b.name.trim()
 }
 if(t.custom&&b.label!==undefined){
 if(!valid(b.label,60))return reply('Enter an item.',400)
 t.label=b.label.trim()
 }
 person.detail=detail.trim()
 }
 else if(b.action==='leave'){
 if(!t.people.some(p=>p.id===b.pid))return reply('Sign-up not found. Refresh the sheet.',409)
 t.people=t.people.filter(p=>p.id!==b.pid)
 }
 else return reply('This spot is unavailable. Refresh to see changes.',409)
 if(t.custom&&!t.people.length)s.slots.splice(b.index,1)
 }
 const alert=['join','offer'].includes(b.action)&&!canManage(r)
 if(alert)s.unread=(s.unread||0)+1
 if(!(await sql('UPDATE sheets SET body=?,rev=rev+1 WHERE id=? AND rev=?',JSON.stringify(s),id,r.rev).run()).meta.changes)return reply('Sheet changed. Refresh and try again.',409)
 if(alert&&mailEnabled(env)){
  const sent=notifyOwner(env,sql,r.owner,s.slug||sheetCode(id)).catch(()=>console.warn('Could not send alert'))
  if(ctx)ctx.waitUntil(sent)
  else await sent
 }
 return reply(show({...r,rev:r.rev+1,body:JSON.stringify(s)}))
}}
