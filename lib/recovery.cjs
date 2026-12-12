const {randomBytes,hkdfSync,createCipheriv,createDecipheriv}=require('node:crypto')
const {check}=require('./workflows.cjs')
const key=(master,salt)=>hkdfSync('sha256',master,salt,'pg/catalog-backup/1',32)
function exportCatalog(db,master){
 const {session,...rest}=db
 const salt=randomBytes(32),iv=randomBytes(12)
 const cipher=createCipheriv('aes-256-gcm',key(master,salt),iv)
 const bytes=Buffer.from(JSON.stringify({catalog:rest,created:new Date().toISOString()}))
 check(bytes.length<2600000,413)
 const data=Buffer.concat([cipher.update(bytes),cipher.final()])
 return {v:1,salt:salt.toString('hex'),iv:iv.toString('hex'),tag:cipher.getAuthTag().toString('hex'),data:data.toString('base64')}
}
function decrypt(file,master){
 try{
  check(file.v===1&&typeof file.data==='string'&&file.data.length<3500000)
  check(/^[a-f0-9]{64}$/.test(file.salt)&&/^[a-f0-9]{24}$/.test(file.iv)&&/^[a-f0-9]{32}$/.test(file.tag))
  const cipher=createDecipheriv('aes-256-gcm',key(master,Buffer.from(file.salt,'hex')),Buffer.from(file.iv,'hex'))
  cipher.setAuthTag(Buffer.from(file.tag,'hex'))
  const {catalog}=JSON.parse(Buffer.concat([cipher.update(Buffer.from(file.data,'base64')),cipher.final()]).toString())
  check(Array.isArray(catalog.clients)&&Array.isArray(catalog.items))
  for(const c of catalog.clients){
   check(/^[0-9a-f]{32}$/.test(c.id))
   if(c.hasWorkspace)check(/^[0-9a-f]{64}$/.test(c.storageKey))
  }
  return catalog
 }catch{check(false)}
}
async function disaster(b,master,db,etag,save){
 if(b.action==='exportCatalog'){
  check(etag,409)
  return {file:exportCatalog(db,master),ids:db.clients.filter(c=>c.hasWorkspace).map(c=>c.id)}
 }
 const restored=decrypt(b.file,master)
 if(b.action==='restoreCatalog'){
  check(b.confirm==='RESTAURAR CATALOGO AUSENTE'&&!etag&&!db.clients.length&&!db.items.length,409)
  // Never reactivate sessions, old operator credentials or shared links.
  delete restored.session
  for(const c of restored.clients){
   c.enabled=false;c.feedback=false;c.rev=randomBytes(16).toString('hex');c.operators=[];c.revision=(c.revision||0)+1
  }
  await save(restored,undefined)
 }
 return {valid:true,clients:restored.clients.length,workspaces:restored.clients.filter(c=>c.hasWorkspace).length}
}
module.exports={disaster,decrypt}
