const assert=require('node:assert/strict'),fs=require('fs'),{chromium}=require('playwright'),path=require('path'),blob=require('@vercel/blob')
process.env.PG_ADMIN_SHA256='0'.repeat(64);process.env.BLOB_READ_WRITE_TOKEN='test-only'
let db={clients:[{id:'a'.repeat(32),name:'Cliente fictício',enabled:false,rev:'0'}],items:[{id:'v1',name:'Cartaz',status:'aprovados',client:'a'.repeat(32),round:1,size:12,type:'image/png'}]}
blob.get=async()=>({statusCode:200,stream:new Response(JSON.stringify(db)).body,blob:{etag:'test'}})
blob.put=async(k,s)=>{db=JSON.parse(s)}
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
async function openForm(id){await p.locator(id).locator('..').locator('summary').click()}
await openForm('#perfil');await p.fill('[name=contact]','Dado interno QA');await p.click('#perfil button');await p.waitForFunction(()=>data.clients[0].revision===1)
await openForm('#quote');await p.fill('[name=scope]','Campanha de teste');await p.fill('[name=amount]','137.25');await p.fill('[name=valid]','2027-01-01');await p.fill('[name=due]','2027-01-10');await p.click('#quote button');await p.click('#deals summary')
await p.fill('[name=ref]','Interno contrato teste');await p.click('#deals form button');await p.waitForFunction(()=>data.clients[0].revision===3)
await p.click('#deals summary');await p.selectOption('[name=kind]','Recebimento');await p.fill('[name=value]','80');await p.fill('[name=ref]','Interno 2');await p.click('#deals form button');await p.waitForFunction(()=>data.clients[0].revision===4)
await p.click('#deals summary');assert.match(await p.innerText('#deals'),/57,25/)
await p.evaluate(()=>{window.print=()=>{window.documento=document.querySelector('#paper').innerHTML}})
await p.getByText('Proposta / PDF').click();let doc=await p.evaluate(()=>window.documento);assert(doc.includes('137,25')&&!doc.includes('Interno')&&!doc.includes('Dado interno'))
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
await p.check('#canAnswer');await p.click('#toggle');await p.waitForSelector('#share')
let q=await ctx.newPage();q.on('dialog',d=>d.accept(d.type()==='prompt'?'Trocar cor':undefined));q.on('pageerror',e=>errors.push(e.message))
await q.goto(await p.inputValue('#share'));await q.getByText('Solicitar correção').click();await q.getByText(/Trocar cor/).waitFor();assert(!JSON.stringify(await q.evaluate(()=>data)).includes('Interno'))
await p.click('#refresh');await p.getByText(/Correção solicitada/).waitFor()
assert.equal(db.items[0].decisions[0].note,'Trocar cor');assert.deepEqual(errors,[])
console.log('OK • API + navegador (armazenamento simulado) • cadastro, proposta, contrato, baixa parcial, saldo, privacidade da impressão, pedido de correção, 360 px')
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
