function admin11(c){
 const root=$('admin11');root.replaceChildren()
 const dialog=(title)=>{
  const d=element('dialog','');d.className='pg11modal'
  const close=element('button','Fechar');close.type='button';close.onclick=()=>d.close()
  d.append(close,element('h2',title));document.body.append(d)
  d.onclose=()=>d.remove();d.showModal();return d
 }
 function showCode(result){
  const d=dialog('Convite individual • 24 horas')
  d.append(element('p','Entregue o código em canal privado após verificar a identidade. Uso único. Para redefinir o acesso, emita outro convite.'))
  const field=element('textarea','');field.readOnly=true;field.rows=6;field.value=result.invite
  d.append(field);field.select()
 }
 function wizard(company){
  const d=dialog(company?'Convidar funcionário':'Criar empresa e convidar proprietário')
  const f=element('form','');d.append(f)
  function input(text,type='text',max=60){
   const l=element('label',text),el=element('input','');el.type=type;el.required=true;el.maxLength=max;l.append(el);f.append(l);return el
  }
  const brand=!company&&input('Nome da empresa')
  const name=input(company?'Nome do funcionário':'Proprietário')
  const email=input('E-mail para acesso','email',160)
  const profile=element('select','')
  if(company){
   f.append(element('label','Perfil inicial'),profile)
   for(const [v,t] of Object.entries({vendedor:'Vendedor • cadastro',atendente:'Atendente • atualização',gerente:'Gerente • edição e 2FA',proprietario:'Proprietário • edição e 2FA'}))profile.add(new Option(t,v))
  }
  const date=!company&&input('Último dia do teste, inclusive','date')
  if(date){const end=new Date();end.setDate(end.getDate()+6);date.value=end.toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'});date.min=today()}
  f.append(element('h3','Aplicativos liberados'))
  const checks=[]
  products.forEach(([label],i)=>{
   if(company&&!company.portfolio?.apps.some(a=>a.id===i&&['Ativo','Piloto'].includes(a.stage)))return
   const box=input(label,'checkbox');box.required=false;box.value=i;checks.push(box)
  })
  const note=element('p',''),submit=element('button',company?'Gerar convite':'Criar e iniciar teste');f.append(note,submit)
  f.onsubmit=async e=>{
   e.preventDefault()
   const apps=checks.filter(x=>x.checked).map(x=>Number(x.value))
   if(!apps.length){note.textContent='Selecione ao menos um aplicativo em piloto ou ativo.';return}
   submit.disabled=true
   try{
    const r=await api(company?'invite11':'company11',company?{client:c.id,revision:c.revision,name:name.value,profile:profile.value,email:email.value,apps}:{name:brand.value,owner:name.value,email:email.value,date:date.value,apps})
    d.close();render(r,r.client||company?.id);showCode(r);delete r.invite
   }catch(e){note.textContent=e.message;submit.disabled=false}
  }
 }
 $('provision').onclick=()=>wizard(null)
 $('secure11').hidden=data.mfa
 $('secure11').onclick=()=>run(async()=>{
  const r=await api('studioMfa11'),d=dialog('Proteger o Estúdio')
  d.append(element('p','Adicione esta chave ao aplicativo autenticador. Guarde uma cópia em local seguro antes de confirmar.'),element('code',r.secret))
  const pin=element('input','');pin.placeholder='Seis dígitos';pin.inputMode='numeric'
  d.append(pin,button('Confirmar segundo fator',async()=>{await api('studioMfa11',{code:pin.value});d.close();await refresh()}))
 })
 if(!c)return
 const info=c.access||{},p=element('details','')
 root.append(p);p.append(element('summary','Acessos, prazo e auditoria • '+c.name),element('p','Código da empresa para login • '+c.id))
 const request=async(action,params)=>{
  const r=await api(action,{client:c.id,revision:c.revision,...params})
  render(r,c.id);$('admin11').firstChild.open=true
  if(r.invite){showCode(r);delete r.invite}
 }
 const date=element('input','');date.type='date';date.value=info.trial||''
 p.append(button('Convidar funcionário',()=>wizard(c)),element('label','Teste até • deixe vazio para liberar sem prazo'),date,button('Atualizar prazo',()=>request('trial11',{date:date.value})))
 for(const a of info.accounts||[]){
  p.append(element('h3',a.name+' • '+a.profile),element('p',a.email+(a.active?' • ativo':' • aguardando ativação')))
  p.append(button('Redefinir acesso',()=>{if(confirm('Revogar sessões e emitir convite após verificar a identidade?'))return request('reset11',{user:a.id})}))
  for(const x of a.devices)p.append(button('Encerrar • '+x.label+' • até '+new Date(x.until).toLocaleString('pt-BR'),()=>request('disconnect11',{user:a.id,device:x.id})))
 }
 p.append(element('h3','Atividades recentes'))
 for(const item of info.audit||[])p.append(element('p',new Date(item.at).toLocaleString('pt-BR')+' • '+item.by+' • '+item.what))
}
