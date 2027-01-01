function customizeLink(){
 const target=sheet
 if(!target.admin||sample(target))return
 modal('Customize link',`<label>Sheet address
 <span class=slugBox><span>${esc(location.host)}/</span><input name=slug value="${esc(target.slug||'')}" placeholder="youth-potluck" maxlength=48 autocapitalize=none spellcheck=false autofocus></span></label>
 <small>Use 3–48 letters, numbers or hyphens. A custom link is easier to guess. Anyone with it can view event details and sign up, so leave out names and private information.</small>
 ${target.slug?`<p>Changing or clearing this name retires its old link and QR code. Your original random link always works.</p><button type=button class=soft onclick="this.form.elements.slug.value='';this.form.requestSubmit(this.form.querySelector('button.green'))">Use original link</button>`:''}
 <button type=button class="bare link" onclick="showLinkOptions()">Back to sharing</button>`,'Save link',async f=>{
  const slug=f.get('slug').trim().toLowerCase()
  if(!slug&&!target.slug)throw Error('Enter a link name.')
  const updated=await api(target.id,{action:'link',slug,previous:target.slug||''})
  if(sheet.id!==updated.id)return
  sheet=updated
  history.replaceState(null,'','/'+(updated.slug||updated.code))
  details()
  showLinkOptions()
 })
}
// Build the invitation only from public fields, even while managing with a private link.
function guestInvite(s){
 return {title:s.title,text:'Sign up for '+s.title,url:location.origin+'/'+(s.slug||s.code)}
}
function nativeShare(s){
 try{return typeof navigator.share==='function'&&(!navigator.canShare||navigator.canShare(guestInvite(s)))}
 catch{return false}
}
function shareLabel(s,long=false){
 if(nativeShare(s))return icon('share')+(long?'Share guest link':'Share')
 return icon('copy')+(long?'Copy guest link':'Copy link')
}
async function shareGuest(s,{copy=false,close=false}={}){
 if(!s?.code||sample(s))return
 const invite=guestInvite(s)
 const view=viewId,form=dlg.open?dlg.querySelector('form'):null
 const current=()=>viewId===view&&form===(dlg.open?dlg.querySelector('form'):null)
 if(!copy&&nativeShare(s)){
  try{
   await navigator.share(invite)
   if(close&&current())dlg.close()
   return
  }catch(error){
   if(error.name==='AbortError'||!current())return
  }
 }
 // Keep the one-time private link visible when sharing from the creation dialog.
 const status=form?.querySelector('#guestStatus')
 try{
  await navigator.clipboard.writeText(invite.url)
  if(!current())return
  if(status)status.textContent='Guest link copied. Paste it into your group chat.'
  else{if(close)dlg.close();say('Guest link copied')}
 }catch{
  if(!current())return
  if(!form)modal('Guest link','<label>Copy this link for guests<input id=manualGuest readonly onclick="this.select()"></label>','Done',()=>dlg.close())
  const input=dlg.querySelector('#manualGuest')
  input.value=invite.url
  input.hidden=false
  input.focus()
  input.select()
  if(status)status.textContent='Select and copy this guest link.'
  else if(form)say('Select and copy the link above.')
 }
}
function showLinkOptions(){
 const target=sheet
 const {url,title}=guestInvite(target)
 const qr=qrcode(0,'M')
 qr.addData(url)
 qr.make()
 modal('Guest link & QR code',`<input id=manualGuest aria-label="Sheet link" readonly onclick="this.select()" value="${esc(url)}">
 <div class=qr>
  <img alt="Scan to open this sign-up sheet" src="${qrImage(qr)}">
  <div><small>Anyone with this link can sign up without an account. Only organizers can edit.</small>
   ${target.admin?`<button class="bare link" type=button onclick="customizeLink()">${target.slug?'Edit custom link':'Customize link'}</button>`:''}
   <a download="pitch-in-qr.png">Download QR code</a>
  </div>
 </div>
 <section class=slideDownloads>
  <div class=between><b>Download a slide</b><small>PNG</small></div>
  <div class=slideGrid>
   <a data-format="16x9" aria-label="Download 16:9 Wide slide, 1920 by 1080 PNG"><img alt=""><span>${icon('download')} 16:9 Wide</span></a>
   <a data-format="1x1" aria-label="Download 1:1 Square slide, 1080 by 1080 PNG"><img alt=""><span>${icon('download')} 1:1 Square</span></a>
  </div>
 </section>
 ${nativeShare(target)?'<button type="button" id="sendLink">Share guest link</button>':''}`,'Copy link',()=>shareGuest(target,{copy:true,close:true}))
 $('.qr a').href=$('.qr img').src
 if($('#sendLink'))$('#sendLink').onclick=()=>shareGuest(target,{close:true})
 prepareSlides($('.slideGrid'),{url,title,qr})
}
