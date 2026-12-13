const {randomBytes,createCipheriv,createDecipheriv,createHmac}=require('node:crypto')
const {check,allowed,apply,choices,txt}=require('./workflows.cjs')
const {open,snap,verify}=require('./workspace.cjs')
const schema=`
CREATE TABLE IF NOT EXISTS pg9_companies(tenant text PRIMARY KEY,revision integer NOT NULL,updated timestamptz DEFAULT now(),previous integer,changed uuid);
CREATE TABLE IF NOT EXISTS pg9_rows(tenant text REFERENCES pg9_companies,app smallint NOT NULL,id uuid NOT NULL,ref text NOT NULL,payload text NOT NULL, PRIMARY KEY(tenant,id),UNIQUE(tenant,app,ref));
CREATE INDEX IF NOT EXISTS pg9_page ON pg9_rows(tenant,app,id);
CREATE TABLE IF NOT EXISTS pg9_undo(LIKE pg9_rows INCLUDING ALL);`
function vault(c){
 check(/^[a-f0-9]{64}$/.test(c.storageKey),503)
 const key=Buffer.from(c.storageKey,'hex')
 const context=r=>Buffer.from(['pg9',c.id,r.app,r.id].join('/'))
 const hash=s=>createHmac('sha256',key).update('ref/'+s.toLowerCase()).digest('hex')
 function seal(r){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv)
  cipher.setAAD(context(r))
  const data=Buffer.concat([cipher.update(JSON.stringify(r)),cipher.final()])
  return [c.id,r.app,r.id,hash(r.ref),Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64')]
 }
 function read(row){
  const buf=Buffer.from(row.payload,'base64'),d=createDecipheriv('aes-256-gcm',key,buf.subarray(0,12))
  d.setAAD(context(row));d.setAuthTag(buf.subarray(12,28))
  return JSON.parse(Buffer.concat([d.update(buf.subarray(28)),d.final()]).toString())
 }
 return {seal,read,hash}
}
const insert='INSERT INTO pg9_rows(tenant,app,id,ref,payload) VALUES($1,$2,$3,$4,$5)'
function unpack(c,image){
 const db=open(c.id,verify(c,image))
 try{return db.prepare('SELECT payload FROM records').all().map(x=>JSON.parse(x.payload))}finally{db.close()}
}
async function transact(client,job){
 await client.query('BEGIN')
 try{const out=await job();await client.query('COMMIT');return out}
 catch(e){await client.query('ROLLBACK');if(e.code==='23505')check(false,409);throw e}
}
// Offline migration only. Call with a verified tenant backup while writes are paused.
async function migrate(client,c,backup){
 const rows=unpack(c,backup.snapshot),v=vault(c)
 check(rows.length===backup.count&&Number.isSafeInteger(backup.revision))
 return transact(client,async()=>{
  await client.query("SELECT set_config('pg10.tenant',$1,true)",[c.id])
  await client.query('INSERT INTO pg9_companies(tenant,revision) VALUES($1,$2)',[c.id,backup.revision])
  for(const r of rows)await client.query(insert,v.seal(r))
  const stored=await client.query('SELECT * FROM pg9_rows WHERE tenant=$1',[c.id])
  const expected=new Map(rows.map(r=>[r.id,JSON.stringify(r)]))
  check(stored.rows.length===rows.length&&stored.rows.every(r=>expected.get(r.id)===JSON.stringify(v.read(r))),409)
  return rows.length
 })
}
async function execute(client,c,user,b){
 const v=vault(c),apps=allowed(c).filter(i=>!user||(user.apps||[3,6,4,8,15,5,14,11,10,9]).includes(i))
 const query=async(sql,...args)=>(await client.query(sql,[c.id,...args])).rows
 const all=async()=> (await query('SELECT * FROM pg9_rows WHERE tenant=$1 ORDER BY app,id')).map(v.read)
 const write=['record','recover'].includes(b.action)
 return transact(client,async()=>{
  await client.query("SELECT set_config('pg10.tenant',$1,true)",[c.id])
  if(c.pg11)await query('INSERT INTO pg9_companies(tenant,revision) VALUES($1,0) ON CONFLICT DO NOTHING')
  const [head]=await query('SELECT * FROM pg9_companies WHERE tenant=$1 FOR '+(write?'UPDATE':'SHARE'))
  check(head,503)
  if(write){
   check(head.revision===b.revision,409)
   if(b.action==='recover'){
    check(!user,403)
    const rows=b.previous===true?null:unpack(c,b.snapshot)
    if(!rows)check(head.previous!=null,409)
    await client.query('CREATE TEMP TABLE pg9_restore ON COMMIT DROP AS SELECT * FROM pg9_rows WHERE tenant=$1',[c.id])
    if(!rows&&head.changed)await query('DELETE FROM pg9_rows WHERE tenant=$1 AND id=$2',head.changed)
    else await query('DELETE FROM pg9_rows WHERE tenant=$1')
    if(rows){for(const r of rows)await client.query(insert,v.seal(r))}
    else await query('INSERT INTO pg9_rows SELECT * FROM pg9_undo WHERE tenant=$1')
    await query('DELETE FROM pg9_undo WHERE tenant=$1')
    await query('INSERT INTO pg9_undo SELECT * FROM pg9_restore WHERE tenant=$1')
   }else{
    const {data,app}=b
    check(user?.role==='edicao'&&apps.includes(app),403)
    check(data&&typeof data==='object')
    if(user.rights)check(['both',data.id?'update':'create'].includes(user.rights[app]),403)
    const shared=[4,5,9].includes(app)&&(!data.id||data.step==='Remarcar')
    if(shared&&c.staff?.length)check(c.staff.some(x=>x.enabled&&x.name===txt(data.worker).toLowerCase()))
    const active=(await (shared?query('SELECT * FROM pg9_rows WHERE tenant=$1 AND app IN (4,5,9)'):
     query('SELECT * FROM pg9_rows WHERE tenant=$1 AND app=$2 AND (id::text=$3 OR ref=$4)',app,data.id||'',v.hash(String(data.ref||'').trim())))).map(v.read)
    if(data.id)check(active.some(x=>x.app===app&&x.id===data.id),404)
    const r=apply(app,data,active.map(x=>x.app===app?x:{...x,ref:'',id:null}),user)
    await query('DELETE FROM pg9_undo WHERE tenant=$1')
    await query('INSERT INTO pg9_undo SELECT * FROM pg9_rows WHERE tenant=$1 AND id=$2',r.id)
    await client.query(insert+' ON CONFLICT(tenant,id) DO UPDATE SET payload=excluded.payload,ref=excluded.ref',v.seal(r))
    head.changed=r.id
   }
   Object.assign(head,(await query('UPDATE pg9_companies SET previous=revision,revision=revision+1,updated=now(),changed=$2 WHERE tenant=$1 RETURNING *',b.action==='record'?head.changed:null))[0])
  }
  const info={engine:"postgresql",revision:head.revision,updated:head.updated,previous:head.previous!=null}
  if(!user){
   info.count=Number((await query('SELECT count(*) AS n FROM pg9_rows WHERE tenant=$1'))[0].n)
   if(b.action==='backup'){
    const db=open(c.id)
    try{const put=db.prepare('INSERT INTO records VALUES(?,?,?)')
     for(const r of await all())put.run(r.id,r.app,JSON.stringify(r))
     info.snapshot=snap(c,db)
    }finally{db.close()}
   }
   return info
  }
  const rows=[]
  if(b.pageSize!=null){
   check(Number.isInteger(b.pageSize)&&b.pageSize>0&&b.pageSize<=200)
   if(b.after){
    check(typeof b.after==='string'&&/^[0-9a-f-]{36}$/.test(b.after))
    check(b.revision===head.revision,409)
   }
   const page=await query('SELECT * FROM pg9_rows WHERE tenant=$1 AND app=ANY($2::smallint[]) AND id>$3 ORDER BY id LIMIT $4',apps,b.after||'00000000-0000-0000-0000-000000000000',b.pageSize+1)
   if(page.length>b.pageSize){page.pop();info.next=page.at(-1).id}
   for(const row of page){const r=v.read(row);rows.push({...r,actions:choices(r)})}
  }else for(const app of apps){
   let cursor='00000000-0000-0000-0000-000000000000'
   for(;;){
    const page=await query('SELECT * FROM pg9_rows WHERE tenant=$1 AND app=$2 AND id>$3 ORDER BY id LIMIT 200',app,cursor)
    for(const row of page){const r=v.read(row);rows.push({...r,actions:choices(r)})}
    if(page.length<200)break
    cursor=page.at(-1).id
   }
  }
  return {...info,rows,apps,brand:c.portfolio?.brand||c.name,logo:c.portfolio?.logo,color:c.portfolio?.color,role:user.role,operator:user.name,rights:user.rights,roster:!!c.staff?.length,staff:apps.some(i=>[4,5,9].includes(i))?(c.staff||[]).filter(x=>x.enabled).map(x=>x.name):[]}
 })
}
let pool
async function run(c,user,b){
 check(process.env.PG9_DATABASE_URL,503)
 pool??=new (require('pg').Pool)({connectionString:process.env.PG9_DATABASE_URL,max:3,connectionTimeoutMillis:12000,enableChannelBinding:true,statement_timeout:15000})
 const client=await pool.connect()
 try{

  return await execute(client,c,user,b)
 }finally{client.release()}
}
module.exports={run,execute,schema,migrate}
