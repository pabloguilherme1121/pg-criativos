const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright')
;(async()=>{const b=await chromium.launch();try{
for(let width of [360,1280]){
const p=await b.newPage({viewport:{width,height:850},acceptDownloads:true}),errors=[]
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4000)
const origin=process.argv[2]||'https://teste.invalid/'
if(!process.argv[2])await p.route('**/*',r=>{let u=new URL(r.request().url());if(u.host!=='teste.invalid')return r.abort();let f=path.resolve('public','.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(path.resolve('public')+path.sep)||!fs.existsSync(f))return r.abort();return r.fulfill({path:f})})
const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+p.url())
await p.goto(origin);await p.waitForSelector('#grid article');await fits();assert.equal(await p.locator('#grid article').count(),4)
if(!process.argv[2])await p.screenshot({path:'../../work/pg'+width+'.png'})
await p.locator('#grid button').first().click();await p.waitForFunction(()=>document.querySelector('#media img')?.naturalWidth===1080);await p.click('#close')
await p.locator('#grid a[href="#app24"]').first().click();await p.waitForSelector('.item');assert.equal(await p.locator('.item').count(),20);await fits()
await p.selectOption('#dep','Feminino');await p.selectOption('#color','Coral');await p.selectOption('#size','G');await p.locator('.item button').first().click();assert.match(await p.inputValue('#summary'),/Camiseta · Coral · G/);await p.click('#lines button');assert.equal(await p.inputValue('#summary'),'')
for(let id of [26,27]){await p.goto(origin+'#app'+id);await p.waitForSelector('#ref');await p.fill('#ref','X-1');await p.click('#form button');await fits();await p.fill('#ref','X-1');await p.click('#form button');assert.match(await p.innerText('#msg'),/já/);if(id===26)await p.locator('#rows button').first().click();else await p.selectOption('#Etapa0','Pronto para retirada');assert.match(await p.inputValue('#report'),id===26?/Pendentes: 0/:/Prontos: 1/)}
await p.goto(origin+'#arquivo');await p.waitForSelector('#tag');await fits()
const file={name:'amostra.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')}
await p.setInputFiles('#files',[file,file]);await p.waitForSelector('#library article');await p.reload();await p.waitForSelector('#library article');assert.equal(await p.locator('#library article').count(),1);await p.locator('#library button').click();let dl=p.waitForEvent('download');await p.click('#save');assert(fs.readFileSync(await(await dl).path()).equals(file.buffer))
await p.goto(origin+'01.html');await p.waitForSelector('#filter');await fits();assert.deepEqual(errors,[]);console.log(width,origin,'OK galeria, arte, APP-24/26/27/01, acervo persistente, deduplicação e download');await p.close()
}}finally{await b.close()}})()

