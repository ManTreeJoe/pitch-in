import {DatabaseSync} from 'node:sqlite'
import http from 'node:http'
import './build.js'
import app from './dist/server/index.js'
const db=new DatabaseSync(':memory:')
const DB={prepare(q){let s=db.prepare(q);return {bind(...a){return {all:()=>({results:s.all(...a)}),first:()=>s.get(...a),run:()=>({meta:s.run(...a)})}},run:()=>s.run()}}}
import assert from 'node:assert/strict'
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
assert.equal((await call(b,id))[1].slots[0].people[0].name,'Reserved')
assert.equal((await call(a))[1].length,1)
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
assert.equal((await call(remote,'',{...blank,openList:true}))[0],401)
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
