const {randomBytes,createHash,timingSafeEqual,createCipheriv,createDecipheriv}=require('node:crypto')
const blob=require('@vercel/blob')
const {check,txt,allowed,apply,choices}=require('./workflows.cjs')
const random=()=>randomBytes(16).toString('hex')
const hash=s=>createHash('sha256').update(s).digest()

const limit=3200000
function manage(c,b){
 check(c,404);check((c.revision||0)===b.revision,409)
 const users=c.operators??=[]
 if(b.action==='staff'){
  const name=txt(b.name,80).toLowerCase()
  const roster=c.staff??=[]
  const existing=roster.find(x=>x.name===name)
  if(existing){check(typeof b.enabled==='boolean');existing.enabled=b.enabled}
  else{check(roster.length<100);roster.push({id:random(),name,enabled:true})}
  c.revision=(c.revision||0)+1
  return {}
 }
 function scope(){
  const list=b.apps??allowed(c)
  check(Array.isArray(list)&&list.length<=18&&list.every(i=>allowed(c).includes(i)))
  return [...new Set(list)]
 }
 function rights(){
  if(b.rights===undefined)return undefined
  check(b.rights&&typeof b.rights==='object'&&!Array.isArray(b.rights))
  return Object.fromEntries(scope().map(i=>{
   const mode=b.rights[i]
   check(['read','create','update','both'].includes(mode))
   return [i,mode]
  }))
 }
 let result={}
 if(b.action==='issue'){
  const name=txt(b.name,60)
  check(['consulta','edicao'].includes(b.role))
  check(users.length<30&&!users.some(u=>u.name.toLowerCase()===name.toLowerCase()),409)
  const id=random(),secret=random()+random()
  users.push({name,id,rights:rights(),apps:scope(),role:b.role,digest:hash(secret).toString('hex')})
  c.hasWorkspace=true; c.storageKey??=random()+random()
  result.key=[c.id,id,secret].join('.')
 }else if(b.action==='permissions'){
  const u=users.find(x=>x.id===b.user);check(u,404)
  check(['consulta','edicao'].includes(b.role))
  const modes=rights();check(!u.rights||modes);u.apps=scope();u.role=b.role;u.rights=modes
 }else{
  check(users.some(u=>u.id===b.user),404)
  c.operators=users.filter(u=>u.id!==b.user)
 }
 c.revision=(c.revision||0)+1
 return result
}
function authenticate(db,match){
 const c=db.clients.find(x=>x.id===match[1]),user=c?.operators?.find(x=>x.id===match[2])
 const candidate=hash(match[3])
 check(user&&(user.email?user.devices?.some(d=>d.until>Date.now()&&timingSafeEqual(candidate,Buffer.from(d.digest,'hex'))):timingSafeEqual(candidate,Buffer.from(user.digest,'hex'))),401)
 return {c,user}
}
function open(id,raw){
 const {DatabaseSync}=require('node:sqlite')
 const db=new DatabaseSync(':memory:')
 try{
  if(raw){
   db.deserialize(Buffer.from(raw,'base64'))
   check(db.prepare('SELECT company FROM tenant').get()?.company===id,403)
   check(db.prepare('PRAGMA quick_check').get().quick_check==='ok',409)
  }else{
   db.exec('CREATE TABLE tenant(company TEXT PRIMARY KEY);CREATE TABLE records(id TEXT PRIMARY KEY,app INTEGER NOT NULL,payload TEXT NOT NULL)')
   db.prepare('INSERT INTO tenant VALUES (?)').run(id)
  }

  return db
 }catch(e){db.close();throw e}
}
function storageKey(c){
 check(/^[0-9a-f]{64}$/.test(c.storageKey),503)
 return Buffer.from(c.storageKey,'hex')
}
function snap(c,db,compact=false){
 const iv=randomBytes(12)
 const cipher=createCipheriv('aes-256-gcm',storageKey(c),iv)
 cipher.setAAD(Buffer.from('pg5/'+c.id))
 const image=db.serialize()
 check(image.length<=limit*0.75,413)
 const source=compact?require('node:zlib').deflateRawSync(image,{level:1}):image
 const data=Buffer.concat([cipher.update(source),cipher.final()]).toString('base64')
 check(data.length<=limit,413)
 return {...(compact?{codec:"deflate",size:image.length}:{}),data,tag:cipher.getAuthTag().toString('hex'),iv:iv.toString('hex')}
}
function verify(c,s){
 check(s&&typeof s.data==='string'&&s.data.length<=limit&&/^[0-9a-f]{32}$/.test(s.tag)&&/^[0-9a-f]{24}$/.test(s.iv))
 const cipher=createDecipheriv('aes-256-gcm',storageKey(c),Buffer.from(s.iv,'hex'))
 cipher.setAAD(Buffer.from('pg5/'+c.id))
 cipher.setAuthTag(Buffer.from(s.tag,'hex'))
 try{
  const raw=Buffer.concat([cipher.update(Buffer.from(s.data,'base64')),cipher.final()])
  return (s.codec==='deflate'?require('node:zlib').inflateRawSync(raw,{maxOutputLength:2400000}):raw).toString('base64')
 }
 catch{check(false)}
}
async function workspace(c,user,b){
 check(c&&/^[a-f0-9]{32}$/.test(c.id),404)
 if(c.pg11||process.env.PG9_TENANTS?.split(',').includes(c.id)){
  return require('./postgres.cjs').run(c,user,b)
 }
 const key='pg/v5/'+c.id+'/workspace.json'
 const obj=await blob.get(key,{access:'private',useCache:false})
 check(!obj||obj.statusCode===200,503)
 const state=obj?await new Response(obj.stream).json():{revision:0}
 if(obj)check(state.current&&obj.blob?.etag,503)
 const apps=allowed(c).filter(i=>!user||user.apps?.includes(i)||(!user.apps&&[3,6,4,8,15,5,14,11,10,9].includes(i))),admin=!user
 const rows=(db,app)=>db.prepare('SELECT payload FROM records WHERE app=?').all(app).map(x=>JSON.parse(x.payload))
 const output=db=>admin?{revision:state.revision,previous:!!state.previous,updated:state.updated,count:db.prepare('SELECT count(*) AS n FROM records').get().n}:{
  used:Math.ceil((state.current?.size*4/3||state.current?.data.length||0)*100/limit),revision:state.revision,logo:c.portfolio?.logo,brand:c.portfolio?.brand||c.name,color:c.portfolio?.color,rights:user.rights,role:user.role,operator:user.name,apps,staff:apps.some(i=>[4,5,9].includes(i))?(c.staff||[]).filter(x=>x.enabled).map(x=>x.name):[],roster:!!c.staff?.length,
  rows:db.prepare('SELECT app,payload FROM records').all().filter(x=>apps.includes(x.app)).map(x=>JSON.parse(x.payload)).map(r=>({...r,actions:choices(r)}))
 }
 if(b.action==='recover')check(admin&&b.revision===state.revision,409)
 const restoring=b.action==='recover'
 const source=restoring?(b.previous===true?state.previous:b.snapshot):state.current
 const db=open(c.id,restoring||source?verify(c,source):null)
 try{
  if(b.action==='backup'){check(admin,403);return {...output(db),snapshot:snap(c,db)}}
  if(['overview','workspace'].includes(b.action))return output(db)
  if(!restoring){
   check(b.action==='record'&&user?.role==='edicao'&&apps.includes(b.app),403)
   check(state.revision===b.revision,409)
   check(b.data&&typeof b.data==='object')
   if(user.rights)check(['both',b.data.id?'update':'create'].includes(user.rights[b.app]),403)
   const shared=[4,5,9].includes(b.app)&&(!b.data.id||b.data.step==='Remarcar')
   if(shared&&c.staff?.length)check(c.staff.some(x=>x.enabled&&x.name===txt(b.data.worker).toLowerCase()))
   const active=rows(db,b.app)
   if(shared)for(const other of [4,5,9])if(other!==b.app)active.push(...rows(db,other).map(x=>({...x,ref:''})))
   const r=apply(b.app,b.data,active,user)
   db.prepare('INSERT OR REPLACE INTO records VALUES(?,?,?)').run(r.id,r.app,JSON.stringify(r))
  }
  state.previous=state.current||null
  state.current=snap(c,db,true)
  state.revision++;state.updated=new Date().toISOString()
  await require('./conditional.cjs').write(key,JSON.stringify(state),obj?.blob.etag)
  return output(db)
 }finally{db.close()}
}
module.exports={manage,authenticate,workspace,open,snap,verify}
