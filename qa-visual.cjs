const {chromium}=require('playwright'),fs=require('fs'),path=require('path')
;(async()=>{const b=await chromium.launch()
try{for(const width of [320,360,390,412,768,1280,1920]){
const p=await b.newPage({viewport:{width,height:width===360?800:850},reducedMotion:'reduce'})
const origin=process.argv[3]||'https://teste.invalid/'
if(!process.argv[3])await p.route('**/*',r=>{let u=new URL(r.request().url());const f=path.resolve('public','.'+(u.pathname==='/'?'/index.html':u.pathname));return u.host==='teste.invalid'&&f.startsWith(path.resolve('public')+path.sep)&&fs.existsSync(f)?r.fulfill({path:f}):r.abort()})
await p.goto(origin)
const links=await p.locator('.fabgrid a').evaluateAll(aa=>aa.map(a=>a.href))
if(links.length!==18)throw Error()
for(const [i,url] of links.entries()){
await p.goto(url);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(80)
const metrics=await p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,...[...document.querySelectorAll('input,button,select')].filter(e=>e.offsetHeight&&e.offsetHeight<40).map(e=>e.id||e.name||e.innerText.slice(0,12))])
console.log(width,i,JSON.stringify(metrics))
await p.screenshot({path:process.argv[2]+'/'+width+'-'+i+'.jpg',quality:82,animations:'disabled'})
}await p.close()}}finally{await b.close()}})()
