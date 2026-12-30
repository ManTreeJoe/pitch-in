export default {async fetch(req,{DB}) {
 const url=new URL(req.url)
 if(!['/api','/account'].includes(url.pathname))return new Response(page,{headers:{'Content-Type':'text/html;charset=utf-8','Referrer-Policy':'no-referrer'}})
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}})
 const device=req.headers.get('x-device')
 if(!/^[a-f0-9-]{36}$/.test(device||''))return reply('Device key missing',400)
 const sql=(s,...p)=>DB.prepare(s).bind(...p)
 await DB.prepare('CREATE TABLE IF NOT EXISTS sheets(id TEXT PRIMARY KEY,owner TEXT,body TEXT,rev INTEGER DEFAULT 0)').run()
 if(req.method!=='GET'&&req.method!=='POST')return reply('Invalid method',405)
 if(req.method==='POST'&&req.headers.has('Origin')&&req.headers.get('Origin')!==url.origin)return reply('Invalid origin',403)
 const b=req.method==='POST'?await req.json().catch(()=>null):{}
 if(!b||typeof b!=='object')return reply('Invalid input',400)
 const user=await currentUser(req,sql)
 if(url.pathname==='/account')return account(req,DB,sql,user,device,b,reply)
 const key=user?.id||device
 const show=r=>{
 let s=JSON.parse(r.body),admin=r.owner===key
 return {...s,id:r.id,admin,slots:s.slots.map(t=>({...t,people:t.people.map(p=>({name:admin||key===p.key?p.name:'Reserved',detail:p.detail||"",mine:key===p.key,id:p.id}))}))}
 }
 let id=url.searchParams.get('id')
 if(req.method==='GET'&&!id)return reply((await sql('SELECT * FROM sheets WHERE owner=? OR EXISTS(SELECT 1 FROM json_tree(body) WHERE key=\'key\' AND value=?)',key,key).all()).results.map(show))

 let valid=(v,n)=>typeof v==='string'&&v.trim()&&v.length<=n
 if(!id&&b.action==='create'){
 if(!user)return reply('Log in to create a sheet.',401)
 const {title,date,time,place,kind,notes,slots}=b
 if(!valid(title,60)||!valid(place,90)||!/^\d{4}-\d\d-\d\d$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||![0,1,2].includes(kind)||typeof notes!='string'||notes.length>500||!Array.isArray(slots)||(!slots.length&&b.openList!==true)||slots.length>50||slots.some(t=>!valid(t.label,60)||!Number.isInteger(t.max)||t.max<1||t.max>100))return reply('Check the sheet details.',400)
 id=crypto.randomUUID()
 await sql('INSERT INTO sheets(id,owner,body) VALUES(?,?,?)',id,key,JSON.stringify({title,date,time,place,kind,notes,openList:b.openList===true,slots:slots.map(({label,max})=>({label,max,people:[]}))})).run()
 return reply({id})
 }
 const r=await sql('SELECT * FROM sheets WHERE id=?',id||'').first()
 if(!r)return reply('Sheet unavailable.',404)
 if(req.method==='GET')return reply(show(r))
 const s=JSON.parse(r.body)
 if(r.owner!==key&&!['join','offer'].includes(b.action))return reply('Only the organizer can change or remove sign-ups.',403)
 const detail=b.detail??''
 if(typeof detail!=='string'||detail.length>120)return reply('Use up to 120 characters for item details.',400)
 if(b.action==='close'&&r.owner===key)s.closed=!s.closed
 else if(b.action==='enableList'&&r.owner===key)s.openList=true
 else if(b.action==='offer'){
 if(!s.openList||s.closed)return reply('This sheet is not accepting items.',409)
 if(!valid(b.label,60)||!valid(b.name,40))return reply('Enter an item and your name.',400)
 s.slots.push({custom:true,label:b.label.trim(),max:1,people:[{name:b.name.trim(),detail:detail.trim(),id:crypto.randomUUID(),key}]})
 }
 else{
 let t=s.slots[b.index]
 if(!Number.isInteger(b.index)||!t)return reply('Invalid spot',400)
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
 if(!(await sql('UPDATE sheets SET body=?,rev=rev+1 WHERE id=? AND rev=?',JSON.stringify(s),id,r.rev).run()).meta.changes)return reply('Sheet changed. Refresh and try again.',409)
 return reply(show({...r,body:JSON.stringify(s)}))
}}
