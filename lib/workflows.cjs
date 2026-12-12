const {randomUUID}=require('node:crypto')
function check(ok,code=400){if(!ok)throw Object.assign(Error('invalid'),{code})}
function txt(v,n=100){check(typeof v==='string'&&v.trim()&&v.length<=n);return v.trim()}
function day(s){check(typeof s==='string'&&/^20\d\d-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s);return s}
function num(n,limit=99999999,min=1){check(Number.isSafeInteger(n)&&n>=min&&n<=limit);return n}
const ids=[3,6,4,8,15,5,14,11,10,9]
function allowed(c){return ids.filter(id=>c.portfolio?.apps.some(x=>x.id===id&&['Ativo','Piloto'].includes(x.stage)))}
function slot(d,rows,id){
 const date=day(d.date),time=txt(d.time,5),duration=num(d.duration,720)
 check(/^([01]\d|2[0-3]):[0-5]\d$/.test(time))
 const start=Number(time.slice(0,2))*60+Number(time.slice(3))
 check(start+duration<=1440)
 const worker=txt(d.worker).toLowerCase()
 check(!rows.some(r=>r.id!==id&&r.worker===worker&&r.date===date&&['Agendado','Confirmado','Aberto','Solicitado','Em execução'].includes(r.status)&&start<r.start+r.duration&&r.start<start+duration),409)
 return {date,time,start,duration,worker}
}
function create(app,d,rows){
 const ref=txt(d.ref,60)
 check(!rows.some(x=>x.ref.toLowerCase()===ref.toLowerCase()),409)
 const r={ref,id:randomUUID(),app,description:txt(d.description,180),history:[]}
 if(app===3)Object.assign(r,{owner:txt(d.owner),date:day(d.date),status:'Pendente'})
 if(app===6){
  check(Array.isArray(d.lines)&&d.lines.length>0&&d.lines.length<=30)
  r.lines=d.lines.map(x=>({name:txt(x?.name),qty:num(x.qty,999),price:num(x.price)}))
  const sub=r.lines.reduce((s,x)=>s+x.qty*x.price,0)
  r.discount=num(d.discount,sub,0);r.extra=num(d.extra,99999999,0)
  r.total=num(sub-r.discount+r.extra,9999999999);r.date=day(d.date);r.status='Proposta'
 }
 if(app===4)Object.assign(r,slot(d,rows),{status:'Agendado'})
 if(app===8)Object.assign(r,{date:day(d.date),status:'Recebida'})
 if(app===15)Object.assign(r,{date:day(d.date),interval:num(d.interval,365),status:'Programada'})
 if(app===5||app===9)Object.assign(r,slot(d,rows),{place:txt(d.place),status:app===5?'Aberto':'Solicitado'})
 if(app===14)Object.assign(r,{date:day(d.date),place:txt(d.place),owner:txt(d.owner),status:'Programada'})
 if(app===11){
  const start=day(d.startDate),end=day(d.date);check(start<=end)
  Object.assign(r,{date:end,startDate:start,status:'Registrada'})
 }
 if(app===10){
  const km=num(d.km,10000000),kg=num(d.kg,10000000)
  const total=1500+Math.round((km*270+kg*35)/100)
  Object.assign(r,{date:day(d.date),origin:txt(d.origin),place:txt(d.place),km,kg,total,status:'Solicitado'})
 }
 return r
}
const paths={
 5:{Aberto:['Agendado','Cancelado'],Agendado:['Em execução','Remarcar','Cancelado'],'Em execução':['Concluído']},
 14:{Programada:['Em rota','Cancelada'],'Em rota':['Entregue','Falha'],Falha:['Nova tentativa','Cancelada']},
 11:{Registrada:['Solicitação'], 'Em análise':['Atendida','Recusada'],Atendida:['Solicitação'],Recusada:['Solicitação']},
 10:{Solicitado:['Cotado','Cancelado'],Cotado:['Aceito','Cancelado'],Aceito:['Em trânsito','Cancelado'],'Em trânsito':['Concluído']},
 9:{Solicitado:['Confirmado','Remarcar','Cancelado'],Confirmado:['Em execução','Remarcar','Cancelado'],'Em execução':['Concluído']},
 3:{Pendente:['Retornar','Venda informada','Encerrado']},
 6:{Proposta:['Aceita','Recusada']},
 4:{Agendado:['Confirmado','Remarcar','Cancelado'],Confirmado:['Concluído','Remarcar','Cancelado']},
 8:{Recebida:['Orçada'],Orçada:['Autorizada','Recusada'],Autorizada:['Em execução'],'Em execução':['Concluída'],'Concluída':['Entregue']},
 15:{Programada:['Registrar visita','Encerrado']}
}
function choices(r){return paths[r.app][r.status]||[]}
function apply(app,d,rows,user){
 const r=d.id?rows.find(x=>x.id===d.id):create(app,d,rows)
 check(r&&r.app===app,404)
 const at=new Date().toISOString(),event={at,by:user.name,operator:user.id,step:'Cadastro',note:r.description}
 if(d.id){
  check(choices(r).includes(d.step),409)
  event.step=d.step;event.note=txt(d.note,180)
  if(d.step==='Retornar')r.date=day(d.date)
  else if(d.step==='Remarcar'){Object.assign(r,slot(d,rows,r.id));r.status=r.app===9?'Solicitado':'Agendado'}
  else if(d.step==='Nova tentativa'){r.date=day(d.date);r.status='Em rota'}
  else if(d.step==='Solicitação'){
   const ref=txt(d.claim,60),claimDay=day(d.date)
   check(claimDay>=r.startDate)
   check(!r.history.some(h=>h.claim?.toLowerCase()===ref.toLowerCase()),409)
   event.claim=ref;event.done=claimDay
   event.note=ref+' • '+(claimDay<=r.date?'Dentro do prazo':'Após o prazo')+' • '+event.note
   r.status='Em análise'
  }
  else if(d.step==='Registrar visita'){
   const done=day(d.date)
   check(!r.last||done>r.last,409)
   r.last=done;event.done=done
   r.date=day(new Date(Date.parse(done)+r.interval*86400000).toISOString().slice(0,10))
  }else{
   if(d.step==='Orçada'||d.step==='Cotado')r.total=num(d.total)
   r.status=d.step
  }
 }
 r.history.push({...event,date:r.date,time:r.time,worker:r.worker})
 return r
}
module.exports={check,txt,allowed,apply,choices}
