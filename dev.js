import {DatabaseSync} from 'node:sqlite'
import http from 'node:http'
import './build.js'
import app from './dist/server/index.js'
const db=new DatabaseSync(':memory:')
const DB={prepare(q){let s=db.prepare(q);return {bind(...a){return {all:()=>({results:s.all(...a)}),first:()=>s.get(...a),run:()=>({meta:s.run(...a)})}},run:()=>s.run()}}}
http.createServer(async(req,res)=>{let body='';for await(let x of req)body+=x
let r=await app.fetch(new Request('http://'+req.headers.host+req.url,{headers:req.headers,method:req.method,body:body||undefined}),{DB,TIP_URL:process.env.TIP_URL})
res.writeHead(r.status,Object.fromEntries(r.headers));res.end(await r.text())}).listen(+(process.argv[process.argv.indexOf('--port')+1])||4173,'127.0.0.1')
