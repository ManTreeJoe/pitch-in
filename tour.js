// This walkthrough is entirely local. No real sheet or signup is created.
function tour(step=0,demo={spots:2,slug:'youth-potluck',item:'Lemonade'}){
 const stages=[
  ['Create a sheet','Hi, I’m Chip! Let’s plan a practice potluck. How many people should bring drinks?',`
    <h3>Youth Night Potluck</h3>
    <div class=between><label for=spots>Drinks · spots</label><select name=spots id=spots>${[1,2,3,4].map(n=>`<option ${demo.spots===n?'selected':''}>${n}</option>`).join('')}</select></div>`],
  ['Share your link','Open Share sheet, then Customize link. Try a name here. On a real sheet, you can text the link or show a QR code.',`
    <label>Practice link<span class=slugBox><span>pitchinlist.com/</span><input name=address value="${esc(demo.slug)}" required maxlength=48 pattern="[A-Za-z0-9]+(-[A-Za-z0-9]+)*" minlength=3 title="Use letters, numbers and single hyphens."></span></label>
    <small>This preview won’t reserve a name.</small>`],
  ['Try a guest sign-up','You’re a guest now. Pick a drink and grab a spot. Guests can sign up without an account.',`
    <div class=between><h3>Drinks</h3><b>${demo.spots} open</b></div>
    <label>What will you bring?<select name=item>${['Lemonade','Apple juice','Sparkling water'].map(item=>`<option ${demo.item===item?'selected':''}>${item}</option>`).join('')}</select></label>`],
  ['See who’s in','Nice work! Only the organizer can see the full list of names, edit entries, or remove them. Your practice run is complete.',`
    <div class=between><h3>Drinks</h3><b>1 of ${demo.spots} filled</b></div>
    <div class=bar style="margin:0"><div style="width:${100/demo.spots}%"></div></div>
    <div class=between><b>Chip (guest)</b><span>${esc(demo.item)}</span></div>`]
 ]
 const [title,words,example]=stages[step]
 const mascot=$('.mascotButton svg').outerHTML
 dlg.innerHTML=`<form class=tour data-step="${step}">
  <div class=between><span class=tag style="margin:0">Practice tour · ${step+1} of 4</span><button type=button class="bare link" onclick="dlg.close()">${step===3?'Finish':'Skip tour'}</button></div>
  <div class=tourProgress aria-hidden=true>${stages.map((_,i)=>i<=step?'<span class=filled></span>':'<span></span>').join('')}</div>
  <h2 tabindex=-1 id=tourTitle>${title}</h2>
  <div class=guide>${mascot}<p>${words}</p></div>
  <section class="pref stack">${example}</section>
  <div class=row>${step?'<button type=button id=previous>Back</button>':''}<button class="wide green">${['Next','Preview sign-up','Claim practice spot','Create a real sheet'][step]}</button></div>
 </form>`
 if(!dlg.open)dlg.showModal()
 const form=dlg.querySelector('form')
 if(step)$('#previous').onclick=()=>tour(step-1,demo)
 form.onsubmit=e=>{
  e.preventDefault()
  const f=new FormData(form)
  if(step===0)demo.spots=Number(f.get('spots'))
  if(step===1)demo.slug=f.get('address').toLowerCase()
  if(step===2)demo.item=f.get('item')
  if(step===3){dlg.close();createSheet();return}
  tour(step+1,demo)
 }
 $('#tourTitle').focus({preventScroll:true})
 dlg.scrollTop=0
}
