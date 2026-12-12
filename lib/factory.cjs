const products=require('../public/products.js')
const check=(ok,code=400)=>{if(!ok)throw Object.assign(Error('invalid'),{code})}
function configure(c,b){
 check(c,404)
 check((c.revision||0)===b.revision,409)
 const prior=c.portfolio||{apps:[],brand:c.name,color:'#153732',shared:false}
 let next
 if(b.action==='restorePortfolio'){
  check(c.previous,409)
  next={...c.previous,shared:false}
 }else{
  check(typeof b.brand==='string'&&b.brand.trim()&&b.brand.length<=70)
  check(typeof b.color==='string'&&/^#[0-9a-f]{6}$/i.test(b.color))
  check(typeof b.shared==='boolean'&&Array.isArray(b.apps)&&b.apps.length<=products.length)
  const ids=new Set()
  const apps=b.apps.map(x=>{
   check(Number.isInteger(x?.id)&&products[x.id]&&!ids.has(x.id))
   ids.add(x.id)
   check(['Prospecção','Demonstração','Piloto','Ativo','Pausado'].includes(x.stage))
   check(typeof x.due==='string'&&(!x.due||(/^20\d\d-\d\d-\d\d$/.test(x.due)&&Number.isFinite(Date.parse(x.due))&&new Date(x.due).toISOString().slice(0,10)===x.due)))
   check(typeof x.note==='string'&&x.note.length<=180)
   if(x.monthly!==undefined)check(Number.isSafeInteger(x.monthly)&&x.monthly>=0&&x.monthly<=99999999)
   return {...(x.monthly!==undefined?{monthly:x.monthly}:{}),id:x.id,stage:x.stage,due:x.due,note:x.note.trim()}
  })
  const logo=b.logo??prior.logo
  if(logo)check(typeof logo==='string'&&logo.length<=10000&&/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(logo))
  next={...(logo?{logo}:{}),brand:b.brand.trim(),color:b.color,shared:b.shared,apps}
 }
 c.previous=prior
 c.portfolio=next
 c.revision=(c.revision||0)+1
}
function visible(c){
 const p=c.portfolio
 if(!p?.shared)return
 return {brand:p.brand,color:p.color,apps:p.apps.filter(a=>['Demonstração','Piloto','Ativo'].includes(a.stage)).map(a=>a.id)}
}
module.exports={configure,visible}
const {randomUUID}=require('node:crypto')
function followup(c,b){
 check(c,404)
 check((c.revision||0)===b.revision,409)
 check(c.portfolio?.apps.some(x=>x.id===3&&['Piloto','Ativo'].includes(x.stage)),403)
 const rows=c.returns||[]
 check(typeof b.day==='string'&&/^20\d\d-\d\d-\d\d$/.test(b.day)&&Number.isFinite(Date.parse(b.day))&&new Date(b.day).toISOString().slice(0,10)===b.day)
 check(typeof b.note==='string'&&b.note.trim()&&b.note.length<=140)
 const at=new Date().toISOString()
 const event={at,day:b.day,note:b.note.trim(),status:b.status}
 if(b.id===undefined){
  check(b.status==='Pendente'&&typeof b.ref==='string'&&b.ref.trim()&&b.ref.length<=60)
  check(rows.length<200,413)
  check(!rows.some(r=>r.ref.toLowerCase()===b.ref.trim().toLowerCase()),409)
  rows.push({ref:b.ref.trim(),id:randomUUID(),events:[event]})
  c.returns=rows
 }else{
  const r=rows.find(x=>x.id===b.id)
  check(r,404)
  check(['Pendente','Venda informada','Encerrado'].includes(b.status))
  const last=r.events.at(-1)
  check(last.status==='Pendente'&&(last.day!==event.day||last.note!==event.note||last.status!==event.status),409)
  check(r.events.length<40,413)
  r.events.push(event)
 }
 c.revision++
}
module.exports.followup=followup
