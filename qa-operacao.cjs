const assert=require('node:assert/strict'),fs=require('fs'),{chromium}=require('playwright'),path=require('path'),blob=require('@vercel/blob')
process.env.PG_ADMIN_SHA256='0'.repeat(64);process.env.BLOB_READ_WRITE_TOKEN='test-only'
let db={clients:[{id:'a'.repeat(32),name:'Cliente fictício',enabled:false,rev:'0'}],items:[{id:'v1',name:'Cartaz',status:'aprovados',client:'a'.repeat(32),round:1,size:12,type:'image/png'}]}
db.clients[0].portfolio={brand:'Empresa de teste',color:'#137344',apps:[3,4,6,8,15,5,14,11,10,9,7,0,12,16,13,2,1,17].map(id=>({id,stage:'Piloto'}))}
const files=new Map()
blob.get=async k=>{
 const v=k==='pg/v1/catalog.json'?db:files.get(k)
 return !v?null:{statusCode:200,stream:new Response(JSON.stringify(v)).body,blob:{etag:'test'}}
}
blob.put=async(k,s)=>{if(k==='pg/v1/catalog.json')db=JSON.parse(s);else files.set(k,JSON.parse(s))}
const handler=require('./lib/studio.cjs')
;(async()=>{
const b=await chromium.launch();try{
const ctx=await b.newContext({serviceWorkers:'block',viewport:{width:360,height:810}})
await ctx.route('**/*',async r=>{
 const u=new URL(r.request().url());if(u.host!=='studio.invalid')return r.abort()
 if(u.pathname==='/api/studio'){
  let status=200,data
  await handler({method:'POST',headers:r.request().headers(),body:r.request().postDataJSON()},{setHeader(){},status(i){status=i;return this},json(j){data=j}})
  return r.fulfill({status,json:data})
 }
 let f=path.resolve('public','.'+u.pathname);if(!f.startsWith(path.resolve('public')+path.sep)||!fs.existsSync(f))return r.abort()
 return r.fulfill({path:f})
})
let p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());ctx.setDefaultTimeout(4000)
await p.goto('https://studio.invalid/studio.html');await p.waitForFunction(()=>document.querySelector('#key').value.length===64)
db.session={hash:await p.inputValue('#key'),until:Date.now()+60000}
await p.click('#login .btn');await p.waitForSelector('#perfil',{state:'attached'})
await p.click('#accounts summary')
await p.fill('#issue [name=operator]','Operador QA');await p.selectOption('#issue [name=role]','edicao');for(const el of await p.locator('#issue [type=checkbox]').all())await el.check();await p.click('#issue button')
const key=await p.inputValue('#accounts dialog textarea')
assert.equal(key.length,130)
await p.click('#accounts dialog button')
assert(!JSON.stringify(await p.evaluate(()=>data)).includes(key))
const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message))
const click=s=>q.click(s),field=(k,v)=>q.fill('#entry [name='+k+']',String(v))
async function login(){
 await q.goto('https://studio.invalid/operacao.html')
 await q.fill('#secret',key);await click('#login button')
 await q.waitForSelector('#entry')
}
await login()
let version=0
const wait=async()=>{version++;await q.waitForFunction(v=>document.getElementById('who').textContent.endsWith('v'+v),version)}
for(const [i,steps] of [['Retornar','Venda informada'],['Aceita'],['Confirmado','Concluído'],['Orçada','Autorizada','Em execução','Concluída','Entregue'],['Registrar visita'],['Agendado','Em execução','Concluído'],['Em rota','Falha','Nova tentativa','Entregue'],['Solicitação','Atendida'],['Cotado','Aceito','Em trânsito','Concluído'],['Confirmado','Em execução','Concluído'],['Em preparo','Pronto','Entregue'],['Confirmada','Retirada'],['Renovar','Encerrado'],['Renovar','Arquivado'],['Pendência','Inspeção OK'],['Diagnóstico','Autorizado','Em serviço','Pronto','Entregue'],['Em análise','Resolvida'],['Participar','Proposta enviada','Ganha']].entries()){
 await q.locator('#tabs button').nth(i).click()
 await field('ref',i===17?'00000000000000-1-000001/2027':'REF-'+i);await field('description','Serviço de teste')
 if(i===0)await field('owner','Equipe A')
 if([1,10,11].includes(i)){await field('item','Mão de obra');await field('price','12.35');await field('qty',3)}
 if([5,6,8,9,10,14].includes(i))await field('place','Setor QA')
 if(i===11)await field('variant','M Azul')
 if(i===12)await field('startDate','2024-01-01')
 if(i===6||i>=12)await field('owner','Equipe A')
 if(i===8){await field('origin','Oficina');await field('km',12);await field('kg',45)}
 if([2,5,9].includes(i))await field('worker','Equipe B')
 await click('#entry button[type=submit]');await wait().catch(async e=>{console.log(errors,await q.innerText('#msg'),await q.locator('input:invalid').evaluateAll(es=>es.map(x=>x.name)));throw e})
 if(i===1)assert.match(await q.innerText('article'),/37,05/)
 for(const step of steps){
  await q.locator('article details').last().locator('summary').click()
  await q.selectOption('article form select',{label:step})
  await q.fill('article [name=note]','Anotação de teste')
  if(step==='Renovar'||step==='Inspeção OK')await q.fill('article [name=date]','2090-01-01')
  if(step==='Solicitação')await q.fill('article [name=claim]','QA-01')
  if(step==='Orçada')await q.fill('article [name=total]','199.90')
  await click('article form button');await wait()
 }
 for(const width of [320,360,390,412,768,1280,1920]){
  await q.setViewportSize({width,height:840})
  assert(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  if(process.env.PG_SHOTS)await q.screenshot({path:process.env.PG_SHOTS+'/op-'+i+'-'+width+'.jpg',quality:75,fullPage:true})
 }
 await q.setViewportSize({width:360,height:810})
 console.log('OK',i,steps.join(' → '),'320 360 390 412 768 1280 1920')
}
await q.locator('.stats button').last().click()
await q.fill('[name=find]','REF-0')
assert.equal(await q.locator('#daily details button').count(),1)
await q.locator('#daily details button').click()
assert.match(await q.innerText('article'),/Venda informada/)
await q.click('#tools summary')
assert.equal(await q.locator('.chart progress').count(),18)
await q.click('#tools details details:last-of-type summary')
await q.waitForSelector('#tools li')
assert(await q.locator('#tools li').count()>=18)
for(const [text,ext] of [['Baixar PDF','pdf'],['Excel • XLSX','xlsx']]){
 const download=q.waitForEvent('download')
 await q.getByText(text,{exact:true}).click()
 const file=fs.readFileSync(await (await download).path())
 assert(file.length>400)
 if(ext==='pdf')assert((await require('pdf-lib').PDFDocument.load(file)).getPageCount()>0)
 else assert.equal(require('fflate').strFromU8(require('fflate').unzipSync(file)['xl/worksheets/sheet1.xml']).match(/<row /g).length,19)
 if(process.env.PG_SHOTS)fs.writeFileSync(process.env.PG_SHOTS+'/exemplo.'+ext,file)
}
for(const text of ['Central PG • JSON','Excel • CSV']){
 const got=q.waitForEvent('download')
 await q.getByText(text,{exact:true}).click()
 const file=fs.readFileSync(await (await got).path(),'utf8')
 if(text.startsWith('Central')){
  assert.equal(JSON.parse(file).indicadores.length,18)
  if(process.env.PG_SHOTS)fs.writeFileSync(process.env.PG_SHOTS+'/indicadores.json',file)
 }
 else assert(file.includes('Venda informada'))
}
await q.evaluate(()=>{window.print=()=>window.reportRows=document.querySelectorAll('#print8 tr').length})
await q.getByText('Imprimir ou salvar PDF').click()
assert.equal(await q.evaluate(()=>window.reportRows),19)
assert(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
await q.click('#tools summary')
if(process.env.PG_SHOTS){
 await q.setViewportSize({width:1280,height:960})
 await q.evaluate(()=>window.scrollTo(0,0))
 await q.screenshot({path:process.env.PG_SHOTS+'/painel.jpg'})
}
await click('#exit');await login()
assert.match(await q.innerText('article'),/Venda informada/)
assert.equal([...files.values()][0].revision,version)
assert(!JSON.stringify([...files.values()]).includes('Anotação'))
await p.getByText('Consultar banco e recuperação').click()
await p.getByText(/18 registros • versão/).waitFor()
const download=p.waitForEvent('download')
await p.getByText('Baixar cópia criptografada').click()
const backup=await (await download).path()
await p.getByText('Recuperar versão anterior').click()
await p.getByText('Recuperação concluída.',{exact:false}).waitFor()
const postgres=require('./lib/postgres.cjs'),pg=await require('@electric-sql/pglite').PGlite.create()
try{
 await pg.exec(postgres.schema)
 const co=db.clients[0]
 assert.equal(await postgres.migrate(pg,co,{revision:version,snapshot:JSON.parse(fs.readFileSync(backup)),count:18}),18)
 const view=await postgres.execute(pg,co,co.operators[0],{action:'workspace'})
 assert.equal(new Set(view.rows.map(r=>r.app)).size,18)
 console.log('OK PostgreSQL local • migração dos 18 módulos com conferência de conteúdo')
}finally{await pg.close()}
await p.setInputFiles('#accounts input[type=file]',backup)
await p.getByText('Restaurar arquivo selecionado').click()
await p.getByText('18 registros • versão '+(version+2),{exact:false}).waitFor()
await q.getByText(/Suporte •/).click()
await q.getByLabel('Pedido de suporte').fill('Orientação sobre relatórios')
await q.getByText('Abrir chamado').click()
await q.getByText('Suporte • 1 em aberto').waitFor()
await p.evaluate(()=>refresh())
await p.click('#accounts summary')
await p.getByText('Atendimento • 1 pendentes').click()
await p.getByPlaceholder('Resposta para o operador').fill('Use o painel de indicadores')
await p.getByText('Responder e concluir').click()
await p.waitForFunction(()=>data.clients[0].tickets[0].answer)
await q.click('#refresh')
await q.getByText('Suporte • 0 em aberto').waitFor()
await q.getByText(/Suporte •/).click()
await q.getByText('Use o painel de indicadores').waitFor()
console.log('OK chamado de suporte e resposta')
await p.getByText(/Revogar • Operador QA/).click()
await p.waitForFunction(()=>data.clients[0].operators.length===0)
await click('#refresh');await q.waitForSelector('#gate');assert.deepEqual(errors,[])
console.log('OK novo login, persistência, cópia, duas recuperações e revogação. SQLite real e Blob simulado.')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
