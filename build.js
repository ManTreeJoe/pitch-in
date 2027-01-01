import { Script } from 'node:vm'
import fs from 'node:fs'
const read=file=>fs.readFileSync(file,'utf8')
const landing=read('landing.html')
const mascot=landing.match(/<svg class=mascot[\s\S]*?<\/svg>/)[0]
const scripts=['account-ui.js','features.js','tour.js','organizer.js','sharing.js','slides.js']
const page=read('index.html')
 .replace('/*ACCOUNT_UI*/',()=>scripts.map(read).join('\n'))
 .replace('<!--WELCOME-->',()=>landing)
 .replaceAll('<!--MASCOT-->',()=>mascot)
new Script(page.split('<script>')[1].split('</script>')[0])
const assets={}
for(const [file,type] of Object.entries({'pitch-in.png':'image/png','icon-192.png':'image/png','icon-512.png':'image/png','sw.js':'application/javascript','manifest.webmanifest':'application/manifest+json','qr.js':'application/javascript'})){
 const src=file==='qr.js'?'node_modules/qrcode-generator/dist/qrcode.js':file
 assets['/'+file]=[type,fs.readFileSync(src).toString('base64')]
}
fs.mkdirSync('dist/server',{recursive:true})
fs.writeFileSync('dist/server/index.js',`const page=${JSON.stringify(page)},assets=${JSON.stringify(assets)};\n${read('services.js')}\n${read('auth.js')}\n${read('server.js')}`)
