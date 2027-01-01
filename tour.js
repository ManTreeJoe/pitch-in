// Page forms share the same validation and spam checks in the editor and list.
function bindPageForm(form,save){
 const error=document.createElement('p')
 error.className='formError'
 error.setAttribute('role','alert')
 error.hidden=true
 form.querySelector('[type=submit]').before(error)
 form.onsubmit=async e=>{
  e.preventDefault()
  const button=form.querySelector('[type=submit]')
  if(button.disabled)return
  error.hidden=true
  button.disabled=true
  try{await save(new FormData(form))}
  catch(e){
   error.textContent=e.message
   error.hidden=false
   error.scrollIntoView({block:'nearest'})
  }
  finally{button.disabled=false}
 }
}
const checks='<label class=trap aria-hidden=true>Website<input name=website autocomplete=off tabindex=-1></label><div id=check></div>'
function editorForm(mode,title,fields,submit,save){
 const practice=mode==='tour'
 const back=['edit','duplicate'].includes(mode)?'/#'+sheet.id:accountInfo.username||accountInfo.legacy?'/#sheets':'/'
 $('nav .row').innerHTML=practice?'<a href="/">Exit tour</a>':'<button onclick="home()">All sheets</button>'
 main.innerHTML=`<div class=editor>
  <div class=between><h1>${title}</h1>${practice?'<b class=tag>Practice</b>':'<a href="'+back+'">Cancel</a>'}</div>
  <form id=sheetForm>${fields}
   <div class=saveSheet>${checks}<button type=submit class="green wide">${submit}</button></div>
  </form></div>`
 $('.spotFields').append($('.saveSheet'))
 bindPageForm($('#sheetForm'),save)
}
function signupForm(button,title,fields,submit,save){
 const target=button.closest('.slot')||button.parentElement
 const existing=$('#signup')
 if(existing?.parentElement===target){
  existing.scrollIntoView({block:'nearest'})
  return
 }
 existing?.remove()
 target.insertAdjacentHTML('beforeend',`<form class="pref stack" id=signup>
  <div class=between><h3>${esc(title)}</h3><button type=button class=bare aria-label=Cancel>${icon('x')}</button></div>
  ${fields.replace(' autofocus','')}${checks}<button type=submit class=green>${submit}</button></form>`)
 const form=$('#signup')
 bindPageForm(form,save)
 form.querySelector('button').onclick=()=>{
  form.remove()
  if(sheet.id==='sampleTour')guideList(sheet)
  else button.focus()
 }
 if(sheet.id==='sampleTour'){
  form.elements.person.value='Clip'
  coach(form,2,form.elements.item
   ? 'Try adding something new, like a bag of ice. Tap Add item to put it on the list.'
   : 'Try a nickname and add a detail, like a flavor or quantity. Tap Sign up to see the count change.')
 }else{
  form.querySelector('input').focus({preventScroll:true})
  form.scrollIntoView({block:'nearest'})
 }
}
function tour(){location.hash='tour'}
function coach(target,pose,words,next,action){
 const old=$('.guide .mascot')?.getBoundingClientRect()
 $('.coach')?.remove()
 $('.guided')?.classList.remove('guided')
 const tip=document.createElement('aside')
 tip.className='coach'
 tip.dataset.step=pose
 tip.innerHTML=`<div class=guide><div class=bubble><p>${esc(words)}</p>${next?'<button class=green type=button>'+next+'</button>':''}</div></div>`
 tip.querySelector('.guide').prepend($('#mascotArt').content.cloneNode(true))
 if(action)tip.querySelector('button').onclick=action
 target.before(tip)
 target.classList.add('guided')
 tip.setAttribute('aria-label',words)
 tip.tabIndex=-1
 tip.focus({preventScroll:true})
 const art=tip.querySelector('svg')
 const top=tip.getBoundingClientRect().top
 if(top<0||top+tip.offsetHeight+Math.min(target.offsetHeight,280)>innerHeight)window.scrollBy(0,top-24)
 if(matchMedia('(prefers-reduced-motion: no-preference)').matches&&old){
  const pos=art.getBoundingClientRect()
  art.animate([{transform:`translate(${old.left-pos.left}px,${old.top-pos.top}px) rotate(-12deg)`},{transform:'translateY(-16px) rotate(9deg)'},{transform:'none'}],{duration:540,easing:'ease-out'})
 }
}
function guideEditor(){
 const f=$('#sheetForm').elements
 const date=new Date()
 date.setDate(date.getDate()+7)
 f.title.value='Youth Night Potluck'
 f.date.value=iso(date)
 f.time.value='18:00'
 f.place.value='Fellowship Hall'
 addRow({label:'Drinks',max:2})
 addRow({label:'Dessert',max:3})
 coach($('.eventFields'),0,'Hi, I’m Clip! I filled in a practice potluck. Try changing the name or date. Nothing here goes live.', 'Set up spots',()=>{
  coach($('.openOption'),1,'Turn on Open list to let guests bring their own ideas. You can still ask for specific items.', 'Show me the items',()=>{
   coach($('.slotHead'),2,'Set how many people can claim each item. Try adding a row, then create your practice sheet.')
  })
 })
}
function practiceList(f,slots){
 sheet={id:'sampleTour',tourStage:'share',admin:false,title:f.get('title'),kind:+f.get('kind'),date:f.get('date'),time:f.get('time'),place:f.get('place'),notes:f.get('notes'),openList:f.has('openList'),slots:slots.map(s=>({...s,people:[]}))}
 window.scrollTo(0,0)
 details()
}
function guideList(s){
 if(s.tourStage==='share'){
  coach($('.detail>.between'),1,'Here’s your list! Tap Share sheet to try a guest link. Keep the private admin link for yourself.')
 }else if(s.tourStage==='guest'){
  const prompt=s.slots.length?'Pick an open spot'+(s.openList?' or add your own item':''):'Tap Add my own item to start the list'
  coach(s.openList?$('.detail .box button').parentElement:$('.slot'),0,'Now you’re a guest. '+prompt+'. No login needed.')
 }else{
  const row=document.querySelectorAll('.slot')[s.lastSpot]||$('.detail .box')
  const prompt=s.closed?'Sign-ups are closed. Reopen them whenever you’re ready.':
   s.slots.some(slot=>slot.people.length)?'You’re back in the organizer view. Try editing an entry or closing sign-ups.':'The entry is gone. You can add another or start a real sheet.'
  coach(row,3,prompt,'Make a real sheet',()=>createSheet())
 }
}
function practiceShare(){
 const bar=$('.detail>.between')
 bar.innerHTML='<b>Practice sheet</b>'
 bar.insertAdjacentHTML('afterend',`<form class="box stack" id=tryLink>
  <label>Practice guest link<span class=slugBox><span>pitchinlist.com/</span><input name=slug required minlength=3 maxlength=48 pattern="[A-Za-z0-9]+(-[A-Za-z0-9]+)*" value="youth-potluck"></span></label>
  <button type=submit class=green>Open as a guest</button></form>`)
 coach($('#tryLink'),1,'On a live sheet, tap Share or Copy link to invite guests. Use Link & QR to customize it. Try a name here without reserving it.')
 bindPageForm($('#tryLink'),()=>{
  sheet.tourStage='guest'
  details()
 })
}
