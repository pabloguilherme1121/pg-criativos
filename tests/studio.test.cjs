const {test}=require('node:test'),a=require('node:assert/strict')
const studio=require('../lib/studio.cjs')
const c={id:'a',name:'Cliente',enabled:false}
const db={clients:[c],items:['pendentes','ajustes','aprovados','enviando','aprovados'].map((status,i)=>({id:i,client:i===4?'b':'a',status,review:'privado',path:'teste',name:'x',size:10}))}
test('cliente recebe apenas itens aprovados da própria coleção',()=>{
 const r=studio.view(db,false,c);a.deepEqual(r.items.map(x=>x.id),[2]);a.ok(!JSON.stringify(r).includes('privado'));a.equal(r.items[0].path,undefined)
})
test('Central recebe apenas contagens numéricas',()=>a.deepEqual(studio.stats(db),{clientes:1,pendentes:1,ajustes:1,aprovados:2,enviando:1,bytes:50}))
test('falha fechada sem configuração',async()=>{
 const env=process.env.PG_ADMIN_SHA256;delete process.env.PG_ADMIN_SHA256
 let code;await studio({method:'POST',headers:{},body:{}},{setHeader(){},status(n){code=n;return this},json(){}})
 a.equal(code,503);if(env)process.env.PG_ADMIN_SHA256=env
})
test('credencial inválida não carrega catálogo',async()=>{
 process.env.PG_ADMIN_SHA256='0'.repeat(64);process.env.BLOB_READ_WRITE_TOKEN='fake'
 let code;await studio({method:'POST',headers:{authorization:'Bearer fake'},body:{action:'list'}},{setHeader(){},status(n){code=n;return this},json(){}})
 a.equal(code,401)
})
