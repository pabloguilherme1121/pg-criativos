'use strict'
const $=id=>document.getElementById(id)
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
const money=n=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const fmt=s=>s.split('-').reverse().join('/')
let key='',state,selected,timer,busy=false,generation=0
function add(parent,tag,text=''){const el=document.createElement(tag);el.textContent=text;parent.append(el);return el}
function button(parent,title,handler){const el=add(parent,'button',title);el.type='button';el.onclick=handler;return el}
function notice(text,error=false){$('msg').className=error?'error':'';$('msg').textContent=text}
function logout(){
 generation++;key='';state=null;selected=null;clearTimeout(timer)
 $('gate').hidden=false;$('desk').hidden=true;$('login').reset()
 for(const id of ['who','company','tabs','area','daily'])$(id).replaceChildren()
 notice('')
}
function idle(){clearTimeout(timer);if(key)timer=setTimeout(logout,1200000)}
for(const e of ['keydown','pointerdown'])document.addEventListener(e,idle)
window.addEventListener('pagehide',logout)
$('exit').onclick=logout
async function request(payload){
 if(busy)return
 busy=true
 const epoch=generation
 notice('Aguarde…')
 try{
  const r=await fetch('/api/studio',{method:'POST',cache:'no-store',redirect:'error',headers:{Authorization:'Operator '+key,'Content-Type':'application/json'},body:JSON.stringify(payload)})
  const response=await r.json()
  if(epoch!==generation)return
  if(!r.ok){
   if(r.status===401||r.status===403||!state)logout()
   notice(({401:'Chave inválida ou revogada.',403:'Acesso indisponível. Entre novamente.',409:'Registro repetido, horário ocupado ou versão alterada. Atualize e confira os dados.',413:'Limite de armazenamento alcançado. Consulte a administração.',400:'Confira os campos, datas e valores.'})[r.status]||'Serviço indisponível.',true)
   return
  }
  state=response;idle();render()
  notice(payload.action==='record'?'Registro salvo • versão '+state.revision:'')
 }catch{if(epoch===generation)notice('Falha na conexão. Atualize para confirmar a última operação.',true)}
 finally{busy=false}
}
const refresh=()=>request({action:'workspace'})
$('refresh').onclick=refresh
$('login').onsubmit=e=>{e.preventDefault();if(busy)return;key=$('secret').value.trim();$('secret').value='';refresh()}
function field(form,name,label,type='text',value='',max=100){
 const l=add(form,'label',label),el=add(l,'input')
 el.name=name;el.type=type;el.required=true;el.value=value;el.maxLength=max
 if(type==='date'){el.min='2000-01-01';el.max='2099-12-31'}
 if(type==='number'){el.min='1';el.step='1'}
 return el
}
function cash(f,key,title,value='',min='0.01'){
 const e=field(f,key,title,'number',value);e.step='0.01';e.min=min;e.max='999999.99';return e
}
const cents=v=>Math.round(Number(v)*100)
function dateField(f,label='Data',d=today()){return field(f,'date',label,'date',d)}
function appointment(f,r){
 if(state.roster){
  const s=add(add(f,'label','Profissional'),'select');s.name='worker';s.required=true
  s.add(new Option(state.staff.length?'Selecione':'Sem profissionais ativos',''))
  for(const name of state.staff)s.add(new Option(name,name))
  if(r&&state.staff.includes(r.worker))s.value=r.worker
 }else field(f,'worker','Profissional','text',r?.worker)
 field(f,'time','Início • Brasília','time',r?.time||'09:00')
 const minutes=field(f,'duration','Duração em minutos','number',r?.duration||60);minutes.max=720
}
function lines(f){
 const list=add(f,'div')
 const total=add(f,'h3')
 function update(){
  const sub=[...list.children].reduce((s,x)=>s+cents(x.querySelector('[name=price]').value)*Number(x.querySelector('[name=qty]').value),0)
  total.textContent='Total • '+money(sub-cents(f.elements.discount.value)+cents(f.elements.extra.value))
 }
 function append(){
  if(list.children.length>=30)return
  const group=add(list,'fieldset')
  field(group,'item','Item')
  field(group,'qty','Quantidade','number',1).max=999
  cash(group,'price','Preço unitário (R$)')
  button(group,'Remover item',()=>{if(list.children.length>1){group.remove();update()}})
 }
 button(f,'+ Adicionar item',append)
 cash(f,'discount','Desconto (R$)','0','0');cash(f,'extra','Acréscimo (R$)','0','0')
 append();update();f.oninput=update
}
function submit(form,title,id){
 add(form,'button',title).type='submit'
 form.onsubmit=e=>{
  e.preventDefault()
  const data=Object.fromEntries(new FormData(form))
  if(id)data.id=id
  for(const k of ['interval','duration'])if(k in data)data[k]=Number(data[k])
  for(const k of ['total','extra','discount','km','kg'])if(k in data)data[k]=cents(data[k])
  if([0,6,7].includes(selected)&&!id)data.lines=[...form.querySelectorAll('fieldset')].map(g=>({name:g.elements.namedItem('item').value,qty:Number(g.elements.qty.value),price:cents(g.elements.price.value)}))
  request({action:'record',app:selected,revision:state.revision,data})
 }
}
function entry(parent){
 const el=add(parent,'section');el.id='entry'
 add(el,'h2',({0:'Nova reserva',7:'Novo pedido',12:'Novo contrato',16:'Novo documento',13:'Novo equipamento',2:'Abrir atendimento',1:'Registrar ocorrência',17:'Nova oportunidade',5:'Nova visita',14:'Programar entrega',11:'Registrar garantia',10:'Novo frete',9:'Agendar limpeza',3:'Novo retorno',6:'Novo orçamento',4:'Novo horário',8:'Abrir ordem',15:'Programar visita'})[selected])
 const f=add(el,'form')
 field(f,'ref',selected===17?'Controle PNCP • 00000000000000-1-000001/2027':'Referência única','text','',60)
 field(f,'description',({0:'Peças reservadas',7:'Itens e instruções',12:'Objeto do contrato',16:'Documento • sem anexos',13:'Equipamento',2:'Veículo e problema',1:'Pedido e ocorrência',17:'Objeto da contratação',5:'Serviço de campo',14:'Pedido e instruções',11:'Produto e cobertura',10:'Descrição da carga',9:'Serviço e ambiente',3:'Orçamento e próximo passo',6:'Descrição da proposta',4:'Serviço',8:'Equipamento e problema',15:'Equipamento e local'})[selected],'text','',180)
 if(selected===0)field(f,'variant','Tamanho, cor e variações')
 if(selected===7)field(f,'place','Destino ou retirada')
 if(selected===12)field(f,'startDate','Início','date',today())
 if(selected===13)field(f,'place','Unidade')
 if([3,12,16,13,2,1,17].includes(selected))field(f,'owner','Responsável')
 dateField(f,({0:'Retirada',7:'Entrega',12:'Vencimento',16:'Vencimento',13:'Inspeção prevista',2:'Previsão de entrega',1:'Prazo de resolução',17:'Encerramento',5:'Data da visita',14:'Previsão',11:'Fim da garantia',10:'Previsão de entrega',9:'Data da limpeza',3:'Retornar em',6:'Validade',4:'Dia do atendimento',8:'Previsão de entrega',15:'Próxima visita'})[selected])
 if([4,5,9].includes(selected))appointment(f)
 if(selected===11)field(f,'startDate','Início da garantia','date',today())
 if(selected===14)field(f,'owner','Responsável')
 if(selected===10){
  field(f,'origin','Retirada')
  for(const [key,label] of [['km','Distância (km)'],['kg','Peso (kg)']])cash(f,key,label).max=100000
  add(f,'p','Estimativa • R$ 15,00 + R$ 2,70/km + R$ 0,35/kg. Confirme o preço ao cotar.')
 }
 if([5,9,10,14].includes(selected))field(f,'place',[5,9].includes(selected)?'Local da visita':'Destino')
 if([0,6,7].includes(selected))lines(f)
 if(selected===15)field(f,'interval','Intervalo em dias','number',30).max=365
 submit(f,'Salvar registro')
}
function action(box,r){
 const el=add(box,'details');add(el,'summary','Atualizar atendimento')
 const f=add(el,'form'),select=add(add(f,'label','Próxima ação'),'select');select.name='step'
 for(const s of r.actions)select.add(new Option(s,s))
 const extra=add(f,'div')
 select.onchange=()=>{
  extra.replaceChildren()
  if(['Retornar','Remarcar','Registrar visita','Nova tentativa','Solicitação','Renovar','Pendência','Inspeção OK'].includes(select.value))dateField(extra,select.value==='Registrar visita'?'Visita realizada em':select.value==='Solicitação'?'Data da solicitação':'Nova data')
  if(select.value==='Remarcar')appointment(extra,r)
  if(select.value==='Solicitação')field(extra,'claim','Referência da solicitação','text','',60)
  if(select.value==='Cotado')cash(extra,'total','Preço confirmado (R$)',(r.total/100).toFixed(2))
  if(select.value==='Orçada')cash(extra,'total','Valor do orçamento (R$)')
 }
 select.onchange()
 field(f,'note','Observação ou referência de confirmação','text','',180)
 submit(f,'Registrar etapa',r.id)
}
function card(parent,r){
 const box=add(parent,'article');box.id='row-'+r.id;box.tabIndex=-1
 add(box,'small',r.status+' • '+fmt(r.date)+(r.time?' às '+r.time:''))
 add(box,'h3',r.ref);add(box,'p',r.description)
 if(r.variant)add(box,'p',r.variant)
 if(r.source){const a=add(box,'a','Conferir edital no PNCP ↗');a.href=r.source;a.target='_blank';a.rel='noopener noreferrer'}
 if(r.app===13){
  const qr=qrcode(0,'M');qr.addData(r.id);qr.make()
  const image=add(box,'img');image.src=qr.createDataURL(4,16);image.alt='Etiqueta do equipamento '+r.ref
  const a=add(box,'a','Baixar etiqueta QR');a.href=image.src;a.download=r.id+'.gif'
  add(box,'p',r.id)
 }
 if(r.place)add(box,'p',(r.origin?r.origin+' → ':'')+r.place)
 if(r.km)add(box,'p',r.km/100+' km • '+r.kg/100+' kg')
 if(r.startDate)add(box,'p',(r.app===12?'Vigência • ':'Garantia • ')+fmt(r.startDate)+' a '+fmt(r.date))
 if(r.owner)add(box,'p','Responsável • '+r.owner)
 if(r.worker)add(box,'p',r.worker+' • '+r.duration+' min')
 if(r.interval)add(box,'p','Intervalo de '+r.interval+' dias')
 if(r.lines){
  for(const line of r.lines)add(box,'p',line.qty+' × '+line.name+' • '+money(line.price)+' = '+money(line.qty*line.price))
  add(box,'p','Desconto '+money(r.discount)+' • Acréscimo '+money(r.extra))
 }
 if(r.total)add(box,'h3',(r.app===10&&r.status==='Solicitado'?'Estimativa • ':'Total • ')+money(r.total))
 const history=add(box,'details');add(history,'summary','Histórico ('+r.history.length+')')
 for(const h of r.history)add(history,'p',new Date(h.at).toLocaleString('pt-BR')+' • '+h.by+' • '+h.step+' • '+h.note+' • '+fmt(h.done||h.date)+(h.time?' '+h.time:''))
 button(box,'Imprimir ficha',()=>{box.classList.add('printing');try{window.print()}finally{box.classList.remove('printing')}})
 if(r.actions.length&&state.role==='edicao')action(box,r)
}
function render(){
 $('gate').hidden=true;$('desk').hidden=false
 $('desk').style.setProperty('--brand',state.color||'#153732')
 $('company').textContent=state.brand
 $('who').textContent=state.operator+' / '+(state.role==='edicao'?'Edição':'Consulta')+' • v'+state.revision
 dashboard();$('tabs').replaceChildren();$('area').replaceChildren()
 if(!state.apps.includes(selected))selected=state.apps[0]
 if(selected===undefined){add($('area'),'p','Nenhum aplicativo em Piloto ou Ativo. Consulte o administrador.');return}
 for(const id of state.apps)button($('tabs'),products[id][0],()=>{if(!busy){selected=id;notice('');render()}}).setAttribute('aria-pressed',id===selected)
 const active=$('tabs').querySelector('[aria-pressed=true]')
 $('tabs').scrollLeft=Math.max(0,active.offsetLeft-$('tabs').offsetLeft-12)
 add($('area'),'h2',products[selected][0]);add($('area'),'p',products[selected][1]+' • '+new Date().toLocaleDateString('pt-BR',{timeZone:'America/Sao_Paulo'}))
 const grid=add($('area'),'div');grid.className='grid'
 if(state.role==='edicao')entry(grid)
 const section=add(grid,'section');section.id='records'
 const rows=state.rows.filter(x=>x.app===selected).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')))
 const overdue=x=>x.date<=today()&&pending(x)
 add(section,'h2',rows.length+(rows.length===1?' registro • ':' registros • ')+rows.filter(overdue).length+' para hoje ou em atraso')
 const q=field(section,'q','Buscar referência ou descrição','search');q.required=false
 const menu=add(add(section,'label','Mostrar'),'select')
 for(const t of ['Todos','Hoje e atrasados','Em aberto','Encerrados'])menu.add(new Option(t,t))
 const status=add(add(section,'label','Situação'),'select')
 status.add(new Option('Todas',''))
 for(const x of new Set(rows.map(r=>r.status)))status.add(new Option(x,x))
 const out=add(section,'div')
 function draw(){
  out.replaceChildren()
  for(const r of rows)if([true,overdue(r),pending(r),!pending(r)][menu.selectedIndex]&&(!status.value||status.value===r.status)&&matches(r,q.value))card(out,r)
  if(!out.childElementCount)add(out,'p','Nenhum registro neste filtro.')
 }
 q.oninput=menu.onchange=status.onchange=draw;draw()
}
function pending(r){return r.actions.length>0&&!['Atendida','Recusada','Inspeção OK'].includes(r.status)}
function matches(r,value){
 const norm=s=>s.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 return norm([r.id,r.ref,r.description,r.worker,r.owner,r.place,r.origin,r.status,products[r.app][0]].join(' ')).includes(norm(value))
}
function dashboard(){
 const root=$('daily');root.replaceChildren()
 const now=today(),all=state.rows.slice().sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')))
 if(state.used>=80)add(root,'p','Banco em '+state.used+'% da capacidade. Solicite ao administrador uma cópia e revisão do espaço antes de continuar.')
 const stats=add(root,'div');stats.className='stats'
 const details=add(root,'details');add(details,'summary','Agenda e busca em todos os aplicativos')
 const search=field(details,'find','Pesquisar cliente, referência, equipe ou serviço','search');search.required=false
 const person=add(add(details,'label','Agenda compartilhada • profissional'),'select')
 person.add(new Option('Toda a equipe',''))
 for(const name of new Set(all.map(r=>r.worker).filter(Boolean)))person.add(new Option(name,name))
 person.onchange=draw
 const list=add(details,'div')
 let filter=()=>true
 function draw(){
  list.replaceChildren()
  const rows=all.filter(r=>(!person.value||person.value===r.worker)&&filter(r)&&matches(r,search.value))
  add(list,'p',rows.length+' resultado(s) • ordenados por data'+(rows.length>100?' • primeiros 100, refine a busca':''))
  for(const r of rows.slice(0,100)){
   const line=button(list,'',()=>{
    if(busy)return
    selected=r.app;render()
    const target=$('row-'+r.id);target.focus();target.scrollIntoView({block:'center'})
   })
   add(line,'strong',r.ref+' • '+products[r.app][0])
   add(line,'span',fmt(r.date)+(r.time?' '+r.time:'')+' · '+r.status+' ↗')
  }
 }
 for(const [title,test] of [['Atrasados',r=>pending(r)&&r.date<now],['Para hoje',r=>pending(r)&&r.date===now],['Em aberto',pending],['Todos',()=>true]]){
  const b=button(stats,'',()=>{
   details.open=true;filter=test;search.value='';person.value=''
   for(const x of stats.children)x.setAttribute('aria-pressed',x===b)
   draw();search.focus()
  })
  add(b,'span',title);add(b,'strong',all.filter(test).length)
 }
 search.oninput=draw;draw()
}
