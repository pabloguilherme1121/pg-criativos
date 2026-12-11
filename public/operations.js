const real=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const fmt=d=>d?d.split('-').reverse().join('/'):'—'
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date())
const html=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const stages=['Prospecção','Contato','Proposta','Negociação','Cliente','Pausado','Perdido']
const options=arr=>arr.map(v=>'<option>'+v+'</option>').join('')
function feedbackCard(card,x){
 card.append(element('p','Versão '+x.version))
 if(!guest&&x.decisions.length){
  const h=element('details','');h.append(element('summary','Respostas do cliente ('+x.decisions.length+')'))
  for(const d of x.decisions)h.append(element('p',new Date(d.at).toLocaleString('pt-BR')+' · '+(d.choice==='aceita'?'Aprovada':'Correção')+' • '+d.note))
  card.append(h)
 }
 if(x.decision)card.append(element('p',x.decision.choice==='aceita'?'✓ Cliente aprovou':'Correção solicitada • '+x.decision.note))
 if(guest&&data.feedback&&!x.decision){
  for(const [choice,name] of [['aceita','Aprovar versão'],['corrigir','Solicitar correção']])card.append(button(name,async()=>{
   const note=choice==='corrigir'?prompt('O que deve ser corrigido nesta versão?'):''
   if(note===null)return
   if(choice==='corrigir'&&!note.trim())throw Error('Descreva a correção solicitada.')
   if(!confirm(name+' '+x.version+' de “'+x.name+'”? A resposta será registrada para o titular do link.'))return
   render(await api('feedback',{id:x.id,round:x.round,choice,note}))
  }))
 }
}
function paperwork(c,d,internal){
 const el=$('paper')
 el.innerHTML=`<small>PG CRIATIVOS • PABLO GUILHERME</small><h1>${internal?'Relatório de produção':'Proposta comercial'}</h1><h2>${html(c.name)}</h2><p>Emitido em ${fmt(today())}</p>`
 if(internal){
  const items=data.items.filter(x=>x.client===c.id)
  el.append(element('h3','Peças e revisões'))
  for(const x of items)el.append(element('p',x.name+' / v'+x.version+' • '+labels[x.status]+' • '+(x.decision?.choice||'Sem resposta')))
  el.append(element('h3','Propostas e registros internos'))
  for(const q of c.deals){
   el.append(element('p',q.scope+' • '+real(q.amount)+(q.monthly?' / mês':'')+' • previsão '+fmt(q.due)))
   for(const e of q.events)el.append(element('p',fmt(e.date)+' · '+e.kind+' · '+e.ref+(e.value?' · '+real(e.value):'')))
  }
 }else{
  el.append(element('small','REFERÊNCIA '+d.id.slice(0,8).toUpperCase()),element('h3','Escopo da entrega'),element('p',d.scope),element('h3','Investimento'),element('p',real(d.amount)+(d.monthly?' por mês':' em parcela única')),element('p','Proposta válida até '+fmt(d.valid)+' • Entrega prevista para '+fmt(d.due)),element('p','A execução depende de confirmação do escopo e das condições de pagamento entre as partes.'))
 }
 document.body.classList.add('printing')
 try{window.print()}finally{document.body.classList.remove('printing');el.replaceChildren()}
}
function operations(c){
 if(guest)return
 const root=$('ops');root.replaceChildren();root.hidden=!c
 $('parentVersion').replaceChildren(new Option('Nova peça',''))
 $('permit').hidden=!c||!!c.token
 if(!c)return
 const all=data.items.filter(x=>x.client===c.id)
 for(const x of all)if(x.status!=='enviando'&&!all.some(y=>y.group===x.group&&y.version>x.version))$('parentVersion').add(new Option(x.name+' • próxima v'+(x.version+1),x.id))
 const p=c.profile||{}
 const jobs=data.clients.flatMap(z=>z.deals.map(d=>({...d,owner:z})))
 const active=d=>!d.events.some(e=>e.kind==='Cancelamento')
 const watch=jobs.filter(d=>active(d)&&!d.events.some(e=>e.kind==='Entrega'))
 const pending=data.clients.filter(z=>z.profile?.follow&&z.profile.follow<=today()&&!['Pausado','Perdido'].includes(z.profile.stage))
 const contacts=data.clients.map(z=>({id:z.id,name:z.name,stage:z.profile?.stage||'Prospecção',follow:z.profile?.follow||''}))
 const total=jobs.reduce((n,d)=>n+d.events.reduce((v,e)=>v+(e.value||0),0),0)
 const monthly=jobs.filter(d=>d.monthly&&active(d)&&d.events.some(e=>e.kind==='Contrato')).reduce((n,d)=>n+d.amount,0)
 root.innerHTML=`<div class="ribbon"><div>Retornos vencidos ou hoje<b>${pending.length}</b></div><div>Datas em aberto<b>${watch.length}</b></div><div>Recebido líquido registrado<b>${real(total)}</b></div><div>Contratos mensais ativos<b>${real(monthly)}</b></div></div>
 <details><summary>Agenda geral e prospecção</summary><div id="agenda"></div></details>
 <details><summary>Cadastro e próximo contato • ${html(c.name)}</summary>
 <form id="perfil"><div class=row><label>Etapa<select name=stage>${options(stages)}</select></label><label>Contato profissional<input name=contact maxlength=120 value="${html(p.contact)}"></label></div><div class=row><label>Próximo passo<input name=next maxlength=200 value="${html(p.next)}"></label><label>Retorno<input type=date name=follow value="${html(p.follow)}"></label></div><button>Salvar cadastro</button></form></details>
 <details><summary>Preparar orçamento</summary><form id="quote"><label>Serviço e condições<textarea name=scope required maxlength=1200></textarea></label><div class=row><label>Preço em reais<input type=number min=0.01 step=0.01 required name=amount></label><label>Periodicidade<select name=period><option>Única</option><option>Mensal</option></select></label></div><div class=row><label>Validade<input type=date required name=valid></label><label>Entrega prevista<input type=date name=due required></label></div><button>Salvar proposta</button></form></details>
 <div id=deals></div><button id=report>Relatório interno / PDF</button><p>Registros manuais. Sem pagamentos, cobranças, assinaturas digitais ou mensagens automáticas. Para gerar um PDF, selecione Salvar como PDF na impressão.</p>`
 for(const z of contacts.sort((a,b)=>(a.follow||'z').localeCompare(b.follow||'z'))){
  $('agenda').append(button(z.name+' · '+z.stage+' · '+fmt(z.follow),async()=>{$('clients').value=z.id;draw()}))
 }
 for(const j of watch.sort((a,b)=>a.due.localeCompare(b.due)))$('agenda').append(element('p',(j.due<today()?'Data vencida • ':'Previsão • ')+fmt(j.due)+' · '+j.owner.name+' · '+j.scope.slice(0,90)))
 $('report').onclick=()=>paperwork(c,null,true)
 $('perfil').elements.stage.value=p.stage||stages[0]
 function submit(f,action,extra={}){
  f.onsubmit=e=>{e.preventDefault();run(async()=>{
   const obj=Object.fromEntries(new FormData(f))
   if(action==='quote'){obj.amount=Math.round(Number(obj.amount)*100);obj.monthly=obj.period==='Mensal'}
   if(action==='event')obj.value=Math.round(Number(obj.value)*100)
   render(await api(action,{...obj,...extra,client:c.id,revision:c.revision}),c.id)
   msg('Registro salvo no Estúdio.')
  })}
 }
 submit($('perfil'),'profile');submit($('quote'),'quote')
 for(const d of c.deals.slice().reverse()){
  const row=element('details',''),paid=d.events.reduce((s,e)=>s+(e.value||0),0)
  const isContract=d.events.some(e=>e.kind==='Contrato')
  const delivered=d.events.some(e=>e.kind==='Entrega')
  row.append(element('summary',d.scope.slice(0,46)+' • '+real(d.amount)+(d.monthly?'/mês':'')+' · '+(!active(d)?'Encerrado':delivered?'Entregue':isContract?'Contratado':'Proposta')))
  row.append(element('p',d.scope),element('p','Validade '+fmt(d.valid)+' · Entrega '+fmt(d.due)+' · Recebido '+real(paid)+(d.monthly?'':' · Saldo '+real(d.amount-paid))),button('Proposta / PDF',async()=>paperwork(c,d,false)))
  for(const e of d.events)row.append(element('p',fmt(e.date)+' • '+e.kind+' • '+e.ref+(e.value?' • '+real(e.value):'')))
  const f=document.createElement('form')
  f.innerHTML=`<div class=row><label>Registrar<select name=kind>${options(['Contrato','Recebimento','Estorno','Entrega',...(d.monthly?['Renovação']:[]),'Cancelamento'])}</select></label><label>Data<input name=date type=date value="${today()}" required></label><label>Referência ou comprovante<input name=ref maxlength=160 required></label><label hidden>Valor em reais<input name=value type=number min=0.01 step=0.01></label></div><button>Registrar evento</button>`
  f.elements.kind.onchange=()=>{let pay=['Recebimento','Estorno'].includes(f.elements.kind.value);f.elements.value.required=pay;f.elements.value.parentElement.hidden=!pay;f.elements.value.disabled=!pay}
  f.elements.kind.onchange();submit(f,'event',{deal:d.id});row.append(f);$('deals').append(row)
 }
}
