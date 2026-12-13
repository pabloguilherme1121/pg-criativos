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
const pg=await require('@electric-sql/pglite').PGlite.create()
try{
 const mod=require('./lib/postgres.cjs')
 await pg.exec(mod.schema)
 mod.run=(co,u,b)=>mod.execute(pg,co,u,b)
 await p.click('#provision')
 const f=p.locator('dialog form')
 await f.locator('input[type=text]').nth(0).fill('Loja Modelo')
 await f.locator('input[type=text]').nth(1).fill('Gestor')
 await f.locator('input[type=email]').fill('gestor@example.invalid')
 for(const id of [3,4])await f.locator('[type=checkbox][value="'+id+'"]').check()
 await f.locator('button').click()
 const invite=await p.inputValue('dialog textarea')
 assert.equal(invite.length,130)
 await p.click('dialog[open] button')
 const q=await ctx.newPage();q.on('pageerror',e=>errors.push(e.message))
 await q.goto('https://studio.invalid/operacao.html')
 await q.getByText('Ativar convite ou recuperar senha').click()
 await q.fill('[name=invite]',invite)
 await q.fill('[name=email]','gestor@example.invalid')
 await q.getByText('Conferir convite').click()
 const secret=await q.innerText('dialog code')
 await q.fill('[name=password]','Somente-teste-local-11')
 await q.fill('[name=otp]',new (require('otpauth').TOTP)({secret}).generate())
 await q.getByText('Ativar acesso').click()
 await q.waitForSelector('#entry')
 assert.equal(await q.locator('#tabs button').count(),2)
 await q.locator('#dock11 button').nth(2).click()
 await q.getByText('+ Cadastrar contato').click()
 await q.fill('dialog [name=name]','Exemplo')
 await q.fill('dialog [name=contact]','loja@example.invalid')
 await q.fill('dialog [name=note]','Agendar demonstração')
 await q.check('dialog [value="4"][type=checkbox]')
 await q.getByText('Salvar no CRM').click()
 await q.locator('dialog article h3').waitFor()
 assert.equal(await q.innerText('dialog article h3'),'Exemplo')
 await q.click('dialog .modalHead button')
 await q.locator('#tabs button').nth(1).click()
 assert.match(await q.innerText('.context11'),/1 contatos? no CRM/)
 for(const width of [320,360,390,412,768,1280,1920]){
  await q.setViewportSize({width,height:850})
  await q.selectOption('#quick11 select','dark')
  assert(await q.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'portal '+width)
  if(process.env.PG_SHOTS&&[360,1280].includes(width))await q.screenshot({path:process.env.PG_SHOTS+'/dark-'+width+'.jpg'})
  await q.selectOption('#quick11 select','light')
 }
 await p.click('#refresh')
 await p.waitForFunction(()=>data.clients.at(-1).access.accounts[0].devices.length===1)
 await p.click('#admin11 summary')
 await p.getByText(/Encerrar •/).click()
 await p.waitForFunction(()=>data.clients.at(-1).access.accounts[0].devices.length===0)
 await q.click('#refresh');await q.waitForSelector('#gate')
 assert.deepEqual(errors,[])
 console.log('OK PGlite • empresa, convite, 2FA, CRM entre dois apps, temas, sete larguras e revogação')
}finally{await pg.close()}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
