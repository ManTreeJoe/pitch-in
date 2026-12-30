let accountInfo={},viewId=0
async function accountRequest(body){
 const result=await fetch('/account',{method:body?'POST':'GET',headers:{'x-device':key},body:body?JSON.stringify(body):undefined})
 if(!result.headers.get('content-type')?.includes('json'))throw Error('Could not reach the account service.')
 const data=await result.json()
 if(!result.ok)throw Error(data)
 return data
}
function login(register=false,create=false){
 const title=register?'Create organizer account':'Organizer log in'
 modal(title,`<label>Username<input name=username autocomplete=username required autofocus minlength=3 maxlength=32 pattern="[a-zA-Z0-9_\\-]{3,32}" title="3–32 letters, numbers, underscores or hyphens"></label>
 <label>Password<input type=password name=password autocomplete="${register?'new':'current'}-password" required minlength=12 maxlength=128></label>
 ${register?'<small>Use at least 12 characters. Save your password somewhere safe. There’s no email reset.</small><label>Confirm password<input type=password name=confirm autocomplete=new-password required></label>':''}
 <button type=button class="bare link" onclick="login(${!register},${create})">${register?'Already an organizer? Log in':'New organizer? Create an account'}</button>`,
 register?'Create account':'Log in',async f=>{
 const username=f.get('username'),password=f.get('password')
 if(register&&password!==f.get('confirm'))throw Error('Passwords don’t match.')
 await accountRequest({username,password,action:register?'register':'login'})
 accountInfo=await accountRequest()
 if(!accountInfo.username)throw Error('Enable cookies to stay signed in.')
 dlg.close()
 if(create){navigation(!location.hash);createSheet()}else home()
 })
}
async function logout(){
 try{await accountRequest({action:'logout'});accountInfo={};main.replaceChildren();location.hash='';render()}catch(e){say(e.message)}
}
function claim(){
 modal('Link existing sheets?',`<p>Move all sheets managed by this browser before accounts were available into <b>${esc(accountInfo.username)}</b>. Only this account will be able to manage them. On a shared device, make sure all those sheets are yours.</p>`,'Link sheets',async()=>{
 await accountRequest({action:'claim'});dlg.close();home()
 })
}
function navigation(landing){
 const signed=accountInfo.username
 $('nav .row').innerHTML=(landing?
 '<button class="bare exampleNav" onclick="location.hash=\'sample0\'">Example</button>':
 '<button class="bare personal" onclick="home(2)">My sign-ups</button>')+
 (signed?'<button class=bare onclick="logout()">Log out</button>':'<button class=bare onclick="login()">Log in</button>')+
 (landing?(signed||accountInfo.legacy?'<button class=green onclick="home()">My sheets</button>':'<button class=green onclick="login(true)">Get started</button>'):'<button class=green onclick="createSheet()">New sheet</button>')
}
function home(n=0){
 tab=n
 const dest=n===2?'#mine':'#sheets'
 if(location.hash===dest)render();else location.hash=dest
}
