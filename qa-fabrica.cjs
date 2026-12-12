const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright')
;(async()=>{const b=await chromium.launch();try{
for(let width of [360,1280]){
const p=await b.newPage({viewport:{width,height:850},acceptDownloads:true}),errors=[]
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4000)
const origin=process.argv[2]||'https://teste.invalid/'
if(!process.argv[2])await p.route('**/*',r=>{let u=new URL(r.request().url());if(u.host!=='teste.invalid')return r.abort();let f=path.resolve('public','.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(path.resolve('public')+path.sep)||!fs.existsSync(f))return r.abort();return r.fulfill({path:f})})
await p.goto(origin)
const links=await p.locator('.fabgrid a[href^="/fabrica/"]').evaluateAll(x=>x.map(a=>a.href))
assert.equal(links.length,6)
for(const url of links){
 await p.goto(url)
 const l=s=>p.locator(s),click=s=>l(s).click(),txt=s=>l(s).innerText()
 try{
 assert.equal(await l('.pgback').count(),1)
 if(url.includes('pedidoexpress')){
 await click('#plus0');await click('#plus1');await click('#minus1')
 await l('#delivery').selectOption('600');await click('#finish')
 assert.match(await txt('#result'),/38,90/);assert(await l('#finish').isDisabled())
 }else if(url.includes('orcapro')){
 await l('input[name=description]').fill('Teste');await l('[name=quantity]').fill('3');await l('[name=price]').fill('12,35')
 await click('button[type=submit]');assert.match(await txt('#grand-total'),/37,05/);assert(await l('#print-quote').isEnabled())
 }else if(url.includes('tecos')){
 for(let i=0;i<8&&await l('#advance').isEnabled();i++)await click('#advance')
 assert(await l('#receipt').isVisible());assert(await l('#print').isEnabled())
 }else{
 for(let i=0;i<2;i++){await click('#sample');await click('#new-record button[type=submit]')}
 assert.equal(await l('.receipt-link').count(),1)
 for(let i=0;i<3;i++)await click('#records button.primary')
 await click('.receipt-link');assert.match(await txt('dialog'),/conclu/i);await click('dialog button')
 }
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 assert.deepEqual(errors,[])
 console.log('OK',width,url)
 }catch(e){console.log(url,errors,await l('#feedback').count()?await txt('#feedback'):'',e.message.slice(0,180));process.exitCode=1;errors.length=0}
}
await p.close()
}
}finally{await b.close()}})()


