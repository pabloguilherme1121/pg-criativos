const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright')
;(async()=>{const b=await chromium.launch();try{
for(let width of [360,1280]){
const p=await b.newPage({viewport:{width,height:850},acceptDownloads:true}),errors=[]
p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4000)
const origin=process.argv[2]||'https://teste.invalid/'
if(!process.argv[2])await p.route('**/*',r=>{let u=new URL(r.request().url());if(u.host!=='teste.invalid')return r.abort();let f=path.resolve('public','.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(path.resolve('public')+path.sep)||!fs.existsSync(f))return r.abort();return r.fulfill({path:f})})
await p.goto(origin)
const links=await p.locator('.fabgrid a[href^="/linha2/"]').evaluateAll(x=>x.map(a=>a.href))
assert.equal(links.length,6)
assert.equal(await p.locator('#catalog a').count(),18)
for(const [i,url] of links.entries()){
 await p.goto(url)
 const click=s=>p.locator(s).click(),txt=s=>p.locator(s).innerText(),fill=(k,v)=>p.locator('#update [name='+k+']').fill(v)
 const advance=()=>click('#update button')
 try{
 await click('#sample');await click('#create button');await click('#create button')
 assert.match(await txt('#msg'),/já cadastrado/)
 assert.equal(await p.locator('#pick option').count(),1)
 const summary=()=>txt('#summary')
 if(i===0){
 assert.match(await summary(),/63,15/)
 for(let j=0;j<3;j++)await advance()
 assert.match(await summary(),/Concluído/)
 }else if(i===1){
 await advance();await fill('ref','S-1');await advance();assert.match(await txt('#msg'),/já registrada/)
 await fill('ref','S-2');await fill('day','2099-01-01');await advance()
 assert.match(await txt('#history'),/Dentro do prazo[\s\S]*Após o prazo/)
 }else if(i===2){
 await fill('due','2000-01-01');await advance();assert.match(await txt('#msg'),/posterior/)
 await fill('due','2099-01-01');await advance();assert.match(await summary(),/01\/01\/2099/)
 }else if(i===3){
 const id=(await summary()).split('\n')[0]
 if(process.env.QR_TEST){
 const pixels=await p.locator('canvas').evaluate(c=>[c.width,Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data)])
 assert.equal(require('jsqr')(Uint8ClampedArray.from(pixels[1]),pixels[0],pixels[0]).data,id)
 }
 await p.locator('#update select').selectOption('Pendência');await advance();await advance()
 assert.match(await txt('#msg'),/posterior/);assert.match(await summary(),/Pendência/)
 await p.locator('#create [name=name]').fill('B');await click('#create button')
 await p.locator('#tag input[type=text],#tag input:not([type])').fill(id);await click('#tag button')
 assert((await summary()).includes(id))
 }else if(i===4){
 await advance();await p.locator('#update select').selectOption('Falha');await advance();await advance();await advance()
 assert.match(await summary(),/Entregue/);assert.equal(await p.locator('#update button').count(),0)
 }else{
 await fill('day','2028-02-01');await advance()
 assert.match(await summary(),/02\/03\/2028/);await fill('day','2028-02-01');await advance();assert.match(await txt('#msg'),/posterior/)
 }
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 assert.deepEqual(errors,[]);console.log('OK',width,url)
 }catch(e){console.log('FAIL',url,errors,await txt('#msg'),e.message.slice(0,180));process.exitCode=1;errors.length=0}
}
await p.close()
}
}finally{await b.close()}})()

