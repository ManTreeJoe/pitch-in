import fs from 'node:fs'
const read=file=>fs.readFileSync(file,'utf8')
const page=read('index.html')
 .replace('/*ACCOUNT_UI*/',()=>read('account-ui.js'))
 .replace('<!--WELCOME-->',()=>read('landing.html'))
fs.mkdirSync('dist/server',{recursive:true})
fs.writeFileSync('dist/server/index.js',`const page=${JSON.stringify(page)};\n${read('auth.js')}\n${read('server.js')}`)
