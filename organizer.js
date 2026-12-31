// Save only links deliberately opened in this tab. Owner sessions use the
// account or original browser, never a persisted copy of a newly issued link.
let privateAccess=JSON.parse(sessionStorage.getItem('pitchAccess')||'null')
let pendingLink
function forgetPrivateAccess(){
 privateAccess=null
 sessionStorage.removeItem('pitchAccess')
}
function openPrivateLink(){
 const match=location.hash.match(/^#admin\/([a-z0-9]{16})\/([a-f0-9]{48})$/)
 if(!match)return false
 history.replaceState(null,'','/'+match[1])
 forgetPrivateAccess()
 privateAccess={code:match[1],token:match[2]}
 return true
}
function hasAccessFor(id){
 return !!(privateAccess&&id&&[privateAccess.code,privateAccess.id,privateAccess.slug].includes(id))
}
function endAccess(){
 forgetPrivateAccess()
 dlg.close()
 sheet=null
 main.textContent=''
 render()
}
function presentLink(fragment,created){
 const url=location.origin+'/'+fragment
 modal(created?'Your sheet is ready!':'New private admin link',`
 <section class="pref stack">
 <div class="row saveReminder"><!--MASCOT--><h3>Save your private link</h3></div>
 <p>Anyone with this link can see names, edit sign-ups and delete this sheet. Keep it out of the group chat.</p>
 <input aria-label="Private admin link" readonly autocomplete=off onclick="this.select()" value="${esc(url)}">
 <button type=button class=green id=copyAdmin>Copy private admin link</button>
 <small id=copyStatus role=status>This link is shown only once. Save it in a password manager.</small>
 </section>
 <p>${accountInfo.username?'Your account also keeps this sheet in My sheets.':'This browser remembers your sheet. If you clear its data, you’ll need your private link to manage it.'}</p>
 <button type=button class=soft id=sharePublic>Share guest link</button>`,
 'Done',()=>dlg.close())
 const input=dlg.querySelector('input[readonly]')
 $('#copyAdmin').onclick=async()=>{
  const status=$('#copyStatus')
  try{await navigator.clipboard.writeText(url);status.textContent='Private link copied. Save it somewhere safe.'}
  catch{input.select();status.textContent='Select and copy this private link manually.'}
 }
 $('#sharePublic').onclick=share
 // Clear the one-time credential when the dialog is dismissed.
 const form=dlg.querySelector('form')
 dlg.addEventListener('close',()=>{if(form===dlg.querySelector('form')&&!dlg.open)form.remove()},{once:true})
}
function privateSettings(){
 const target=sheet
 if(!target?.owner)return
 const active=target.hasAdminLink
 modal('Private admin link',`
 <p>${active?'A private link is active. Replacing or disabling it cuts off access through the old link, including on other devices.':'Create a private link to manage this sheet on another device without signing in.'}</p>
 <small>Your guest link and QR code stay the same. You keep access ${accountInfo.username?'through your account':'in this browser'}.</small>
 ${active?'<button type=button class=danger id=disableAdmin>Disable private link</button>':''}`,
 active?'Replace private link':'Create private link',()=>update('replaceAdminLink'))
 async function update(action){
  const data=await api(target.id,{action,rev:target.rev})
  if(sheet?.id!==target.id)return
  if(data.adminLink)pendingLink={id:target.id,fragment:data.adminLink}
  await render()
  if(!data.adminLink)say('Private link disabled.')
 }
 if(active)$('#disableAdmin').onclick=async e=>{
  e.currentTarget.disabled=true
  try{await update('revokeAdminLink')}catch(error){say(error.message);if($('#disableAdmin'))$('#disableAdmin').disabled=false}
 }
}
