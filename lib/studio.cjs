const account=require('./access11.cjs')
const tenant=require('./workspace.cjs')
const factory=require('./factory.cjs')
const {createHash,createHmac,timingSafeEqual,randomBytes}=require('node:crypto')
const op=require('./operations.cjs')
const blob=require('@vercel/blob')
const {generateClientTokenFromReadWriteToken}=require('@vercel/blob/client')
const index='pg/v1/catalog.json'
const opts={access:'private',useCache:false}
const formats=['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','audio/mpeg','audio/wav','application/pdf']
const id=()=>randomBytes(16).toString('hex')
const digest=s=>createHash('sha256').update(s).digest('hex')
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&/^[a-f0-9]{64}$/.test(b)&&timingSafeEqual(Buffer.from(digest(a)),Buffer.from(b))
const need=(ok,code=400)=>{if(!ok)throw Object.assign(new Error('request'),{code})}
function title(s){need(typeof s==='string'&&s.trim().length>0&&s.length<=100);return s.trim()}
async function read(){
 const f=await blob.get(index,opts)
 if(!f)return {db:{clients:[],items:[]}}
 need(f.statusCode===200,503)
 return {db:await new Response(f.stream).json(),etag:f.blob.etag}
}
async function save(db,etag){
 need(etag!=='',503)
 await require('./conditional.cjs').write(index,JSON.stringify(db),etag)
}
const link=c=>createHmac('sha256',process.env.BLOB_READ_WRITE_TOKEN).update('pg-share-v1/'+c.id+'/'+c.rev).digest('hex')
const state=x=>({id:x.id,name:x.name,type:x.type,size:x.size})
function stats(db){
 const counts={clientes:db.clients.length,pendentes:0,aprovados:0,ajustes:0,enviando:0,bytes:0}
 for(const x of db.items){if(x.status!=="arquivados")counts[x.status]++;counts.bytes+=x.size}
 return counts
}
function view(db,admin,client){
 if(!admin)return {...(client.portfolio?.shared?{portfolio:factory.visible(client)}:{}),client:client.name,feedback:!!client.feedback,items:db.items.filter(x=>x.client===client.id&&x.status==='aprovados').map(x=>({...state(x),...op.detail(x)}))}
 return {mfa:!!db.studioOTP,counts:stats(db),clients:db.clients.map(c=>({id:c.id,name:c.name,feedback:!!c.feedback,revision:c.revision||0,access:account.access(c),staff:c.staff,tickets:c.tickets||[],operators:(c.operators||[]).map(({name,id,role,apps,rights})=>({name,id,role,apps,rights})),hasWorkspace:!!c.hasWorkspace,returns:c.returns,portfolio:c.portfolio,canRestore:!!c.previous,profile:c.profile,deals:c.deals||[],token:c.enabled?link(c):null})),items:db.items.map(x=>({...state(x),...op.detail(x),group:op.group(x),decisions:x.decisions||[],client:x.client,status:x.status,review:x.review,date:x.date}))}
}
async function handle(req,res){
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'none'; sandbox")
 need(req.method==='POST',405)
 need(process.env.PG_ADMIN_SHA256&&process.env.BLOB_READ_WRITE_TOKEN,503)
 const auth=req.headers.authorization||''
 const master=auth.startsWith('Bearer ')&&same(auth.slice(7),process.env.PG_ADMIN_SHA256)
 const b=req.body||{},a=b.action
 const share=/^Share ([a-f0-9]{32})\.([a-f0-9]{64})$/.exec(auth)
 const session=/^Session ([a-f0-9]{64})$/.exec(auth)
 const operator=/^Operator ([a-f0-9]{32})\.([a-f0-9]{32})\.([a-f0-9]{64})$/.exec(auth)
 if(['login11','activate11','setup11'].includes(a)){
  const {db,etag}=await read()
  return res.json(await account.login(db,b,()=>save(db,etag)))
 }
 need(master||session||operator||(share&&['list','file','feedback'].includes(a)),401)
 const {db,etag}=await read()
 if(['exportCatalog','checkCatalog','restoreCatalog'].includes(a)){
  need(master,403)
  return res.json(await require('./recovery.cjs').disaster(b,auth.slice(7),db,etag,save))
 }
 if(operator){
  need(['workspace','record','ticket','crm11','end11'].includes(a),403)
  const {c,user}=tenant.authenticate(db,operator)
  if(a==='end11'){
   if(user.email){user.devices=user.devices.filter(d=>d.digest!==digest(operator[3]));await save(db,etag)}
   return res.json({ok:true})
  }
  need(account.valid(c),403)
  if(a==='crm11'){
   const result=account.crm(c,user,b);await save(db,etag);return res.json(result)
  }
  if(a==='ticket'){
   const tickets=c.tickets??=[]
   need(tickets.length<60,413)
   need(!tickets.some(t=>t.user===user.id&&!t.answer&&t.body===title(b.body)),409)
   tickets.push({id:id(),body:title(b.body),user:user.id,name:user.name,at:new Date().toISOString()})
   c.revision=(c.revision||0)+1
   await save(db,etag)
   return res.json({ok:true})
  }
  return res.json({...await tenant.workspace(c,user,b),...(!b.after?{crm:account.crm(c,user),trial:c.trial}:{}),tickets:(c.tickets||[]).filter(t=>t.user===user.id)})
 }
 if(a==='pair'){
  need(master,401)
  need(typeof b.fingerprint==='string'&&/^[a-f0-9]{64}$/.test(b.fingerprint))
  db.session={hash:b.fingerprint,until:Date.now()+7200000}
  await save(db,etag)
  return res.json({paired:true})
 }
 const paired=!!(session&&db.session?.until>Date.now()&&same(session[1],db.session.hash))
 if(paired&&db.studioOTP&&!db.session.verified){
  const step=account.otp(db.studioOTP,String(req.headers['x-pg-code']||''),db.lastOTP)
  if(!step){db.session.fail=(db.session.fail||0)+1;if(db.session.fail>=6)delete db.session;await save(db,etag);need(false,401)}
  db.lastOTP=step;db.session.verified=true;await save(db,etag);return res.json(view(db,true))
 }
 const admin=master||!!(session&&db.session?.until>Date.now()&&same(session[1],db.session.hash))
 if(session)need(admin,401)
 if(a==='central9'){
  need(master,403)
  const apps=require('../public/products.js').map(([app])=>({app,total:0,abertos:0,atrasos:0}))
  const dia=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
  for(const co of db.clients.filter(x=>x.hasWorkspace)){
   const result=await tenant.workspace(co,{role:'consulta',apps:apps.map((_,i)=>i)},{action:'workspace'})
   for(const r of result.rows){
    const m=apps[r.app];m.total++
    if(r.actions.length&&!['Atendida','Recusada','Inspeção OK'].includes(r.status)){m.abertos++;if(r.date<dia)m.atrasos++}
   }
  }
  return res.json({schema:'pg.operacao.v1',dia,indicadores:apps})
 }
 if(a==='studioMfa11'){
  need(paired&&!db.studioOTP,403)
  if(!b.code){db.session.setup=account.newSecret();await save(db,etag);return res.json({secret:db.session.setup})}
  const step=db.session.setup&&account.otp(db.session.setup,b.code)
  need(step);db.studioOTP=db.session.setup;db.lastOTP=step;db.session.verified=true;delete db.session.setup;await save(db,etag);return res.json({ok:true})
 }
 if(a==='logout'&&admin){delete db.session;await save(db,etag);return res.json({ok:true})}
 const c=db.clients.find(c=>c.id===(admin?b.client:share[1]))
 if(!admin)need(c?.enabled&&timingSafeEqual(Buffer.from(link(c)),Buffer.from(share[2])),401)
 const x=db.items.find(x=>x.id===b.id)
 if(a==='list')return res.json(view(db,admin,c))
 if(a==='file'){
  need(x&&x.status!=='enviando'&&(admin||x.client===c.id&&x.status==='aprovados'),404)
  const file=await blob.get(x.path,opts);need(file?.statusCode===200,404)
  res.setHeader('Content-Type',x.type);res.setHeader('Content-Disposition','attachment')
  const {Readable}=require('node:stream')
  return require('node:stream/promises').pipeline(Readable.fromWeb(file.stream),res)
 }
 if(a==='feedback'){
  need(!admin,403)
  op.feedback(x,c,b)
  await save(db,etag)
  return res.json(view(db,false,c))
 }
 need(admin,403)
 if(['overview','backup','recover'].includes(a)){need(c?.hasWorkspace,404);return res.json(await tenant.workspace(c,null,b))}
 let result={}
 if(['invite11','reset11','disconnect11','trial11'].includes(a)){
  result=account.manage(c,b)
 }else if(a==='company11'){
  const name=title(b.name);need(!db.clients.some(x=>x.name.toLowerCase()===name.toLowerCase()),409)
  need(Array.isArray(b.apps)&&b.apps.length&&b.apps.length<=18&&b.apps.every(i=>Number.isInteger(i)&&i>=0&&i<18))
  const co={id:id(),name,rev:id(),enabled:false,pg11:true,hasWorkspace:true,storageKey:id()+id(),portfolio:{brand:name,color:'#126553',shared:false,apps:[...new Set(b.apps)].map(id=>({id,stage:'Piloto',note:'',due:''}))}}
  account.manage(co,{action:'trial11',revision:0,date:b.date})
  result=account.manage(co,{action:'invite11',revision:1,name:b.owner,email:b.email,profile:'proprietario',apps:b.apps})
  await tenant.workspace(co,null,{action:'overview'})
  db.clients.push(co);result.client=co.id
 }else if(a==='answerTicket'){
  need(c&&b.revision===(c.revision||0),409)
  const t=c.tickets?.find(x=>x.id===b.ticket);need(t&&!t.answer,409)
  t.answer=title(b.body);t.closed=new Date().toISOString();c.revision++
 }else if(['issue','revoke','staff','permissions'].includes(a)){result=tenant.manage(c,b);account.log(c,'Gestão de acesso • '+a)}else if(a==='followup'){factory.followup(c,b)}else if(['portfolio','restorePortfolio'].includes(a)){factory.configure(c,b)}else if(['quote','profile','event'].includes(a)){
  op.business(c,b)
 }else if(a==='client'){
  const name=title(b.name)
  need(!db.clients.some(c=>c.name.toLowerCase()===name.toLowerCase()),409)
  const client={id:id(),name,rev:id(),enabled:false}
  db.clients.push(client);result.client=client.id
 }else if(a==='link'){
  need(c&&typeof b.enabled==='boolean')
  c.enabled=b.enabled;c.feedback=b.enabled&&b.feedback===true;c.rev=id()
 }else if(a==='start'){
  need(c&&formats.includes(b.type)&&Number.isSafeInteger(b.size)&&b.size>0)
  need(b.size<=100000000&&stats(db).bytes+b.size<=500000000,413)
  const item={...op.nextVersion(db.items,c.id,b.parent),id:id(),name:title(b.name),client:c.id,status:'enviando',size:b.size,type:b.type,date:new Date().toISOString()}
  item.path='pg/assets/'+item.id
  db.items.push(item)
  result={id:item.id,path:item.path,token:await generateClientTokenFromReadWriteToken({pathname:item.path,allowedContentTypes:[item.type],maximumSizeInBytes:item.size,validUntil:Date.now()+900000,allowOverwrite:false,addRandomSuffix:false})}
 }else if(a==='finish'){
  need(x&&x.status==='enviando',409)
  const h=await blob.head(x.path)
  need(h.pathname===x.path&&h.size===x.size&&h.contentType===x.type,422)
  x.status='pendentes'
 }else if(a==='review'){
  need(x&&x.status!=='enviando'&&['pendentes','aprovados','ajustes'].includes(b.status))
  need(x.status===b.previous,409)
  if(b.status==='aprovados'){
   need(b.confirm===true&&x.status!=='aprovados')
   op.release(db.items,x)
  }
  x.status=b.status;x.review=String(b.review||'').trim().slice(0,400);x.date=new Date().toISOString()
 }else if(a==='cancel'){
  need(x?.status==='enviando')
  db.items=db.items.filter(y=>y!==x)
 }else if(a==='removeClient'){
  need(c&&!c.hasWorkspace&&!c.enabled&&!c.returns?.length&&!c.portfolio?.apps.length&&!c.deals?.length&&!db.items.some(i=>i.client===c.id),409)
  db.clients=db.clients.filter(y=>y!==c)
 }else if(a==='remove'){
  need(x&&x.status!=='aprovados'&&!x.decisions?.length&&!db.items.some(y=>op.group(y)===op.group(x)&&op.version(y)>op.version(x))&&b.confirm===x.id,409)
  db.items=db.items.filter(y=>y!==x)
 }else need(false)
 await save(db,etag)
 if(a==='remove'||a==='cancel')await blob.del(x.path)
 return res.json({...result,...view(db,true)})
}
module.exports=async(req,res)=>{
 try{await handle(req,res)}catch(e){
  if(res.headersSent)return res.end()
  let status=Number.isInteger(e.code)?e.code:/Precondition|Conflict|already exists/i.test(e.name+e.message)?409:503
  res.status(status).json({...(status===409?{reason:e.code===409?'revision':/precondition/i.test(e.name+e.message)?'storage-version':'storage-conflict'}:{}),error:status===401?'Acesso inválido ou revogado.':status===409?'Conflito. Atualize a lista e confira o estado.':status===413?'Limite de armazenamento atingido.':status===503?'Serviço temporariamente indisponível.':'Confira os campos e o estado da peça.'})
 }
}
module.exports.view=view
module.exports.stats=stats
