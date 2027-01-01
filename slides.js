// Leave four blank modules on each edge and draw every module on whole pixels.
function paintQR(pen,qr,x,y,width){
 const count=qr.getModuleCount(),unit=Math.floor(width/(count+8))
 const margin=Math.floor((width-unit*count)/2)
 pen.fillStyle='white'
 pen.fillRect(x,y,width,width)
 pen.fillStyle='#12372e'
 for(let row=0;row<count;row++)for(let col=0;col<count;col++){
  if(qr.isDark(row,col))pen.fillRect(x+margin+col*unit,y+margin+row*unit,unit,unit)
 }
}
function qrImage(qr){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=(qr.getModuleCount()+8)*10
 paintQR(canvas.getContext('2d'),qr,0,0,canvas.width)
 return canvas.toDataURL()
}

// Reuse the same vector artwork as the home page at full export resolution.
function slideArt(source,width,height){
 const svg=source.cloneNode(true)
 svg.setAttribute('width',width)
 svg.setAttribute('height',height)
 const img=new Image()
 return new Promise((resolve,reject)=>{
  img.onload=()=>resolve(img)
  img.onerror=reject
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg))
 })
}
async function prepareSlides(grid,invitation){
 try{
  const [mascot,logo]=await Promise.all([
   slideArt($('#mascotArt').content.querySelector('svg'),1000,892),
   slideArt($('.brand svg'),176,176)
  ])
  if(!grid.isConnected)return
  for(const link of grid.querySelectorAll('a')){
   const format=link.dataset.format
   const image=renderSlide(invitation,mascot,logo,format==='1x1')
   link.download='pitch-in-'+new URL(invitation.url).pathname.slice(1)+'-'+format+'.png'
   link.href=image
   link.querySelector('img').src=image
  }
 }catch{
  grid.replaceWith('Slides are unavailable in this browser. You can still download the QR code above.')
 }
}

function slideTitleLayout(ctx,title,width,height,initialSize){
 const words=title.trim().split(/\s+/)
 // Keep words intact when possible. Long names without spaces can wrap at a grapheme.
 for(let size=initialSize;size>=16;size-=2){
  ctx.font='bold '+size+'px Georgia,"Times New Roman",serif'
  const fits=text=>ctx.measureText(text).width<=width
  const lines=[]
  let line=''
  for(const word of words){
   const next=line?line+' '+word:word
   if(fits(next)){line=next;continue}
   if(line)lines.push(line)
   if(size>72||fits(word)){line=word;continue}
   const parts=Intl.Segmenter?Array.from(new Intl.Segmenter().segment(word),s=>s.segment):Array.from(word)
   line=''
   for(const part of parts){
    if(line&&!fits(line+part)){lines.push(line);line=''}
    line+=part
   }
  }
  lines.push(line)
  if(lines.length*size<=height&&lines.every(fits))return {lines,size}
 }
}

function renderSlide({title,url,qr},mascot,logo,square){
 const canvas=document.createElement('canvas')
 canvas.width=square?1080:1920
 canvas.height=1080
 const ctx=canvas.getContext('2d')
 const ink='#143f35',green='#176b50',gold='#f6bc3e'
 ctx.fillStyle='#fffdf5'
 ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.textBaseline='middle'
 ctx.fillStyle=ink
 const mark=square?58:76
 ctx.font='bold '+(square?46:60)+'px Arial,sans-serif'
 const logoX=square?(1080-mark-12-ctx.measureText('Pitch In').width)/2:110
 const logoY=square?48:82
 ctx.drawImage(logo,logoX,logoY,mark,mark)
 ctx.fillText('Pitch In',logoX+mark+12,logoY+mark*.54)

 // Fit the complete name in its own area, separate from Clip and the QR code.
 const {lines,size}=slideTitleLayout(ctx,title,square?946:920,square?210:334,square?112:156)
 const textX=square?540:112,textY=(square?233:357)-(lines.length-1)*size/2
 ctx.textAlign=square?'center':'left'
 lines.forEach((line,i)=>ctx.fillText(line,textX,textY+size*i))
 const sweep=Math.min(ctx.measureText(lines.at(-1)).width,square?550:710)
 const start=square?540-sweep/2:textX
 const y=textY+(lines.length-1)*size+size*.54
 ctx.fillStyle=gold
 ctx.beginPath()
 ctx.moveTo(start,y+9)
 ctx.quadraticCurveTo(start+sweep*.5,y-19,start+sweep,y+4)
 ctx.quadraticCurveTo(start+sweep+9,y+12,start+sweep-3,y+13)
 ctx.quadraticCurveTo(start+sweep*.48,y+5,start+4,y+18)
 ctx.closePath()
 ctx.fill()

 if(square)ctx.drawImage(mascot,30,510,440,392)
 else ctx.drawImage(mascot,90,546,530,473)
 ctx.fillStyle=green
 ctx.save()
 ctx.translate(square?213:779,square?438:685)
 ctx.rotate(-.07)
 ctx.textAlign='center'
 ctx.font='italic bold '+(square?49:83)+'px Georgia,"Times New Roman",serif'
 if(square)ctx.fillText('Scan to sign up!',0,0,364)
 else{
  ctx.fillText('Scan to',0,0)
  ctx.fillText('sign up!',0,84)
 }
 ctx.restore()
 ctx.lineJoin='round'
 ctx.lineCap='round'
 ctx.lineWidth=square?7:11
 ctx.strokeStyle=green
 ctx.stroke(new Path2D(square?
  'M300 486 Q365 509 442 456 M407 454 L445 454 L438 490':
  'M761 854 Q919 903 1031 753 M971 761 L1035 748 L1032 815'))

 // Keep a white quiet zone and a crisp grid of modules even at projector sizes.
 const x=square?485:1102,top=square?393:145,side=square?530:690
 const frame=(offset,color)=>{
  ctx.beginPath()
  ctx.roundRect(x+offset,top+offset,side,side,square?36:46)
  ctx.fillStyle=color
  ctx.fill()
  ctx.lineWidth=square?5:7
  ctx.strokeStyle=ink
  ctx.stroke()
 }
 frame(square?10:15,ink)
 frame(0,'white')
 paintQR(ctx,qr,x+14,top+14,side-28)

 const address=new URL(url)
 const label=address.host+address.pathname
 const maxWidth=square?954:774
 ctx.fillStyle=green
 ctx.textAlign='center'
 ctx.font='bold 40px Arial,sans-serif'
 const fontSize=Math.min(40,Math.floor(40*maxWidth/ctx.measureText(label).width))
 ctx.font='bold '+fontSize+'px Arial,sans-serif'
 ctx.fillText(label,square?540:x+side/2,square?999:934,maxWidth)
 const image=canvas.toDataURL('image/png')
 canvas.width=0
 return image
}
