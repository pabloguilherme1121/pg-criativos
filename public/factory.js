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
 root.innerHTML='<details><summary>Fábrica 4.0 • '+cfg.apps.length+' produtos nesta empresa</summary><p id="overview"></p><form id="setup"><div class="row"><label>Marca do cliente<input required maxlength="70" id="brand"></label><label>Cor de destaque<input type="color" id="accent"></label></div><div id="subscriptions"></div><label><input type="checkbox" id="publishApps"> Exibir no link exclusivo deste cliente os produtos em demonstração, piloto ou ativos</label><p>O link permite visualizar as demonstrações. Notas, prazos e valores ficam no Estúdio. O status é um registro administrativo.</p><button>Salvar portfólio</button></form><div id="factoryActions"></div></details>'
 $('overview').textContent='Carteira geral • '+all.filter(x=>x.stage==='Piloto').length+' pilotos • '+all.filter(x=>x.stage==='Ativo').length+' ativos • '+all.filter(x=>x.due&&x.due<=today()&&x.stage!=='Pausado').length+' prazos até hoje'
 $('brand').value=cfg.brand;$('accent').value=cfg.color;$('publishApps').checked=cfg.shared
 returnsPanel(root,c)
 $('removeClient').disabled=!!cfg.apps.length||!!c.returns?.length
 const fields=products.map(([name,area],id)=>{
  const old=cfg.apps.find(x=>x.id===id)
  const row=element('div','')
  row.innerHTML='<label><input type="checkbox"> '+html(name)+' • '+html(area)+'</label><div hidden><label>Etapa<select>'+options(['Prospecção','Demonstração','Piloto','Ativo','Pausado'])+'</select></label><label>Próximo prazo<input type="date" min="2000-01-01" max="2099-12-31"></label><label>Nota interna<input maxlength="180"></label></div>'
  const [box,stage,due,note]=row.querySelectorAll('input,select')
  box.checked=!!old;box.onchange=()=>row.lastElementChild.hidden=!box.checked;box.onchange()
  if(old){stage.value=old.stage;due.value=old.due;note.value=old.note}
  $('subscriptions').append(row)
  return ()=>box.checked?{id,stage:stage.value,due:due.value,note:note.value}:null
 })
 const selection=()=>fields.map(f=>f()).filter(Boolean)
 $('setup').onsubmit=e=>{
  e.preventDefault()
  if($('publishApps').checked&&!confirm('Exibir as demonstrações selecionadas a quem tiver o link desta empresa?'))return
  run(async()=>{
   render(await api('portfolio',{client:c.id,revision:c.revision,apps:selection(),brand:$('brand').value,color:$('accent').value,shared:$('publishApps').checked}),c.id)
   msg('Portfólio atualizado.')
  })
 }
 const actions=$('factoryActions')
 actions.append(button('Preparar proposta dos selecionados',async()=>{
  const apps=selection()
  if(!apps.length)throw Error('Selecione pelo menos um produto.')
  const q=$('quote'),field=q.elements.scope
  if(field.value&&!confirm('Substituir o escopo do rascunho?'))return
  field.value='Aplicativos • '+apps.map(x=>products[x.id][0]).join(', ')+'. Definir implantação, treinamento, suporte e condições de uso.'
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
 panel.append(element('summary','APP-01 • '+rows.filter(late).length+' retornos para hoje ou em atraso'))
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
