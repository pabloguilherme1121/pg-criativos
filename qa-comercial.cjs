const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright')
;(async()=>{const b=await chromium.launch();try{
for(let width of [360,1280]){
const p=await b.newPage({viewport:{width,height:850},acceptDownloads:true}),errors=[]
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4000)
const origin=process.argv[2]||'https://teste.invalid/'
if(!process.argv[2])await p.route('**/*',r=>{let u=new URL(r.request().url());if(u.host!=='teste.invalid')return r.abort();let f=path.resolve('public','.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(path.resolve('public')+path.sep)||!fs.existsSync(f))return r.abort();return r.fulfill({path:f})})
await p.goto(origin)
const links=await p.locator('.fabgrid a').evaluateAll(x=>x.map(a=>a.href))
assert.equal(new Set(links).size,18)
assert.deepEqual(new Set(links),new Set(await p.locator('#catalog a').evaluateAll(x=>x.map(a=>a.href))))
const l=s=>p.locator(s),click=s=>l(s).click(),txt=s=>l(s).innerText(),fill=(s,v)=>l(s).fill(v)

await p.goto(origin+'#fabrica')
await p.waitForFunction(()=>document.querySelectorAll('.fabgrid button').length===18)
await p.getByRole('button',{name:'Logística',exact:true}).click()
assert.equal(await l('.fabgrid a:visible').count(),2)
await l('.fabgrid button:visible').first().click()
await click('#brief summary')
assert.match(await p.inputValue('#requestText'),/FreteCerto/)
await p.reload();await p.waitForFunction(()=>document.querySelector('#quantity').textContent==='1')
if(!await l('#brief').evaluate(d=>d.open))await click('#brief summary')
await click('#clearRequest');assert.equal(await txt('#quantity'),'0')
assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
assert.deepEqual(errors,[])
await l('#brief summary').click()
await l('#fabrica').evaluate(e=>e.scrollIntoView())
if(process.env.PG_SHOTS)await p.screenshot({path:process.env.PG_SHOTS+'/vitrine-'+width+'.jpg'})
console.log('OK',width,'filtro, proposta, sessão, limpeza')
await p.close()
}
}finally{await b.close()}})()
