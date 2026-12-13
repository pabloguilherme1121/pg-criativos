const crypto=require('node:crypto'),{promisify}=require('node:util'),OTP=require('otpauth')
const {check,txt,allowed}=require('./workflows.cjs')
const hash=x=>crypto.createHash('sha256').update(x).digest('hex')
const token=(n=32)=>crypto.randomBytes(n).toString('hex')
const mode={proprietario:'both',gerente:'both',vendedor:'create',atendente:'update'}
const clean=x=>String(x||'').trim().toLowerCase()
const day=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
const valid=c=>!c.trial||c.trial>=day()
function log(c,what,by='Estúdio'){
 c.audit=[{what,by,at:new Date().toISOString()},...c.audit||[]].slice(0,100)
}
function access(c){
 return {trial:c.trial,pg11:!!c.pg11,audit:c.audit||[],accounts:(c.operators||[]).filter(u=>u.email).map(u=>({id:u.id,name:u.name,email:u.email,profile:u.profile,active:!!u.password,devices:(u.devices||[]).filter(d=>d.until>Date.now()).map(({id,label,until})=>({id,label,until}))}))}
}
function invite(c,u){
 const code=token()
 u.invite={digest:hash(code),until:Date.now()+86400000}
 u.devices=[];delete u.password;delete u.salt;delete u.mfa;delete u.lock;u.fail=0
 log(c,'Convite ou recuperação • '+u.name)
 return {invite:c.id+'.'+u.id+'.'+code}
}
function manage(c,b){
 check(c,404);check((c.revision||0)===b.revision,409)
 let result={}
 const users=c.operators??=[]
 const u=users.find(x=>x.id===b.user&&x.email)
 if(b.action==='invite11'){
  const email=clean(b.email),name=txt(b.name,60)
  check(email.length<=160&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)&&Object.hasOwn(mode,b.profile))
  check(users.length<30&&!users.some(x=>x.email===email||clean(x.name)===clean(name)),409)
  const apps=allowed(c).filter(i=>b.apps?.includes(i))
  check(apps.length&&Array.isArray(b.apps)&&apps.length===b.apps.length)
  const account={name,email,apps,role:'edicao',profile:b.profile,id:token(16),rights:Object.fromEntries(apps.map(i=>[i,mode[b.profile]]))}
  users.push(account);c.hasWorkspace=true;c.storageKey??=token();result=invite(c,account)
 }else if(b.action==='trial11'){
  const date=b.date
  check(date===''||(/^20\d\d-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date))
  c.trial=date;log(c,date?'Teste até '+date:'Prazo de teste removido')
 }else{
  check(u,404)
  if(b.action==='reset11')result=invite(c,u)
  else{
   check(b.action==='disconnect11'&&u.devices.some(d=>d.id===b.device))
   u.devices=u.devices.filter(x=>x.id!==b.device);log(c,'Sessão encerrada • '+u.name)
  }
 }
 c.revision=(c.revision||0)+1
 return result
}
const derive=(p,s)=>promisify(crypto.scrypt)(p,s,64,{N:32768,r:8,p:3,maxmem:67108864})
function totp(secret,label){return new OTP.TOTP({issuer:'PG Fábrica',label,secret})}
const newSecret=()=>new OTP.Secret({size:20}).base32
function otp(secret,code,last){
 const counter=Math.floor(Date.now()/30000)
 return /^\d{6}$/.test(code)&&counter>(last||0)&&totp(secret,'PG').validate({token:code,window:0})===0?counter:0
}
async function login(db,b,save){
 const activation=b.action==='activate11'||b.action==='setup11'
 const [cid,uid,code]=String(b.invite||'').split('.')
 const c=db.clients.find(x=>x.id===(activation?cid:b.company))
 const email=clean(b.email)
 check(email&&email.length<=160,401)
 const u=c?.operators?.find(x=>x.email&&x.email===email&&(!activation||x.id===uid))
 if(activation){
  check(code&&u&&u.invite?.until>Date.now()&&u.invite.digest===hash(code||''),401)
  if(b.action==='setup11'){
   if(!['proprietario','gerente'].includes(u.profile))return {mfa:false}
   u.invite.secret??=newSecret();await save()
   return {mfa:true,secret:u.invite.secret}
  }
 }
 check(typeof b.password==='string'&&b.password.length>=12&&b.password.length<=128)
 const now=Date.now()
 check(!u?.lock||u.lock<=now,429)
 const salt=activation?token(16):u?.salt||'missing'
 const digest=await derive(b.password,salt)
 const secret=activation?u?.invite?.secret:u?.mfa
 const step=secret?otp(secret,String(b.otp||''),activation?0:u.lastStep):0
 if(!u||(!activation&&(!u.password||!crypto.timingSafeEqual(digest,Buffer.from(u.password,'hex'))))||
   (['gerente','proprietario'].includes(u.profile)&&!step)){
  if(u){u.fail=(u.fail||0)+1;if(u.fail>=5){u.lock=now+300000;u.fail=0};await save()}
  check(false,401)
 }
 check(valid(c),403)
 if(activation){
  u.password=digest.toString('hex');u.salt=salt;u.mfa=secret;delete u.invite;u.devices=[]
 }
 u.lastStep=step;u.fail=0;u.lock=0
 const raw=token(),d={id:token(16),digest:hash(raw),label:txt(b.device||'Navegador',80),until:now+7200000}
 u.devices=[d,...(u.devices||[]).filter(x=>x.until>now)].slice(0,6)
 log(c,activation?'Conta ativada':'Entrada',u.name)
 await save()
 return {key:[c.id,u.id,raw].join('.')}
}
function crm(c,user,b){
 const rights=allowed(c).filter(i=>(user.apps||[3,6,4,8,15,5,14,11,10,9]).includes(i))
 const key=Buffer.from(c.storageKey,'hex'),aad=Buffer.from('crm11/'+c.id)
 let rows=[]
 if(c.crm){
  const buf=Buffer.from(c.crm,'base64'),cipher=crypto.createDecipheriv('aes-256-gcm',key,buf.subarray(0,12))
  cipher.setAAD(aad);cipher.setAuthTag(buf.subarray(12,28))
  rows=JSON.parse(Buffer.concat([cipher.update(buf.subarray(28)),cipher.final()]).toString())
 }
 if(b){
  check(user.role==='edicao'&&b.version===(c.crmVersion||0),409)
  const prev=b.id?rows.find(r=>r.id===b.id):null
  const authorized=(i,op)=>rights.includes(i)&&(!user.rights||['both',op].includes(user.rights[i]))
  if(b.id)check(prev&&prev.apps.every(i=>authorized(i,'update')),403)
  const apps=[...new Set(b.apps||[])]
  check(apps.length>0&&apps.every(i=>authorized(i,prev?'update':'create')),403)
  check(['Novo','Contato','Proposta','Cliente','Perdido'].includes(b.stage))
  check(!b.date||(/^20\d\d-\d\d-\d\d$/.test(b.date)&&Number.isFinite(Date.parse(b.date))&&new Date(b.date).toISOString().slice(0,10)===b.date))
  const row={id:prev?.id||token(16),name:txt(b.name,80),contact:txt(b.contact,100),stage:b.stage,date:b.date||'',apps,history:[{at:new Date().toISOString(),by:user.name,stage:b.stage,note:txt(b.note,200)},...prev?.history||[]].slice(0,20)}
  rows=[row,...rows.filter(x=>x.id!==row.id)]
  const raw=Buffer.from(JSON.stringify(rows));check(raw.length<=300000,413)
  const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(aad)
  const bytes=Buffer.concat([cipher.update(raw),cipher.final()])
  c.crm=Buffer.concat([iv,cipher.getAuthTag(),bytes]).toString('base64');c.crmVersion=(c.crmVersion||0)+1
  log(c,prev?'CRM atualizado':'Cadastro CRM',user.name)
 }
 return {version:c.crmVersion||0,rows:rows.filter(r=>r.apps.some(i=>rights.includes(i))).map(r=>({...r,apps:r.apps.filter(i=>rights.includes(i)),editable:r.apps.every(i=>rights.includes(i)&&user.role==='edicao'&&(!user.rights||['both','update'].includes(user.rights[i])))}))}
}
module.exports={manage,login,valid,log,access,crm,otp,newSecret}
