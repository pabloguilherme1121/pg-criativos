const test=require('node:test'),assert=require('node:assert/strict')
const blob=require('@vercel/blob')
process.env.BLOB_READ_WRITE_TOKEN='unit-test-only'
const {manage,authenticate,workspace}=require('../lib/workspace.cjs')
const {apply}=require('../lib/workflows.cjs')
const store=new Map()
blob.get=async k=>store.has(k)?{stream:new Response(store.get(k)).body,statusCode:200,blob:{etag:String(JSON.parse(store.get(k)).revision)}}:null
blob.put=async(k,s,o)=>{
 if(store.has(k))assert.equal(o.ifMatch,String(JSON.parse(store.get(k)).revision))
 assert.equal(o.access,'private');store.set(k,s)
}
const company=n=>({id:n.repeat(32),name:n,storageKey:'d'.repeat(64),portfolio:{apps:[3,4,6,8,15].map(id=>({id,stage:'Ativo'}))}})
const a=company('a'),b=company('b'),record={ref:'P1',date:'2027-01-01',description:'Teste',owner:'QA'}
const user={id:'qa',role:'edicao',name:'Ana'}
const read=c=>workspace(c,user,{action:'workspace'})
const put=(c,revision,data)=>workspace(c,user,{action:'record',app:3,revision,data})
test('chaves individuais, revogação e empresa vinculada',()=>{
 const {key}=manage(a,{action:'issue',name:'QA',role:'consulta',revision:0})
 const match=['',...key.split('.')]
 assert.equal(authenticate({clients:[a,b]},match).c,a)
 assert.throws(()=>authenticate({clients:[a,b]},['',b.id,...match.slice(2)]))
 manage(a,{action:'revoke',user:match[2],revision:1})
 assert.throws(()=>authenticate({clients:[a,b]},match))
})
test('SQLite independente, concorrência, restauração e assinatura',async()=>{
 await put(a,0,record);assert.equal((await read(b)).rows.length,0)
 await put(b,0,{...record,description:'Empresa B'})
 const backup=await workspace(a,null,{action:'backup'})
 assert.equal(backup.count,1)
 await assert.rejects(put(a,0,{...record,ref:'P2'}))
 await put(a,1,{...record,ref:'P2'})
 const restore={action:'recover',revision:2,snapshot:backup.snapshot}
 await assert.rejects(workspace(b,null,{...restore,revision:1}))
 await assert.rejects(workspace(a,null,{...restore,snapshot:{...backup.snapshot,data:'bad'}}))
 assert.equal((await workspace(a,null,restore)).count,1)
 assert.equal((await workspace(a,null,{action:'recover',revision:3,previous:true})).count,2)
 assert.equal((await read(b)).rows[0].description,'Empresa B')
 assert.equal(store.size,2)
})
test('consulta, aplicativos pausados e acesso ao backup',async()=>{
 await assert.rejects(workspace(a,{...user,role:'consulta'},{action:'record',app:3,revision:4,data:record}))
 await assert.rejects(workspace(a,user,{action:'backup'}))
 const c=company('c');c.portfolio.apps[0].stage='Pausado';await assert.rejects(put(c,0,record))
})
test('conflitos na agenda, remarcação e cancelamento',()=>{
 const d={...record,worker:'Ana',duration:60,time:'09:00'}
 const x=apply(4,d,[],user)
 assert.throws(()=>apply(4,{...d,ref:'X',time:'09:59'},[x],user))
 const y=apply(4,{...d,ref:'Y',time:'10:00'},[x],user)
 assert.throws(()=>apply(4,{...d,id:y.id,step:'Remarcar',note:'QA'},[x,y],user))
 apply(4,{id:x.id,step:'Cancelado',note:'QA'},[x],user)
 assert.equal(apply(4,{...d,id:y.id,step:'Remarcar',note:'QA'},[x,y],user).time,'09:00')
})
test('centavos, total negativo, ordem de serviço e recorrência',()=>{
 const d={...record,lines:[{name:'Serviço',price:101,qty:3}],discount:5,extra:12}
 assert.equal(apply(6,d,[],user).total,310)
 assert.throws(()=>apply(6,{...d,discount:500},[],user))
 const os=apply(8,record,[],user)
 assert.throws(()=>apply(8,{id:os.id,step:'Entregue',note:'QA'},[os],user))
 const r=apply(15,{...record,interval:30},[],user)
 const done={id:r.id,step:'Registrar visita',note:'QA',date:'2028-02-01'}
 assert.equal(apply(15,done,[r],user).date,'2028-03-02')
 assert.throws(()=>apply(15,done,[r],user))
})
test('novos módulos • tentativa de entrega, garantias e frete',()=>{
 const change=(r,step,fields={})=>apply(r.app,{id:r.id,step,note:'Teste',...fields},[r],user)
 const e=apply(14,{...record,place:'Local'},[],user)
 assert.throws(()=>change(e,'Entregue'))
 change(e,'Em rota');change(e,'Falha');change(e,'Nova tentativa',{date:'2027-01-02'})
 assert.equal(change(e,'Entregue').date,'2027-01-02')
 const g=apply(11,{...record,startDate:'2026-01-01'},[],user)
 change(g,'Solicitação',{date:'2027-01-02',claim:'A'})
 assert.match(g.history.at(-1).note,/Após o prazo/)
 change(g,'Atendida')
 assert.throws(()=>change(g,'Solicitação',{date:'2027-01-03',claim:'A'}))
 const f=apply(10,{...record,origin:'A',place:'B',km:1200,kg:4500},[],user)
 assert.equal(f.total,6315)
 assert.equal(change(f,'Cotado',{total:6500}).total,6500)
})
test('agenda de limpeza e visitas • conflitos',()=>{
 for(const i of [5,9]){
 const data={...record,worker:'QA',place:'Sede',time:'11:00',duration:45}
 const r=apply(i,data,[],user)
 assert.throws(()=>apply(i,{...data,ref:'outro',time:'11:30'},[r],user))
 }
})
test('ETag fraco usa metadado correspondente sem sobrescrever versão nova',async()=>{
 const {write}=require('../lib/conditional.cjs')
 const old=blob.put,head=blob.head
 try{
  let tag='"1"'
  blob.head=async()=>({etag:tag})
  blob.put=async(k,v,o)=>{if(o.ifMatch!==tag)throw Error('Precondition');return true}
  assert.equal(await write('test','body','W/"1"'),true)
  tag='"2"';await assert.rejects(write('test','body','W/"1"'))
 }finally{blob.put=old;blob.head=head}
})
test('perda do catálogo em ambiente vazio, recuperação das chaves e recusa de sobrescrita',async()=>{
 const {disaster}=require('../lib/recovery.cjs')
 const db={clients:[{...a,enabled:true,operators:[{id:'old'}]}],items:[],session:{hash:'old'}}
 const {file}=await disaster({action:'exportCatalog'},'qa',db,'E')
 const restore={action:'restoreCatalog',file,confirm:'RESTAURAR CATALOGO AUSENTE'}
 const empty={clients:[],items:[]}
 let result
 await assert.rejects(disaster(restore,'qa',db,'E'))
 await assert.rejects(disaster(restore,'wrong',empty))
 await assert.rejects(disaster({...restore,file:{...file,data:'bad'}},'qa',empty))
 await disaster(restore,'qa',empty,undefined,x=>{result=x})
 assert.equal(result.clients[0].storageKey,a.storageKey)
 assert.equal(result.session,undefined)
 assert.equal(result.clients[0].enabled,false)
 assert.deepEqual(result.clients[0].operators,[])
 assert.equal((await read(result.clients[0])).rows.length,2)
})
test('permissões específicas, profissional pausado e conflito entre produtos',async()=>{
 const co=company('e')
 co.portfolio.apps.push({id:9,stage:'Piloto'})
 manage(co,{action:'staff',revision:0,name:'Ana'})
 manage(co,{action:'issue',revision:1,name:'Teste',role:'edicao',apps:[4]})
 const u=co.operators[0]
 const save=(app,revision,worker)=>workspace(co,u,{action:'record',revision,app,data:{...record,worker,place:'Sede',time:'09:00',duration:45}})
 await assert.rejects(save(9,0,'Ana'))
 assert.deepEqual((await save(4,0,'Ana')).apps,[4])
 manage(co,{action:'permissions',revision:2,user:u.id,role:'edicao',apps:[9]})
 assert.equal((await workspace(co,u,{action:'workspace'})).rows.length,0)
 await assert.rejects(save(9,1,'Ana'),e=>e.code===409)
 manage(co,{action:'staff',revision:3,name:'Ana',enabled:false})
 await assert.rejects(save(9,1,'Ana'),e=>e.code===400)
})
test('acesso separado para cadastrar e atualizar com restrição de consulta',async()=>{
 const co=company('8')
 manage(co,{action:'issue',revision:0,name:'Joana',role:'edicao',apps:[3,4],rights:{3:'create',4:'read'}})
 const u=co.operators[0]
 const save=(data,revision=0)=>workspace(co,u,{action:'record',app:3,data,revision})
 const id=(await save(record)).rows[0].id
 await assert.rejects(save({id,step:'Retornar'},1),e=>e.code===403)
 await assert.rejects(workspace(co,u,{action:'record',app:4,data:record,revision:1}),e=>e.code===403)
 manage(co,{action:'permissions',revision:1,user:u.id,role:'edicao',apps:[3],rights:{3:'update'}})
 await assert.rejects(save({...record,ref:'P2'},1),e=>e.code===403)
 assert.throws(()=>manage(co,{action:'permissions',revision:2,user:u.id,role:'edicao',apps:[3]}))
})
