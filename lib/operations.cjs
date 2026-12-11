const {randomUUID}=require('node:crypto')
const check=(ok,code=400)=>{if(!ok)throw Object.assign(Error('invalid'),{code})}
const text=(s,max=200)=>{check(typeof s==='string'&&s.trim().length<=max);return s.trim()}
const required=(s,n)=>{const v=text(s,n);check(v);return v}
const day=s=>{check(typeof s==='string'&&/^20\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s);return s}
const money=n=>{check(Number.isSafeInteger(n)&&n>0&&n<1000000000);return n}
const group=x=>x.group||x.id
const version=x=>x.version||1
function detail(x){
 return {version:version(x),round:x.round||0,decision:x.decisions?.findLast(d=>d.round===(x.round||0))||null}
}
function feedback(x,c,b){
 check(x&&c?.enabled&&c.feedback===true&&x.client===c.id&&x.status==='aprovados',403)
 check(detail(x).round===b.round&&!detail(x).decision,409)
 check(['aceita','corrigir'].includes(b.choice))
 const note=b.choice==='corrigir'?required(b.note,500):text(b.note||'',500)
 ;(x.decisions??=[]).push({choice:b.choice,note,round:b.round,at:new Date().toISOString()})
}
function nextVersion(items,client,parent){
 if(!parent)return {}
 const prev=items.find(x=>x.id===parent)
 check(prev&&prev.client===client&&prev.status!=='enviando')
 check(!items.some(x=>group(x)===group(prev)&&version(x)>version(prev)),409)
 return {group:group(prev),version:version(prev)+1}
}
function release(items,x){
 for(const old of items)if(old!==x&&group(old)===group(x)&&old.status==='aprovados'){
  check(version(old)<version(x),409)
  old.status='arquivados'
 }
 x.round=(x.round||0)+1
}
function business(c,b){
 check(c,404)
 check((c.revision||0)===b.revision,409)
 const at=new Date().toISOString()
 if(b.action==='profile'){
  check(['Prospecção','Contato','Proposta','Negociação','Cliente','Pausado','Perdido'].includes(b.stage))
  c.profile={stage:b.stage,contact:text(b.contact,120),next:text(b.next),follow:b.follow?day(b.follow):'',at}
 }else if(b.action==='quote'){
  const monthly=b.monthly===true
  const deal={id:randomUUID(),scope:required(b.scope,1200),amount:money(b.amount),due:day(b.due),valid:day(b.valid),monthly,at,events:[]}
  check(deal.valid<=deal.due)
  ;(c.deals??=[]).push(deal)
 }else if(b.action==='event'){
  const d=c.deals?.find(d=>d.id===b.deal)
  check(d&&['Contrato','Recebimento','Entrega','Cancelamento','Renovação','Estorno'].includes(b.kind))
  const e={kind:b.kind,ref:required(b.ref,160),date:day(b.date),at}
  check(!d.events.some(z=>z.kind===e.kind&&z.ref.toLowerCase()===e.ref.toLowerCase()),409)
  if(['Recebimento','Estorno'].includes(e.kind)){
   e.value=money(b.value)*(e.kind==='Estorno'?-1:1)
   check(d.events.reduce((s,v)=>s+(v.value||0),0)+e.value>=0)
  }
  if(e.kind==='Renovação')check(d.monthly&&d.events.some(x=>x.kind==='Contrato')&&!d.events.some(x=>x.kind==='Cancelamento'))
  if(e.kind==='Contrato')check(!d.events.some(x=>x.kind==='Contrato'||x.kind==='Cancelamento'),409)
  d.events.push(e)
 }else check(false)
 c.revision=(c.revision||0)+1
}
module.exports={business,feedback,detail,nextVersion,release,group,version}
