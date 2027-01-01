import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {DatabaseSync} from 'node:sqlite'
import http from 'node:http'
import './build.js'
import app from './dist/server/index.js'
const db=new DatabaseSync(':memory:')
const DB={prepare(q){let s=db.prepare(q);return {bind(...a){return {all:()=>({results:s.all(...a)}),first:()=>s.get(...a),run:()=>({meta:s.run(...a)})}},run:()=>s.run()}}}
import assert from 'node:assert/strict'
const preview=await app.fetch(new Request('https://pitchinlist.com/'),{DB})
assert.match(await preview.text(),/name="twitter:card" content="summary_large_image"/)
const graphic=await app.fetch(new Request('https://pitchinlist.com/pitch-in.png'),{DB})
assert.equal(graphic.headers.get('content-type'),'image/png')
const png=new DataView(await graphic.arrayBuffer())
assert.deepEqual([png.getUint32(16),png.getUint32(20)],[1200,630])
const tipPage=async(TIP_URL,path='/')=>(await app.fetch(new Request('https://pitchinlist.com'+path),{DB,TIP_URL})).text()
for(const invalid of [undefined,'','no link','http://example.org/','javascript:alert(1)','https://name:password@example.org']){
 assert.doesNotMatch(await tipPage(invalid),/Buy me a coffee/)
}
for(const path of ['/','/youth-potluck?tip=ignored']){
 const html=await tipPage('https://example.org/coffee?x=1&y=2',path)
 assert.match(html,/<footer>[\s\S]*<a class="coffee" href="https:\/\/example\.org\/coffee\?x=1&amp;y=2" target="_blank" rel="noopener noreferrer">[\s\S]*Buy me a coffee<\/a>[\s\S]*<\/footer>/)
}
console.log('Optional footer tip link passed')
let owner=crypto.randomUUID(),a=crypto.randomUUID(),b=crypto.randomUUID()
const cookies=new Map()
async function authenticate(device,action,password='demo-only-password',username='organizer'){
const res=await app.fetch(new Request('https://example.org/account',{method:'POST',headers:{'x-device':device,cookie:cookies.get(device)||''},body:JSON.stringify({action,username,password})}),{DB})
if(res.headers.has('set-cookie'))cookies.set(device,res.headers.get('set-cookie').split(';')[0])
return res.status
}
assert.equal(await authenticate(owner,'register'),200)
assert.equal(await authenticate(b,'register'),409)
assert.equal(await authenticate(a,'login','wrong-password'),401)
async function call(key,id='',data){
let r=await app.fetch(new Request('https://example.org/api?id='+id,{headers:{'x-device':key,cookie:cookies.get(key)||''},method:data?'POST':'GET',body:JSON.stringify(data)}),{DB})
return [r.status,await r.json()]
}
let [, {id}]=await call(owner,'',{action:'create',title:'Test',place:'Gym',kind:0,date:'2030-01-01',time:'15:00',notes:'',slots:[{label:'chips',max:1}]})
assert.ok(id)
const reserve={action:'join',name:'Jane'}
const result=await Promise.all([a,b].map(key=>call(key,id,{...reserve,index:0})))
assert.deepEqual(result.map(r=>r[0]).sort(),[200,409])
let person=(await call(owner,id))[1].slots[0].people[0]
assert.equal(person.name,'Jane')
const [winner,otherGuest]=result[0][0]===200?[a,b]:[b,a]
assert.equal((await call(otherGuest,id))[1].slots[0].people[0].name,'Reserved')
assert.equal((await call(winner,id))[1].slots[0].people[0].name,'Jane')
assert.equal((await call(winner))[1].length,1)
let leave={action:'leave',index:0,pid:person.id}
for(const actor of [a,b])assert.equal((await call(actor,id,leave))[0],403)
assert.equal((await call(owner,id))[1].slots[0].people.length,1)
assert.equal((await call(owner,id,leave))[1].slots[0].people.length,0)
console.log('Passed')
const offer={action:'offer',label:' Fruit salad ',name:'Jane'}
assert.equal((await call(a,id,offer))[0],409)
assert.equal((await call(owner,id,{action:'enableList'}))[1].openList,true)
assert.equal((await call(a,id,offer))[1].slots.length,2)
const blank={action:'create',title:'Potluck',place:'Gym',kind:0,date:'2030-01-01',time:'15:00',notes:'',slots:[]}
assert.equal((await call(owner,'',blank))[0],400)
const open=(await call(owner,'',{...blank,openList:true}))[1].id
assert.equal((await call(a,open,{...offer,label:' '}))[0],400)
const added=(await call(a,open,offer))[1].slots[0]
assert.equal(added.label,'Fruit salad')
assert.equal((await call(b,open))[1].slots[0].people[0].name,'Reserved')
const cancel={action:'leave',index:0,pid:added.people[0].id}
for(const actor of [a,b])assert.equal((await call(actor,open,cancel))[0],403)
assert.equal((await call(owner,open))[1].slots[0].people.length,1)
assert.equal((await call(owner,open,cancel))[1].slots.length,0)
await call(owner,open,{action:'close'})
assert.equal((await call(a,open,offer))[0],409)
console.log('Open list tests passed')
const guest=crypto.randomUUID()
assert.deepEqual((await call(guest))[1],[])
const view=(await call(guest,id))[1]
assert.equal(view.admin,false)
assert.equal(view.slots[1].people[0].name,'Reserved')
assert.equal((await call(guest,id,{action:'close'}))[0],403)
assert.equal((await call(guest,id,{action:'join',index:0,name:'Sam'}))[1].slots[0].people[0].mine,true)
assert.equal((await call(owner,id))[1].slots[0].people[0].name,'Sam')
console.log('Guest access passed')
const drinks=(await call(owner,'',{...blank,openList:true,slots:[{label:'Drinks',max:3}]}))[1].id
const signup={action:'join',name:'Taylor',index:0}
const entry=(await call(a,drinks,{...signup,detail:'  Lemonade  '}))[1].slots[0].people[0]
const shown=(await call(b,drinks,signup))[1].slots[0].people
assert.equal(shown[0].name,'Reserved')
assert.equal(shown[0].detail,'Lemonade')
assert.equal(shown[1].detail,'')
const edit={action:'detail',index:0,pid:entry.id,detail:'Two bottles'}
assert.equal((await call(b,drinks,edit))[0],403)
assert.equal((await call(a,drinks,edit))[0],403)
assert.equal((await call(owner,drinks,edit))[0],200)
assert.equal((await call(owner,drinks))[1].slots[0].people[0].detail,'Two bottles')
assert.equal((await call(owner,drinks,{...edit,detail:''}))[1].slots[0].people[0].detail,'')
assert.equal((await call(a,drinks,{...offer,detail:'Serves 10'}))[1].slots[1].people[0].detail,'Serves 10')
assert.equal((await call(a,drinks,{...signup,detail:'x'.repeat(121)}))[0],400)
console.log('Optional details passed')

const custom=(await call(owner,drinks))[1].slots[1]
const update={action:'detail',index:1,pid:custom.people[0].id,name:'Pat',detail:'12 servings',label:'Fruit platter'}
for(const actor of [a,b,guest])assert.equal((await call(actor,drinks,update))[0],403)
const revised=(await call(owner,drinks,update))[1].slots[1]
assert.equal(revised.label,'Fruit platter')
assert.equal(revised.people[0].name,'Pat')
assert.equal(revised.people[0].detail,'12 servings')
assert.equal((await call(guest,drinks))[1].slots[1].people[0].name,'Reserved')
console.log('Organizer permissions passed')

const remote=crypto.randomUUID(),other=crypto.randomUUID()
assert.equal((await call(remote,'',{...blank,openList:true,accountRequired:true}))[0],401)
assert.equal(await authenticate(remote,'login'),200)
assert.equal((await call(remote,drinks))[1].admin,true)
assert.equal((await call(remote,drinks,edit))[0],200)
assert.equal(await authenticate(other,'register','demo-only-password','different'),200)
assert.equal((await call(other,drinks,edit))[0],403)
assert.equal((await call(other))[1].length,0)
const legacy=crypto.randomUUID()
db.prepare('INSERT INTO sheets(id,owner,body) SELECT ?,?,body FROM sheets WHERE id=?').run(legacy,remote,drinks)
assert.equal(await authenticate(remote,'claim'),200)
assert.equal((await call(owner,legacy))[1].admin,true)
const old=cookies.get(remote)
assert.equal(await authenticate(remote,'logout'),200)
cookies.set(remote,old)
assert.equal((await call(remote,legacy))[1].admin,false)
assert.equal((await call(remote,drinks,edit))[0],403)
console.log('Cross-device login, session revocation, account isolation and migration passed')

// Production mail and Turnstile requests are replaced with a local test transport.
DB.batch=async statements=>statements.map(s=>s.run())
const env={DB,EMAIL_FROM:'mail@example.org',RESEND_API_KEY:'test'}
const mailbox=[]
const network=globalThis.fetch
globalThis.fetch=async(url,opts)=>{
 if(url==='https://challenges.cloudflare.com/turnstile/v0/siteverify')return Response.json({success:true,action:'join',hostname:'example.org'})
 assert.equal(url,'https://api.resend.com/emails')
 mailbox.push(JSON.parse(opts.body))
 return Response.json({id:'accepted'})
}
async function post(device,path,body,bindings=env){
 const response=await app.fetch(new Request('https://example.org/'+path,{method:'POST',headers:{'x-device':device,cookie:cookies.get(device)||''},body:JSON.stringify(body)}),bindings)
 if(response.headers.has('set-cookie'))cookies.set(device,response.headers.get('set-cookie').split(';')[0])
 return [response.status,await response.json()]
}
const codeFromEmail=()=>mailbox.at(-1).text.match(/\b[a-f0-9]{32}\b/)[0]
const org=crypto.randomUUID(),visitor=crypto.randomUUID(),email='pitch@example.org',password='sample-password-123'
const manage=body=>post(org,'account',body)
const registration={action:'register',username:'group',email,password}
assert.equal((await manage(registration))[0],400)
assert.equal((await manage({action:'sendCode',email}))[0],200)
const token=codeFromEmail()
assert.equal((await manage({...registration,code:token}))[0],200)
assert.equal((await manage({action:'email',email,password,code:token}))[0],400)
assert.equal((await manage({action:'alerts',enabled:true}))[0],200)
const draft={...blank,slots:[{label:'Buns',max:3}],openList:true}
const event=(await call(org,'',draft))[1].id
const path='api?id='+event
const submit={action:'join',index:0,label:'Buns',name:'Anonymous'}
assert.equal((await post(visitor,path,{...submit,website:'spam'}))[0],429)
const gated={...env,TURNSTILE_SITE_KEY:'test',TURNSTILE_SECRET_KEY:'test'}
assert.equal((await post(visitor,path,submit,gated))[0],429)
assert.equal((await post(visitor,path,{...submit,challenge:'test'},gated))[0],200)
assert.equal(mailbox.length,2)
assert.equal(mailbox.at(-1).text.includes('Anonymous'),false)
const viewEvent=async()=>(await call(org,event))[1]
const snapshot=await viewEvent()
assert.equal(snapshot.unread,1)
assert.match(snapshot.code,/^[a-z0-9]{16}$/)
assert.ok(mailbox.at(-1).text.includes('https://pitchinlist.com/'+snapshot.code))
assert.equal((await call(visitor,snapshot.code.toUpperCase()))[1].id,event)
assert.equal((await call(visitor,snapshot.code))[1].admin,false)
assert.equal((await call(visitor,'iiiiiiiiiiiiiiii'))[0],404)
assert.equal((await call(org,snapshot.code))[1].admin,true)
assert.equal((await call(visitor,event))[1].unread,0)
const changes={...draft,title:'Changed',action:'edit',slots:[{index:0,label:'Rolls',max:4}],rev:snapshot.rev}
assert.equal((await call(visitor,event,changes))[0],403)
assert.equal((await call(org,event,{...changes,slots:[]}))[0],400)
assert.equal((await call(org,event,changes))[0],200)
assert.equal((await viewEvent()).code,snapshot.code)
assert.equal((await viewEvent()).slots[0].people[0].name,'Anonymous')
assert.equal((await call(org,event,changes))[0],409)
assert.equal((await call(visitor,event,submit))[0],409)
const read=(await call(org,event,{action:'read',rev:(await viewEvent()).rev}))[1]
assert.equal(read.unread,0)
const del={action:'delete',rev:read.rev}
assert.equal((await call(visitor,event,del))[0],403)
assert.equal((await call(org,event,del))[0],200)
assert.equal((await call(org,event))[0],404)
assert.equal((await call(visitor,snapshot.code))[0],404)
assert.equal((await manage({action:'forgot',email}))[0],200)
const reset={action:'reset',username:email,code:codeFromEmail(),password:'my-different-pass'}
assert.equal((await manage(reset))[0],200)
assert.equal((await manage(reset))[0],400)
assert.equal((await authenticate(org,'login',password,'group')),401)
assert.equal(await authenticate(org,'login',reset.password,email),200)
const backup=(await manage({action:'backup',password:reset.password}))[1].code
const restore={...reset,code:backup,backup:true,password}
assert.equal((await manage(restore))[0],200)
assert.equal((await manage(restore))[0],400)
assert.equal(await authenticate(org,'login',password,email),200)
assert.equal((await manage({action:'password',password,next:reset.password}))[0],200)
assert.equal((await call(org,'',{...draft,accountRequired:true}))[0],401)
assert.equal(await authenticate(org,'login',reset.password,'group'),200)
assert.equal((await manage({action:'logoutAll',password:reset.password}))[0],200)
assert.equal((await call(org,'',{...draft,accountRequired:true}))[0],401)
globalThis.fetch=network
console.log('Verification, recovery, email alerts, spam protection and sheet lifecycle passed')
const alias=(slug,previous='')=>({action:'link',slug,previous})
const first=(await call(owner,'',draft))[1].id
const second=(await call(owner,'',draft))[1].id
assert.equal((await call(visitor,first,alias('youth-potluck')))[0],403)
for(const value of ['account','privacy','api','sample0','abc--d','../else','a'.repeat(16),first]){
 assert.equal((await call(owner,first,alias(value)))[0],400)
}
const linked=(await call(owner,first,alias('Youth-Potluck')))[1]
assert.equal(linked.slug,'youth-potluck')
assert.equal((await call(owner,second,alias('youth-potluck')))[0],409)
assert.equal((await call(visitor,'YOUTH-POTLUCK'))[1].id,first)
assert.equal((await call(visitor,linked.code))[1].id,first)
assert.equal((await call(visitor,'youth-potluck',submit))[0],200)
assert.equal((await call(owner,first,alias('friday-potluck','youth-potluck')))[0],200)
assert.equal((await call(visitor,'youth-potluck'))[0],404)
assert.equal((await call(owner,second,alias('youth-potluck')))[0],409)
assert.equal((await call(owner,first,alias('','friday-potluck')))[0],200)
assert.equal((await call(owner,first,alias('youth-potluck')))[0],200)
assert.equal((await call(visitor,'friday-potluck'))[0],404)
console.log('Custom link permissions, conflicts, renaming, removal and original links passed')

// Neither a public address nor the browser identifier of a link recipient
// grants access to a different sheet or allows taking permanent ownership.
const creator=crypto.randomUUID(),delegate=crypto.randomUUID()
const [createdStatus,created]=await call(creator,'',draft)
assert.equal(createdStatus,200)
assert.match(created.adminLink,/^#admin\/[a-z0-9]{16}\/[a-f0-9]{48}$/)
const [_,publicId,secret]=created.adminLink.split('/')
async function manageWith(token,body,id=publicId){
 const result=await app.fetch(new Request('https://example.org/api?id='+id,{
  method:body?'POST':'GET',headers:{'x-device':delegate,'x-sheet-admin':token},body:body?JSON.stringify(body):undefined
 }),{DB})
 return [result.status,await result.json()]
}
const publicView=(await call(visitor,publicId))[1]
assert.equal(publicView.admin,false)
assert.equal(publicView.owner,false)
assert.equal((await call(creator))[1][0].owner,true)
assert.equal((await manageWith(secret,undefined,first))[1].admin,false)
assert.equal((await manageWith('0'.repeat(48)))[1].admin,false)
assert.equal((await call(visitor,publicId,submit))[0],200)
const privateView=(await manageWith(secret))[1]
assert.equal(privateView.admin,true)
assert.equal(privateView.owner,false)
assert.equal(privateView.slots[0].people[0].name,submit.name)
for(const result of [publicView,privateView,(await call(creator,publicId))[1]]){
 assert.equal('adminHash' in result,false)
 assert.equal(JSON.stringify(result).includes(secret),false)
 assert.equal('adminLink' in result,false)
}
assert.equal((await manageWith(secret,{action:'replaceAdminLink',rev:privateView.rev}))[0],403)
assert.equal((await manageWith(secret,{action:'revokeAdminLink',rev:privateView.rev}))[0],403)
assert.equal((await manageWith(secret,{...changes,rev:privateView.rev}))[0],200)
assert.equal((await manageWith(secret,alias('test-organizer')))[0],200)
assert.equal((await manageWith(secret,{action:'close'}))[1].closed,true)
const rotate=async(action,device=creator,address=publicId)=>{
 const info=(await call(device,address))[1]
 return call(device,address,{action,rev:info.rev})
}
const [rotateStatus,replacement]=await rotate('replaceAdminLink')
assert.equal(rotateStatus,200)
const fresh=replacement.adminLink.split('/')[2]
assert.notEqual(fresh,secret)
assert.equal((await manageWith(secret,{action:'close'}))[0],403)
assert.equal((await manageWith(secret))[1].slots[0].people[0].name,'Reserved')
assert.equal((await manageWith(fresh,{action:'close'}))[1].closed,false)
assert.equal((await rotate('revokeAdminLink'))[0],200)
assert.equal((await manageWith(fresh))[1].admin,false)
assert.equal((await call(creator,'test-organizer'))[1].owner,true)
const accountSheet=(await call(owner,'',draft))[1]
assert.ok(accountSheet.adminLink)
assert.equal((await manageWith(accountSheet.adminLink.split('/')[2],undefined,accountSheet.id))[1].admin,true)
assert.equal((await rotate('revokeAdminLink',owner,accountSheet.id))[0],200)
assert.equal((await call(owner,accountSheet.id))[1].owner,true)
console.log('Account-free creation, private link isolation, replacement and revocation passed')

// Share as a creator with a one-time admin link still on screen.
const organizerSheet={...privateView,adminLink:created.adminLink}
const invitations=[],copies=[]
const browser={
 location:new URL('https://example.org/'+created.adminLink),
 viewId:1,dlg:{open:false},say(){},sample:s=>s.id.startsWith('sample'),
 navigator:{
  share:async data=>invitations.push({...data}),
  clipboard:{writeText:async url=>copies.push(url)}
 }
}
runInNewContext(readFileSync('sharing.js','utf8'),browser)
await browser.shareGuest(organizerSheet)
assert.deepEqual(invitations,[{title:privateView.title,text:'Sign up for '+privateView.title,url:'https://example.org/'+publicId}])
await browser.shareGuest(linked)
assert.equal(invitations[1].url,'https://example.org/youth-potluck')
browser.navigator.share=async()=>{throw new DOMException('Canceled','AbortError')}
await browser.shareGuest(organizerSheet)
assert.deepEqual(copies,[])
browser.navigator.share=async()=>{throw new Error('Unavailable')}
await browser.shareGuest(organizerSheet)
delete browser.navigator.share
await browser.shareGuest(linked)
await browser.shareGuest({id:'sampleTour',code:'test'})
assert.deepEqual(copies,['https://example.org/'+publicId,'https://example.org/youth-potluck'])
console.log('Guest-only invitations, custom addresses, cancellation and copy fallback passed')

// Long and unbroken names must stay in the title area of both slide formats.
const slides={}
runInNewContext(readFileSync('slides.js','utf8'),slides)
const pen={measureText(text){return {width:Array.from(text).length*parseInt(this.font.split(' ')[1])}}}
for(const title of ['Youth Group Potluck','W'.repeat(60),'🌮'.repeat(30),'Welcome to our monthly youth group volunteer sign-up dinner']){
 for(const [width,height,initial] of [[946,210,112],[920,334,156]]){
  const {lines,size}=slides.slideTitleLayout(pen,title,width,height,initial)
  assert.equal(lines.join('').replaceAll(' ',''),title.replaceAll(' ',''))
  assert.ok(lines.every(line=>line&&pen.measureText(line).width<=width))
  assert.ok(lines.length*size<=height)
 }
}
// Check whole-pixel QR modules and the quiet zone on both slide sizes.
for(const width of [502,662]){
 const count=33
 const cells=[]
 const qr={getModuleCount:()=>count,isDark:(r,c)=>r===c}
 slides.paintQR({fillRect:(...args)=>cells.push(args)},qr,0,0,width)
 assert.deepEqual(cells.shift(),[0,0,width,width])
 assert.equal(cells.length,count)
 const unit=Math.floor(width/(count+8))
 for(const [x,y,w,h] of cells){
  assert.ok(Number.isInteger(x)&&x===y&&w===unit&&h===unit)
  assert.ok(x>=4*unit&&x+w<=width-4*unit)
 }
}
console.log('Slide title fitting and QR margins passed')
