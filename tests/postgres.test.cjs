const {PGlite}=require('@electric-sql/pglite')
const test=require('node:test'),assert=require('node:assert/strict')
const {open,snap}=require('../lib/workspace.cjs')
const {apply}=require('../lib/workflows.cjs')
const {schema,migrate,execute}=require('../lib/postgres.cjs')
test('PostgreSQL • migração, paginação, isolamento, permissões, conflito e restauração',async()=>{
 const pg=await PGlite.create()
 try{
 await pg.exec(schema)
 const c={id:'a'.repeat(32),storageKey:'b'.repeat(64),portfolio:{apps:[{id:3,stage:'Ativo'}]}}
 const u={name:'Teste',role:'edicao',apps:[3],id:'operador'}
 const db=open(c.id),data={ref:'PG',owner:'Equipe',date:'2027-01-02',description:'Confidencial'}
 for(let i=0;i<201;i++){
  const r=apply(3,{...data,ref:'ref'+i},[],u)
  db.prepare('INSERT INTO records VALUES(?,?,?)').run(r.id,r.app,JSON.stringify(r))
 }
 const backup={count:201,revision:1,snapshot:snap(c,db)};db.close()
 assert.equal(await migrate(pg,c,backup),201)
 await assert.rejects(migrate(pg,c,backup))
 const run=(b,user=u)=>execute(pg,c,user,b)
 assert.equal((await run({action:'workspace'})).rows.length,201)
 await assert.rejects(execute(pg,{...c,id:'e'.repeat(32)},u,{action:'workspace'}))
 const first=await run({action:'workspace',pageSize:200})
 assert.equal(first.rows.length,200)
 const last=await run({action:'workspace',pageSize:200,after:first.next,revision:first.revision})
 assert.equal(last.rows.length,1)
 assert.equal(new Set([...first.rows,...last.rows].map(x=>x.id)).size,201)
 await assert.rejects(run({action:'workspace',pageSize:10,after:first.next,revision:0}),e=>e.code===409)
 const add={action:'record',app:3,revision:1,data}
 await assert.rejects(run(add,{...u,rights:{3:'read'}}))
 assert.equal((await run(add)).rows.length,202)
 await assert.rejects(run(add),e=>e.code===409)
 assert.equal((await run({action:'recover',previous:true,revision:2},null)).count,201)
 assert.equal((await run({action:'recover',previous:true,revision:3},null)).count,202)
 assert.equal((await run({action:'recover',snapshot:backup.snapshot,revision:4},null)).count,201)
 assert.equal((await run({action:'backup'},null)).count,201)
 assert(!JSON.stringify((await pg.query('SELECT * FROM pg9_rows')).rows).includes('Confidencial'))
 }finally{await pg.close()}
})
