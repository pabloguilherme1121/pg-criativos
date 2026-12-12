'use strict'
const $=id=>document.getElementById(id),app=Number(document.body.dataset.app)
const rows=[],today=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
function plus(date,n){
 const d=new Date(date+'T00:00:00Z')
 d.setUTCDate(d.getUTCDate()+Number(n))
 if(d.getUTCFullYear()>9999)throw Error('Data fora do limite.')
 return d.toISOString().slice(0,10)
}
const date=s=>s.split('-').reverse().join('/')
const due=plus(today,30),note=['note','Observação ou comprovante','Exemplo de atendimento']
const equipment=[['name','Equipamento','Ar-condicionado 03'],['site','Unidade','Sala azul']]
const period=[['start','Início',today,'date'],['due','Vencimento',due,'date']]
const fields=[
 [['name','Retirada','Setor 01'],['to','Entrega','Jardim Brasília'],['km','Distância (km)',12,'number'],['kg','Peso (kg)',45,'number']],
 [['name','Produto','Monitor 07'],...period],
 [['name','Contrato','Serviço mensal'],...period],
 equipment,
 [['name','Pedido','PG-123'],['to','Destino','Setor 02'],['due','Previsão',due,'date']],
 [...equipment,['due','Próxima visita',due,'date'],['interval','Intervalo em dias',30,'number']]
][app]
const routes={
 'Solicitado':['Cotado','Cancelado'],'Cotado':['Aceito','Cancelado'],'Aceito':['Concluído','Cancelado'],
 'Programada':['Em rota','Cancelada'],'Em rota':['Entregue','Falha'],'Falha':['Em rota','Cancelada']
}
const initial=['Solicitado','Registrada','Vigente','Sem inspeção','Programada','Programada']
const actions=['Registrar etapa','Registrar solicitação','Renovar contrato','Registrar inspeção','Registrar etapa','Concluir visita']
let timer
function message(t){$('msg').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('msg').textContent='',3200)}
function form(id,list,title){
 const f=$(id);f.replaceChildren()
 for(const [key,label,value,type='text'] of list){
  const span=document.createElement('label'),el=document.createElement(Array.isArray(value)?'select':'input')
  span.textContent=label;span.append(el);f.append(span);el.name=key;el.required=true
  if(Array.isArray(value))value.forEach(x=>el.add(new Option(x,x)))
  else{
   el.type=type;el.maxLength=key==='note'?240:100
   if(type==='number'){el.min=key==='interval'?1:0.01;el.max=key==='interval'?365:100000;el.step=key==='interval'?1:0.01}
   if(type==='date'){el.min='0001-01-01';el.max='9999-12-31'}
   if(id==='update')el.value=value
  }
 }
 const button=document.createElement('button');button.type='submit';button.textContent=title;f.append(button)
}
form('create',fields,'Cadastrar')
$('sample').onclick=()=>fields.forEach(([key,,value])=>$('create').elements.namedItem(key).value=value)
const current=()=>rows[$('pick').selectedIndex]
function tag(r){
 const box=$('tag');box.replaceChildren()
 const qr=qrcode(0,'M');qr.addData(r.id);qr.make()
 const canvas=document.createElement('canvas'),size=qr.getModuleCount()
 canvas.width=canvas.height=(size+8)*6
 const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='black'
 for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(qr.isDark(y,x))ctx.fillRect(24+x*6,24+y*6,6,6)
 const link=document.createElement('a');link.href=canvas.toDataURL();link.download=r.id+'.png';link.textContent='Salvar etiqueta QR'
 box.append(canvas,link)
 function find(id){
  const index=rows.findIndex(x=>x.id===id.trim())
  if(index<0)return message('Código ausente nesta sessão.')
  $('pick').selectedIndex=index;render()
 }
 const code=document.createElement('input');code.placeholder='Código da etiqueta';code.setAttribute('aria-label',code.placeholder)
 const search=document.createElement('button');search.textContent='Buscar código';search.onclick=()=>find(code.value)
 box.append(code,search)
 if(window.BarcodeDetector){
  const file=document.createElement('input');file.type='file';file.accept='image/png,image/jpeg';file.setAttribute('aria-label','Ler imagem QR')
  file.onchange=async()=>{try{
   const image=await createImageBitmap(file.files[0])
   const [hit]=await new BarcodeDetector({formats:['qr_code']}).detect(image)
   image.close();find(hit.rawValue)
  }catch{message('Use o código da etiqueta para pesquisar.')}}
  box.append(file)
 }
}
function render(){
 const r=current()
 $('empty').hidden=true;$('work').hidden=false
 $('summary').textContent=[r.id,r.status,...fields.map(([k,l,,t])=>l+' • '+(t==='date'?date(r[k]):r[k])),r.quote||'',app===5&&r.due<today?'Visita atrasada':''].filter(Boolean).join('\n')
 if(app===3)tag(r)
 $('history').replaceChildren()
 for(const entry of r.events){const li=document.createElement('li');li.textContent=entry;$('history').append(li)}
 const next=routes[r.status],day=['day','Data',today,'date']
 if((app===0||app===4)&&!next){$('update').replaceChildren();return}
 const list=[
 [['next','Próxima etapa',next],note],
 [['ref','Referência da solicitação','S-'+r.events.length],day,note],
 [['due','Novo vencimento',app===2&&r.due<'9999-12-01'?plus(r.due,30):due,'date'],['note','Referência da aprovação','Aprovação fictícia']],
 [day,['result','Resultado',['OK','Pendência']],note],
 [['next','Próxima etapa',next],note],
 [['day','Conclusão',today,'date'],note]
 ][app]
 form('update',list,actions[app])
}
$('pick').onchange=render
$('print').onclick=()=>window.print()
function check(valid,msg){if(!valid)throw Error(msg)}
function apply(r,d){
 let event=''
 if(app===0||app===4){
  check(routes[r.status]?.includes(d.next),'Etapa inválida.')
  event=r.status+' → '+d.next;r.status=d.next
 }else if(app===1){
  check(d.day>=r.start,'Data anterior ao início.')
  check(!r.refs.includes(d.ref),'Referência já registrada.')
  event=d.ref+' • '+date(d.day)+(d.day<=r.due?' • Dentro do prazo':' • Após o prazo')
  r.refs.push(d.ref);r.status='Em análise'
 }else if(app===2){
  check(d.due>r.due,'Informe um vencimento posterior ao atual.')
  event=date(r.due)+' → '+date(d.due);r.due=d.due;r.status='Renovado'
 }else{
  check(!r.last||d.day>r.last,'Use uma data posterior ao último registro.')
  if(app===3){event=date(d.day)+' • '+d.result;r.status=d.result}
  else{
   const next=plus(d.day,r.interval)
   event='Prevista '+date(r.due)+' • Concluída '+date(d.day)+' • Próxima '+date(next)
   r.due=next
  }
  r.last=d.day
 }
 r.events.push(event+' • '+d.note)
}
for(const id of ['create','update'])$(id).onsubmit=e=>{
 e.preventDefault()
 try{
  const d=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,v.trim()]))
  check(Object.values(d).every(Boolean),'Preencha todos os campos.')
  if(id==='create'){
   if(d.start)check(app===1?d.due>=d.start:d.due>d.start,'Confira o período informado.')
   const fingerprint=app===4?d.name:JSON.stringify(d)
   check(!rows.some(r=>r.fingerprint===fingerprint),'Registro já cadastrado.')
   const r={...d,id:crypto.randomUUID(),status:initial[app],fingerprint,events:['Cadastro • '+date(today)],refs:[]}
   if(app===0){
    const cents=1500+Math.round((Math.round(d.km*100)*270+Math.round(d.kg*100)*35)/100)
    r.quote='Estimativa ilustrativa • '+(cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
   }
   rows.push(r);$('pick').add(new Option(rows.length+' • '+r.name,r.id));$('pick').selectedIndex=rows.length-1
  }else apply(current(),d)
  render();message('Registro atualizado nesta sessão.')
  if(id==='create')$('work').scrollIntoView({block:'nearest'})
 }catch(err){message(err.message)}
}
