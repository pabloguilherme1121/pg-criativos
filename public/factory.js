function factory(c){
 const root=$(guest?'tenant':'factory')
 root.replaceChildren();root.hidden=true
 if(guest){
  const p=data.portfolio
  if(!p?.apps.length)return
  root.hidden=false
  root.style.borderTop='7px solid '+p.color
  root.append(element('h2',p.brand),element('p','Aplicativos em demonstração • use apenas exemplos fictícios.'))
  for(const i of p.apps){
   const [name,area,link]=products[i],a=element('a',name+' • '+area+' ↗')
   a.href=new URL(link,location.origin+'/').href;a.target='_blank';a.rel='noopener noreferrer';root.append(a)
  }
  return
 }
 if(!c)return
 root.hidden=false
 const cfg=c.portfolio||{apps:[],brand:c.name.slice(0,70),color:'#153732',shared:false}
 const all=data.clients.flatMap(x=>x.portfolio?.apps||[])
 root.innerHTML='<details><summary>Fábrica 11.0 • '+cfg.apps.length+' produtos nesta empresa</summary><p id="overview"></p><form id="setup"><div class="row"><label>Marca do cliente<input required maxlength="70" id="brand"></label><label>Cor de destaque<input type="color" id="accent"></label></div><label>Logo do portal • PNG ou JPG<input id="logo8" type="file" accept="image/png,image/jpeg"></label><img id="preview8" alt="Logo da empresa" width="64" hidden><button type="button" id="clear8">Remover logo</button><div id="subscriptions"></div><label><input type="checkbox" id="publishApps"> Exibir no link exclusivo deste cliente os produtos em demonstração, piloto ou ativos</label><p>O link permite visualizar as demonstrações. Notas, prazos e valores ficam no Estúdio. O status é um registro administrativo.</p><button>Salvar portfólio</button></form><div id="factoryActions"></div></details>'
 $('overview').textContent='Carteira geral • '+all.filter(x=>x.stage==='Piloto').length+' pilotos • '+all.filter(x=>x.stage==='Ativo').length+' ativos • '+all.filter(x=>x.due&&x.due<=today()&&x.stage!=='Pausado').length+' prazos até hoje'
 $('brand').value=cfg.brand;$('accent').value=cfg.color;$('publishApps').checked=cfg.shared
 let logo=cfg.logo||''
 const preview=()=>{$('preview8').hidden=!logo;if(logo)$('preview8').src=logo}
 preview()
 $('clear8').onclick=()=>{logo='';$('logo8').value='';preview()}
 $('logo8').onchange=async e=>{
  const f=e.target.files[0];if(!f)return
  const submit=$('setup').querySelector('button:not([type])');submit.disabled=true
  try{
   if(f.size>3000000||!['image/png','image/jpeg'].includes(f.type))throw Error()
   const img=await createImageBitmap(f),canvas=document.createElement('canvas')
   canvas.width=canvas.height=40
   const s=40/Math.max(img.width,img.height)
   canvas.getContext('2d').drawImage(img,(40-img.width*s)/2,(40-img.height*s)/2,img.width*s,img.height*s)
   img.close();logo=canvas.toDataURL();preview()
  }catch{msg('Selecione PNG ou JPG de até 3 MB.')}finally{submit.disabled=false}
 }
 const active=cfg.apps.filter(a=>a.stage==='Ativo')
 $('overview').textContent+=' • Mensalidades ativas desta empresa '+(active.reduce((sum,a)=>sum+(a.monthly||0),0)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+' (previsto)'
 for(const a of active.filter(a=>a.due).sort((a,b)=>a.due.localeCompare(b.due))) $('overview').append(element('p',products[a.id][0]+' • '+a.due.split('-').reverse().join('/')+(a.due<=today()?' • revisar vencimento':'')))
 accounts(root,c)
 returnsPanel(root,c)
 $('removeClient').disabled=!!c.hasWorkspace||!!cfg.apps.length||!!c.returns?.length
 const fields=products.map(([name,area],id)=>{
  const old=cfg.apps.find(x=>x.id===id)
  const row=element('div','')
  row.innerHTML='<label><input type="checkbox"> '+html(name)+' • '+html(area)+'</label><div hidden><label>Etapa<select>'+options(['Prospecção','Demonstração','Piloto','Ativo','Pausado'])+'</select></label><label>Vencimento ou próximo prazo<input type="date" min="2000-01-01" max="2099-12-31"></label><label>Nota interna<input maxlength="180"></label><label>Mensalidade prevista (R$)<input type="number" min="0" max="999999.99" step="0.01"></label></div>'
  const [box,stage,due,note,fee]=row.querySelectorAll('input,select')
  box.checked=!!old;box.onchange=()=>row.lastElementChild.hidden=!box.checked;box.onchange()
  if(old){stage.value=old.stage;due.value=old.due;note.value=old.note;fee.value=old.monthly==null?"":old.monthly/100}
  $('subscriptions').append(row)
  return ()=>box.checked?{id,stage:stage.value,due:due.value,note:note.value,monthly:fee.value?Math.round(Number(fee.value)*100):undefined}:null
 })
 const selection=()=>fields.map(f=>f()).filter(Boolean)
 $('setup').onsubmit=e=>{
  e.preventDefault()
  if($('publishApps').checked&&!confirm('Exibir as demonstrações selecionadas a quem tiver o link desta empresa?'))return
  run(async()=>{
   render(await api('portfolio',{client:c.id,revision:c.revision,apps:selection(),logo,brand:$('brand').value,color:$('accent').value,shared:$('publishApps').checked}),c.id)
   msg('Portfólio atualizado.')
  })
 }
 const actions=$('factoryActions')
 actions.append(button('Preparar proposta dos selecionados',async()=>{
  const apps=selection()
  if(!apps.length)throw Error('Selecione pelo menos um produto.')
  const q=$('quote'),field=q.elements.scope
  if(field.value&&!confirm('Substituir o escopo do rascunho?'))return
  const monthly=apps.reduce((n,a)=>n+(a.monthly||0),0)
  field.value='Proposta para '+c.name+' • '+apps.map(x=>products[x.id][0]).join(', ')+'. Inclui configuração e orientação inicial. '+(apps.every(a=>a.monthly!=null)?'Mensalidade prevista '+(monthly/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+'. ':'Mensalidades a definir. ')+'Definir implantação, suporte e validade antes do aceite.'
  q.closest('details').open=true;field.focus()
 }))
 if(c.canRestore)actions.append(button('Restaurar configuração anterior',async()=>{
  if(confirm('Restaurar a configuração anterior com a exibição no link desativada?')){
   render(await api('restorePortfolio',{client:c.id,revision:c.revision}),c.id)
   msg('Configuração restaurada.')
  }
 }))
 if(c.portfolio)actions.append(button('Exportar ficha privada',async()=>{
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify({company:c.name,returns:c.returns,portfolio:c.portfolio,revision:c.revision},null,2)],{type:'application/json'}))
  a.download='PG-ficha-'+c.id.slice(0,8)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
 }))
}
function returnsPanel(root,c){
 const available=c.portfolio?.apps.some(x=>x.id===3&&['Piloto','Ativo'].includes(x.stage))
 if(!available&&!c.returns?.length)return
 const rows=(c.returns||[]).map(r=>({...r,last:r.events.at(-1)})).sort((a,b)=>a.last.day.localeCompare(b.last.day))
 const panel=element('details','')
 const late=r=>r.last.status==='Pendente'&&r.last.day<=today()
 panel.append(element('summary','APP-01 interno • '+rows.filter(late).length+' retornos para hoje ou em atraso'))
 panel.append(element('p','Uso interno • registre apenas referências. Vendas informadas não entram no caixa.'))
 const list=element('div','')
 const filter=element('select','');filter.setAttribute('aria-label','Filtrar retornos')
 filter.add(new Option('Hoje e atrasados','today'));filter.add(new Option('Todos os registros','all'))
 function form(r){
  const f=element('form','')
  f.innerHTML=(r?'<label>Situação<select name="status"><option>Pendente</option><option>Venda informada</option><option>Encerrado</option></select></label>':'<label>Referência do orçamento<input name="ref" required maxlength="60"></label>')+'<label>Data do retorno ou encerramento<input name="day" type="date" min="2000-01-01" max="2099-12-31" required></label><label>Próximo passo ou motivo<input name="note" required maxlength="140"></label><button>Registrar retorno</button>'
  f.elements.day.value=today()
  f.onsubmit=e=>{e.preventDefault();run(async()=>{
   const fields=Object.fromEntries(new FormData(f))
   render(await api('followup',{status:'Pendente',...fields,id:r?.id,client:c.id,revision:c.revision}),c.id)
   $('returns').open=true;$('returns select[aria-label]').value='all';$('returns select[aria-label]').onchange();msg('Retorno registrado.')
  })}
  return f
 }
 function drawRows(){
  list.replaceChildren()
  for(const r of rows.filter(x=>filter.value==='all'||late(x))){
   const row=element('details','')
   row.append(element('summary',r.ref+' • '+fmt(r.last.day)+' • '+r.last.status))
   for(const v of r.events)row.append(element('p',fmt(v.day)+' • '+v.status+' • '+v.note))
   if(available&&r.last.status==='Pendente')row.append(form(r))
   list.append(row)
  }
  if(!list.childElementCount)list.append(element('p','Nenhum retorno neste filtro.'))
 }
 panel.id='returns'
 if(available)panel.append(form())
 else panel.append(element('p','Histórico em consulta. Para registrar, marque o APP-01 como Piloto ou Ativo.'))
 panel.append(filter,list);filter.onchange=drawRows;drawRows();root.append(panel)
}
function accounts(root,c){
 const panel=element('details','')
 panel.id='accounts'
 panel.innerHTML='<summary>Operadores e banco de dados • '+html(c.name)+'</summary><p>Selecione os aplicativos em Piloto ou Ativo na carteira. Defina os produtos permitidos para cada operador. Nunca use o link de demonstração para enviar uma chave.</p><a href="/operacao.html" target="_blank" rel="noopener">Abrir portal dos operadores ↗</a><form id="issue"><label>Nome do operador<input name="operator" required maxlength="60" autocomplete="off"></label><label>Permissão<select name="role"><option value="consulta">Somente consulta</option><option value="edicao">Consulta e edição</option></select></label><button>Gerar chave individual</button></form>'
 root.append(panel)
 const save=async(action,params)=>{
  const response=await api(action,{client:c.id,revision:c.revision,...params})
  const key=response.key;delete response.key
  render(response,c.id);$('accounts').open=true
  if(key){
   const dlg=element('dialog','')
   const text=element('textarea','');text.readOnly=true;text.value=key;text.rows=6;text.setAttribute('aria-label','Chave individual')
   const close=element('button','Fechar e ocultar chave');close.onclick=()=>dlg.close()
   dlg.onclose=()=>{text.value='';dlg.remove()}
   dlg.append(element('h2','Chave de acesso individual'),element('p','Exibida uma vez. Guarde em local seguro e entregue diretamente ao operador. Se perdida, revogue e emita outra.'),text,close)
   $('accounts').append(dlg);dlg.showModal();text.select()
  }
 }
 function permissions(parent,selected,rights){
  const group=element('fieldset','');group.append(element('legend','Aplicativos permitidos • Consulta bloqueia todas as alterações'))
  const checks=[]
  for(const x of c.portfolio?.apps||[]){
   if(!['Ativo','Piloto'].includes(x.stage))continue
   const box=element('input','');box.type='checkbox';box.value=x.id;box.checked=selected.includes(x.id)
   const l=element('label','');l.append(box,' '+products[x.id][0]);group.append(l);checks.push(box)
   const mode=element('select','');box.mode=mode
   mode.setAttribute('aria-label','Ações em '+products[x.id][0])
   for(const [v,t] of Object.entries({both:'Cadastrar e atualizar',read:'Só consultar',create:'Só cadastrar',update:'Só atualizar'}))mode.add(new Option(t,v))
   mode.value=rights?.[x.id]||'both'
   mode.hidden=!box.checked;box.onchange=()=>mode.hidden=!box.checked
   group.append(mode)
  }
  parent.append(group)
  const list=()=>checks.filter(b=>b.checked).map(b=>Number(b.value))
  list.rights=()=>Object.fromEntries(checks.filter(b=>b.checked).map(b=>[b.value,b.mode.value]))
  return list
 }
 const help=element('details','')
 const tickets=c.tickets||[]
 help.append(element('summary','Atendimento • '+tickets.filter(x=>!x.answer).length+' pendentes'))
 for(const t of tickets){
  help.append(element('p',t.name+' • '+new Date(t.at).toLocaleString('pt-BR')+' • '+t.body))
  if(t.answer)help.append(element('strong',t.answer))
  else{
   const response=element('input','');response.maxLength=100;response.placeholder='Resposta para o operador'
   help.append(response,button('Responder e concluir',async()=>{if(response.value.trim())await save('answerTicket',{ticket:t.id,body:response.value.trim()})}))
  }
 }
 panel.append(help)
 const selected=permissions($('issue'),[])
 $('issue').append($('issue').querySelector('button'))
 $('issue').onsubmit=e=>{
  e.preventDefault()
  const f=e.target.elements
  if(!selected().length){msg('Selecione aplicativos em Piloto ou Ativo.');return}
  if(confirm('Criar acesso a '+c.name+' para '+f.operator.value+'?'))run(()=>save('issue',{name:f.operator.value,role:f.role.value,apps:selected(),rights:selected.rights()}))
 }
 for(const u of c.operators||[]){
  const detail=element('details','');detail.append(element('summary','Permissões • '+u.name));panel.append(detail)
  const role=element('select','');role.setAttribute('aria-label','Nível de acesso');role.add(new Option('Consulta','consulta'));role.add(new Option('Edição','edicao'));role.value=u.role;detail.append(role)
  const chosen=permissions(detail,u.apps||[3,6,4,8,15,5,14,11,10,9],u.rights)
  detail.append(button('Aplicar permissões',()=>save('permissions',{user:u.id,apps:chosen(),rights:chosen.rights(),role:role.value})))
  panel.append(button('Revogar • '+u.name+' ('+(u.role==='edicao'?'edição':'consulta')+')',async()=>{
   if(confirm('Revogar o acesso de '+u.name+'?'))await save('revoke',{user:u.id})
  }))
 }
 const team=element('details','');team.append(element('summary','Equipe e agenda compartilhada'))
 team.append(element('p','Ao cadastrar o primeiro profissional, a agenda passa a aceitar apenas nomes ativos. Use a mesma grafia dos registros existentes.'))
 const name=element('input','');name.placeholder='Nome profissional';name.maxLength=80
 team.append(name,button('Adicionar profissional',()=>save('staff',{name:name.value})))
 for(const x of c.staff||[])team.append(button((x.enabled?'Pausar • ':'Reativar • ')+x.name,()=>save('staff',{name:x.name,enabled:!x.enabled})))
 panel.append(team)
 if(!c.hasWorkspace)return
 const tools=element('div','')
 panel.append(element('h3','Banco operacional • 18 aplicativos'),element('p','A cópia inclui os registros operacionais, sem chaves, CRM, mídias ou fichas antigas. Arquivo criptografado. A recuperação requer a empresa original e sua chave interna no Estúdio. Guarde em local protegido.'),tools)
 const call=(action,extra)=>api(action,{client:c.id,...extra})
 async function load(s){
  s=s||await call('overview')
  tools.replaceChildren(element('p',s.count+(s.count===1?' registro • versão ':' registros • versão ')+s.revision+' • '+(s.updated?new Date(s.updated).toLocaleString('pt-BR'):'Nenhuma gravação')))
  tools.append(button('Baixar cópia criptografada',async()=>{
   const d=await call('backup')
   const a=document.createElement('a');a.download='PG-'+c.id.slice(0,8)+'-v'+d.revision+'.json'
   a.href=URL.createObjectURL(new Blob([JSON.stringify(d.snapshot)],{type:'application/json'}))
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  }))
  async function restore(params){
   if(!confirm('Substituir todos os registros operacionais de '+c.name+' na versão '+s.revision+'?'))return
   const d=await call('recover',{revision:s.revision,...params})
   await load(d);msg('Recuperação concluída. Atualize o portal dos operadores.')
  }
  if(s.previous)tools.append(button('Recuperar versão anterior',()=>restore({previous:true})))
  const label=element('label','Restaurar arquivo desta empresa'),file=element('input','')
  file.type='file';file.accept='.json';label.append(file)
  tools.append(label,button('Restaurar arquivo selecionado',async()=>{
   const f=file.files[0];if(!f||f.size>3300000)throw Error('Selecione uma cópia PG válida.')
   await restore({snapshot:JSON.parse(await f.text())})
  }))
 }
 panel.append(button('Consultar banco e recuperação',()=>load()))
}
