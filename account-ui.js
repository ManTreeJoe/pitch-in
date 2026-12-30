let accountInfo={},viewId=0
async function accountRequest(body){
 await protect(body)
 const result=await fetch('/account',{method:body?'POST':'GET',headers:{'x-device':key},body:body?JSON.stringify(body):undefined})
 if(!result.headers.get('content-type')?.includes('json'))throw Error('Could not reach the account service.')
 const data=await result.json()
 if(!result.ok)throw Error(data)
 return data
}
function login(register=false,create=false){
 const title=register?'Create organizer account':'Organizer log in'
 const email=register&&accountInfo.mail
 modal(title,`<label>${register?'Username':'Username or verified email'}<input name=username autocomplete=username required autofocus minlength=3 maxlength="${register?32:254}" autocapitalize=none></label>
 ${email?emailFields:''}
 <label>Password<input type=password name=password autocomplete="${register?'new':'current'}-password" required minlength=12 maxlength=128></label>
 ${register?'<small>Use 12 or more characters. Save a recovery code in Account settings.</small><label>Confirm password<input type=password name=confirm autocomplete=new-password required></label>':'<button type=button class="bare link" onclick="recover()">Forgot password?</button>'}
 <button type=button class="bare link" onclick="login(${!register},${create})">${register?'Already an organizer? Log in':'New organizer? Create an account'}</button>`,
 register?'Create account':'Log in',async f=>{
 const username=f.get('username'),password=f.get('password')
 if(register&&password!==f.get('confirm'))throw Error('Passwords don’t match.')
 await accountRequest({username,password,email:f.get('email'),code:f.get('code'),action:register?'register':'login'})
 accountInfo=await accountRequest()
 if(!accountInfo.username)throw Error('Enable cookies to stay signed in.')
 dlg.close()
 if(create){navigation(!location.hash);createSheet()}else home()
 })
}
async function logout(){
 try{forgetPrivateAccess();await accountRequest({action:'logout'});accountInfo={};main.replaceChildren();location.replace('/')}catch(e){say(e.message)}
}
function claim(){
 modal('Link existing sheets?',`<p>Move all sheets created without an account in this browser into <b>${esc(accountInfo.username)}</b>. Existing private links will still work until you revoke them. On a shared device, make sure all those sheets are yours.</p>`,'Link sheets',async()=>{
 await accountRequest({action:'claim'});dlg.close();home()
 })
}
function navigation(landing){
 const signed=accountInfo.username
 $('nav .row').innerHTML=(landing?
 '<button class="bare exampleNav" onclick="location.hash=\'sample0\'">Example</button>':
 '<button class="bare personal" onclick="home(2)">My sign-ups</button>')+
 (signed?'<button class=bare onclick="settings()">Account</button>':'<button class=bare onclick="login()">Log in</button>')+
 (landing?(signed||accountInfo.legacy?'<button class=green onclick="home()">My sheets</button>':'<button class=green onclick="createSheet()">Get started</button>'):'<button class=green onclick="createSheet()">New sheet</button>')
}
function home(n=0){
 tab=n
 const dest=n===2?'#mine':'#sheets'
 if(location.hash===dest)render();else location.hash=dest
}
