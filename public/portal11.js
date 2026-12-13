'use strict'
function modal11(title){
 const d=add(document.body,'dialog');d.className='pg11'
 const h=add(d,'div');h.className='modalHead'
 add(h,'h2',title);button(h,'Fechar',()=>d.close())
 d.onclose=()=>d.remove();d.showModal();return d
}
async function post11(payload,operator=''){
 const res=await fetch('/api/studio',{method:'POST',redirect:'error',cache:'no-store',headers:{'Content-Type':'application/json',...(operator?{Authorization:'Operator '+operator}:{})},body:JSON.stringify(payload)})
 if(!res.ok){
  if(operator&&[401,403].includes(res.status))logout()
  throw Error(({401:'Confira seus dados, validade do convite e autenticador.',403:'Acesso indisponível. Verifique o prazo e o perfil com o responsável.',409:'Existem alterações mais recentes. Atualize o portal.',429:'Muitas tentativas. Aguarde cinco minutos.',413:'Limite do CRM atingido. Solicite suporte.'})[res.status]||'Confira os campos e tente novamente.')
 }
 return res.json()
}
function signin11(){
 const root=$('signin11')
 const open=activation=>{
  const d=modal11(activation?'Ativação ou recuperação':'Entrar com e-mail')
  const form=add(d,'form')
  const company=field(form,activation?'invite':'company',activation?'Convite individual':'Código da empresa','text','',150)
  if(!activation){
   const list=add(form,'datalist');list.id='recent11';company.setAttribute('list',list.id)
   try{for(const x of JSON.parse(localStorage.getItem('pg11-companies')||'[]'))list.append(new Option(x.name,x.id))}catch{}
  }
  const email=field(form,'email','E-mail','email','',160);email.autocomplete='username'
  if(activation)add(form,'p','Solicite o convite ao administrador. Ele é individual e válido por 24 horas.')
  const fields=add(form,'div')
  const status=add(form,'p');status.setAttribute('role','status')
  const submit=add(form,'button',activation?'Conferir convite':'Entrar')
  let pass,pin
  function details(secret){
   if(secret){add(fields,'p','Adicione a chave abaixo ao seu autenticador e guarde o acesso com segurança.');add(fields,'code',secret)}
   pass=field(fields,'password',activation?'Nova senha • mínimo 12 caracteres':'Senha','password','',128)
   pass.minLength=12;pass.autocomplete=activation?'new-password':'current-password'
   if(!activation||secret){pin=field(fields,'otp','Código do autenticador'+(activation?'':' • se habilitado'),'text','',6);pin.required=!!secret;pin.inputMode='numeric';pin.autocomplete='one-time-code'}
  }
  if(!activation)details()
  form.onsubmit=async e=>{
   e.preventDefault();submit.disabled=true;status.textContent='Verificando…'
   try{
    const params={email:email.value.trim(),[company.name]:company.value.trim()}
    if(!pass){
     const setup=await post11({...params,action:'setup11'})
     company.readOnly=email.readOnly=true;details(setup.secret);submit.textContent='Ativar acesso';status.textContent='Código da empresa para os próximos acessos • '+params.invite.split('.')[0];return
    }
    const r=await post11({...params,action:activation?'activate11':'login11',password:pass.value,otp:pin?.value||'',device:navigator.userAgent.slice(-70)})
    if(!d.open)return
    d.close();key=r.key;await refresh()
    if(state){
     const id=key.split('.')[0]
     try{
      const list=JSON.parse(localStorage.getItem('pg11-companies')||'[]')
      if(!list.some(x=>x.id===id)&&confirm('Lembrar o nome e código desta empresa neste dispositivo? Não armazena a senha.'))localStorage.setItem('pg11-companies',JSON.stringify([{id,name:state.brand},...list].slice(0,10)))
     }catch{}
    }
   }catch(e){status.textContent=e.message}finally{submit.disabled=false}
  }
 }
 button(root,'Entrar com e-mail',()=>open(false))
 button(root,'Ativar convite ou recuperar senha',()=>open(true))
 add(root,'small','OU USE A CHAVE INDIVIDUAL')
}
const paths11={
 home:'M3 10 12 3l9 7v11h-6v-7H9v7H3Z',
 crm:'M15 21v-2a6 6 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4q6 3 0 7 M18 15q4 1 4 6',
 search:'M17 10A7 7 0 1 1 3 10a7 7 0 1 1 14 0M15 15l6 6',
 bell:'M5 15v-5a7 7 0 1 1 14 0v5l2 3H3ZM10 21h4',
 graph:'M4 20V9m8 11V4m8 16v-7',
 help:'M21 12A9 9 0 1 1 3 12a9 9 0 1 1 18 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3v.1'
}
function action11(root,id,title,fn){
 const b=button(root,title,fn)
 b.insertAdjacentHTML('afterbegin','<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths11[id]+'"/></svg>')
 return b
}
function crm11(filter=''){
 const d=modal11('Relacionamento • CRM')
 const search=add(d,'input');search.type='search';search.placeholder='Nome, contato ou etapa';search.value=filter;search.setAttribute('aria-label','Buscar no CRM')
 const groups=add(d,'div');groups.className='steps11'
 let stage=''
 const stages=['Novo','Contato','Proposta','Cliente','Perdido']
 const allowed=(id,action)=>state.role==='edicao'&&(!state.rights||['both',action].includes(state.rights[id]))
 const writable=state.apps.filter(id=>allowed(id,'create'))
 if(writable.length)button(d,'+ Cadastrar contato',()=>edit())
 const list=add(d,'div')
 function draw(){
  list.replaceChildren()
  for(const row of state.crm.rows.filter(x=>(!stage||stage===x.stage)&&[x.name,x.contact,x.stage].join(' ').toLowerCase().includes(search.value.toLowerCase()))){
   const box=add(list,'article');add(box,'small',row.stage+(row.date?' • '+fmt(row.date):''));add(box,'h3',row.name);add(box,'p',row.contact)
   add(box,'p',row.apps.map(id=>products[id][0]).join(' · '))
   const more=add(box,'details');add(more,'summary','Histórico')
   for(const h of row.history)add(more,'p',new Date(h.at).toLocaleString('pt-BR')+' · '+h.by+' · '+h.stage+' — '+h.note)
   if(row.editable)button(box,'Registrar contato ou editar',()=>edit(row))
  }
  if(!list.childElementCount)add(list,'p','Nenhum contato encontrado neste filtro.')
 }
 for(const s of ['',...stages])button(groups,(s||'Todos')+' '+state.crm.rows.filter(x=>!s||x.stage===s).length,()=>{stage=s;draw()})
 search.oninput=draw;draw()
 function edit(row){
  const dialog=modal11(row?'Atualizar contato':'Novo contato')
  const f=add(dialog,'form')
  const name=field(f,'name','Nome','text',row?.name,80),contact=field(f,'contact','Telefone ou e-mail','text',row?.contact)
  const sel=add(add(f,'label','Etapa'),'select');for(const s of stages)sel.add(new Option(s,s));sel.value=row?.stage||'Novo'
  const date=field(f,'date','Próximo retorno','date',row?.date);date.required=false
  const note=field(f,'note','Resumo da interação','text','',200)
  const checks=[]
  add(f,'p','O contato e seu histórico serão compartilhados entre as equipes dos aplicativos marcados.')
  for(const id of state.apps.filter(i=>allowed(i,row?'update':'create'))){
   const l=add(f,'label'),box=add(l,'input');box.type='checkbox';box.checked=(row?.apps||[selected]).includes(id);box.value=id;l.append(' '+products[id][0]);checks.push(box)
  }
  const msg=add(f,'p'),submit=add(f,'button','Salvar no CRM')
  f.onsubmit=async e=>{
   e.preventDefault();const apps=checks.filter(x=>x.checked).map(x=>+x.value)
   if(!apps.length){msg.textContent='Marque pelo menos um aplicativo.';return}
   const epoch=generation;submit.disabled=true
   try{
    const crm=await post11({action:'crm11',id:row?.id,version:state.crm.version,name:name.value,contact:contact.value,stage:sel.value,date:date.value,note:note.value,apps},key)
    if(epoch!==generation)return
    state.crm=crm;dialog.close();d.close();render();crm11()
   }catch(e){msg.textContent=e.message}finally{submit.disabled=false}
  }
 }
}
function panel11(){
 const quick=$('quick11'),dock=$('dock11');quick.replaceChildren();dock.replaceChildren()
 const jump=id=>$(id)?.scrollIntoView({block:'start'})
 const alerts=state.rows.filter(r=>pending(r)&&r.date<=today())
 const follow=state.crm.rows.filter(x=>x.date&&x.date<=today()&&!['Cliente','Perdido'].includes(x.stage))
 function inbox(){
  const d=modal11('Notificações')
  if(!alerts.length&&!follow.length)add(d,'p','Nenhum retorno vencido ou para hoje.')
  for(const x of follow)button(d,'CRM • '+x.name+' · '+fmt(x.date),()=>{d.close();crm11(x.name)})
  for(const r of alerts)button(d,products[r.app][0]+' · '+r.ref+' · '+fmt(r.date),()=>{selected=r.app;d.close();render();jump('row-'+r.id)})
 }
 function find(){
  const d=modal11('Busca geral'),q=add(d,'input'),out=add(d,'div');q.placeholder='Contato, referência, serviço ou aplicativo';q.setAttribute('aria-label','Busca geral')
  q.oninput=()=>{
   out.replaceChildren()
   for(const x of state.crm.rows.filter(x=>[x.name,x.contact].join(' ').toLowerCase().includes(q.value.toLowerCase())).slice(0,20))button(out,'CRM • '+x.name,()=>{d.close();crm11(x.name)})
   for(const r of state.rows.filter(r=>matches(r,q.value)).slice(0,60))button(out,products[r.app][0]+' • '+r.ref,()=>{d.close();selected=r.app;render();jump('row-'+r.id)})
   if(!out.childElementCount)add(out,'p','Sem resultados.')
  };q.oninput();q.focus()
 }
 function tour(){
  const d=modal11('Primeiros passos')
  const steps=[['Escolha seu aplicativo','No computador, use a barra lateral. No celular, abra a lista de aplicativos.'],['Cadastre e acompanhe','Use o botão + para localizar o formulário. Os cartões no início filtram os prazos.'],['Conecte a equipe','Abra o CRM para registrar clientes e escolher quais aplicativos terão acesso. Consulte os avisos para ver os retornos.']]
  let i=0
  const n=add(d,'small'),h=add(d,'h3'),p=add(d,'p'),next=button(d,'Próximo',()=>{if(++i===3)d.close();else display()})
  function display(){n.textContent='PASSO '+(i+1)+' DE 3';h.textContent=steps[i][0];p.textContent=steps[i][1];if(i===2)next.textContent='Começar'}
  display()
 }
 const report=()=>{const p=$('tools').querySelector('details');p.open=true;p.scrollIntoView()}
 const actions=[['home','Início',()=>jump('desk')],['search','Buscar',find],['crm','CRM',()=>crm11()],['graph','Dados',report],['bell','Avisos '+(alerts.length+follow.length),inbox]]
 for(const a of actions){action11(dock,...a);if(a[0]!=='home')action11(quick,...a)}
 action11(quick,'help','Guia',tour)
 const theme=add(quick,'select');theme.setAttribute('aria-label','Tema')
 for(const [v,t] of [['auto','Automático'],['light','Claro'],['dark','Escuro']])theme.add(new Option(t,v))
 theme.value=document.documentElement.dataset.theme||'auto'
 theme.onchange=()=>{document.documentElement.dataset.theme=theme.value;try{localStorage.setItem('pg11-theme',theme.value)}catch{}}
 if(state.trial)add(quick,'small','Teste até '+fmt(state.trial))
 const switcher=button(quick,'Trocar empresa',()=>{if(!busy&&confirm('Sair desta empresa e entrar em outra?')){logout();$('signin11').firstElementChild.click()}});switcher.className='switch11'
 const intro=add(quick,'div');intro.className='context11'
 const set=state.rows.filter(r=>r.app===selected)
 add(intro,'small',products[selected][1].toUpperCase())
 add(intro,'strong',products[selected][0]);add(intro,'span',set.filter(pending).length+' em aberto · '+state.crm.rows.filter(x=>x.apps.includes(selected)).length+' contatos no CRM')
 const shortcuts=add(intro,'div');shortcuts.className='shortcuts11'
 if(can('create'))button(shortcuts,'+ Novo registro',()=>{jump('entry');$('entry')?.querySelector('input')?.focus({preventScroll:true})})
 button(shortcuts,'Ver registros',()=>jump('records'))
 if(can('create')){const plus=button(dock,'+',()=>{jump('entry');$('entry')?.querySelector('input')?.focus({preventScroll:true})});plus.className='plus11';plus.setAttribute('aria-label','Novo registro')}
 let showGuide=true;try{showGuide=!localStorage.getItem('pg11-tour')}catch{}
 if(showGuide){const b=button(quick,'Conheça o portal em 3 passos',()=>{tour();try{localStorage.setItem('pg11-tour','ok')}catch{};b.remove()});b.className='tour11'}
}
try{document.documentElement.dataset.theme=localStorage.getItem('pg11-theme')||'auto'}catch{}
signin11()
