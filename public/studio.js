'use strict'
const $=id=>document.getElementById(id),msg=s=>$('notice').textContent=s
const guest=location.hash.startsWith('#cliente=')
let auth=guest?'Share '+location.hash.slice(9):'',data=null,objectURL='',last=Date.now()
if(guest)history.replaceState(null,'',location.pathname+'#cliente')
const labels={arquivados:'Histórico',pendentes:'Em revisão',aprovados:'Aprovada',ajustes:'Ajustes',enviando:'Envio incompleto'}
function clearMedia(){if(objectURL)URL.revokeObjectURL(objectURL);objectURL='';$('media').replaceChildren()}
$('viewer').onclose=clearMedia;$('dismiss').onclick=()=>$('viewer').close()
async function api(action,params={}){
 const r=await fetch('/api/studio',{method:'POST',headers:{Authorization:auth,...(action==='list'&&$('totp11').value?{'X-PG-Code':$('totp11').value}:{}),'Content-Type':'application/json'},body:JSON.stringify({action,...params}),redirect:'error',cache:'no-store'})
 if(!r.ok){if(r.status===401){if(guest)auth='';$('workspace').hidden=true;clearMedia();$('viewer').close();$('welcome').hidden=guest}throw Error((await r.json()).error)}
 return action==='file'?r.blob():r.json()
}
let busy=false
async function run(fn){
 if(busy)return
 busy=true;last=Date.now();msg('Aguarde…')
 try{await fn();if($('notice').textContent==='Aguarde…')msg('')}catch(e){msg(e.message||'Confira a conexão e atualize.')}finally{busy=false}
}
function element(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
function button(text,fn){let b=element('button',text);b.onclick=()=>run(fn);return b}
async function refresh(){render(await api('list'))}
$('refresh').onclick=()=>run(refresh)
$('exit').onclick=async()=>{try{if(!guest)await api('logout')}catch{}finally{auth='';location.replace('/studio.html')}}
window.addEventListener('pagehide',()=>{auth='';clearMedia();$('workspace').hidden=true})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
for(let event of ['pointerdown','keydown'])document.addEventListener(event,()=>last=Date.now())
setInterval(()=>{if(auth&&!guest&&Date.now()-last>900000&&!busy)$('exit').click()},30000)
async function pair(){
 const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')
 const secret=hex(crypto.getRandomValues(new Uint8Array(32)))
 auth='Session '+secret
 $('key').value=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret)))
}
if(!guest)pair()
$('pair').onclick=async()=>{try{await navigator.clipboard.writeText($('key').value);msg('Código copiado. Autorize no Nitro.')}catch{$('key').select();msg('Copie o código selecionado.')}}
$('login').onsubmit=e=>{e.preventDefault();run(refresh)}
function render(d,selected=$('clients').value){
 $('totp11').value='';data=d;$('workspace').hidden=false;$('welcome').hidden=true;$('manage').hidden=guest;$('exit').hidden=$('refresh').hidden=false
 if(!guest){
 $('stats').replaceChildren()
 for(const [name,key] of [['Clientes','clientes'],['Em revisão','pendentes'],['Aprovadas','aprovados'],['Ajustes','ajustes']]){let box=element('div',name);box.append(element('b',d.counts[key]));$('stats').append(box)}
 $('storage').textContent=(d.counts.bytes/1e6).toFixed(2)+' MB de 500 MB reservados no aplicativo. Mantenha uma cópia dos originais.'
 $('clients').replaceChildren(...d.clients.map(c=>new Option(c.name,c.id)))
 if(d.clients.some(c=>c.id===selected))$('clients').value=selected
 }
 draw()
}
function draw(){
 const c=guest?null:data.clients.find(c=>c.id===$('clients').value)
 if(!guest&&$('tools').dataset.client!==(c?.id||'')){
  $('tools').dataset.client=c?.id||'';$('upload').reset();$('canAnswer').checked=false
 }
 operations(c)
 factory(c);if(!guest)admin11(c)
 $('tools').hidden=!c
 if(c){
 $('toggle').textContent=c.token?'Revogar link':'Criar link exclusivo'
 $('scope').textContent=c.token?(c.feedback?'Link com resposta habilitada. ':'Link somente para consulta. ')+'Quem possuir o link acessa as peças liberadas. Revogar não apaga downloads.':'A coleção está fechada. Só você tem acesso.'
 $('copy').hidden=$('shareBox').hidden=!c.token
 $('share').value=c.token?location.origin+'/studio.html#cliente='+c.id+'.'+c.token:''
 $('removeClient').hidden=!!c.token||c.deals.length>0||data.items.some(x=>x.client===c.id)
 }
 $('collection').textContent=guest?data.client:c?.name||'Crie sua primeira coleção'
 $('caption').textContent=guest?'PORTFÓLIO EXCLUSIVO / ENTREGAS':'PEÇAS / COLEÇÃO'
 const items=data.items.filter(x=>guest||x.client===c?.id&&(!$('filter').value||x.status===$('filter').value))
 $('items').replaceChildren()
 if(!items.length)$('items').append(element('p',guest?'Nenhuma entrega disponível.':'Nenhuma peça nesta seleção.'))
 for(const x of items.slice().reverse()){
 const card=document.createElement('article')
 card.append(element('small',(labels[x.status]||'Entrega')+' • '+(x.size/1e6).toFixed(2)+' MB'),element('h3',x.name))
 feedbackCard(card,x)
 if(!guest&&x.review)card.append(element('p',x.review))
 if(x.status!=='enviando')card.append(button('Abrir peça',async()=>{
  clearMedia();let blob=await api('file',{id:x.id});objectURL=URL.createObjectURL(blob)
  let kind=x.type.split('/')[0]
  if(['image','video','audio'].includes(kind)){let v=document.createElement(kind==='image'?'img':kind);v.controls=true;v.alt=x.name;v.src=objectURL;$('media').append(v)}
  else $('media').textContent='Documento disponível para download.'
  $('download').href=objectURL;$('download').download=x.name.replace(/[\\/:*?"<>|]/g,'-')+'.'+({mpeg:'mp3',jpeg:'jpg'}[x.type.split('/')[1]]||x.type.split('/')[1]);$('viewer').showModal()
 }))
 if(!guest){
 const revise=(status,review='')=>async()=>{
  if(status==='aprovados'&&!confirm('Confirmo a revisão, autorização de uso e cliente correto. A peça ficará disponível no link ativo desta coleção.'))return
  if(status==='ajustes'){review=prompt('Nota interna de revisão',x.review||'');if(review===null)return}
  render(await api('review',{id:x.id,previous:x.status,status,review,confirm:status==='aprovados'}))
 }
 if(x.status==='enviando'){
 card.append(button('Concluir envio',async()=>render(await api('finish',{id:x.id}))))
 }else{
 if(x.status!=='aprovados')card.append(button('Aprovar',revise('aprovados')))
 else card.append(button('Retirar do cliente',revise('pendentes')))
 card.append(button('Pedir ajustes',revise('ajustes')))
 }
 if(x.status!=='aprovados'&&!x.decisions.length&&!data.items.some(y=>y.group===x.group&&y.version>x.version))card.append(button('Excluir',async()=>{if(confirm('Excluir definitivamente esta peça da nuvem? Confira sua cópia local.'))render(await api(x.status==='enviando'?'cancel':'remove',{id:x.id,confirm:x.id}))}))
 }
 $('items').append(card)
 }
}
$('clients').onchange=$('filter').onchange=draw
$('new').onclick=()=>run(async()=>{let name=prompt('Nome da coleção ou cliente');if(!name?.trim())return;let d=await api('client',{name});render(d,d.client)})
$('removeClient').onclick=()=>run(async()=>{if(confirm('Excluir esta coleção vazia?'))render(await api('removeClient',{client:$('clients').value}))})
$('toggle').onclick=()=>run(async()=>{const enabled=!$('share').value;if(!enabled&&!confirm('Invalidar o link atual?'))return;render(await api('link',{client:$('clients').value,enabled,feedback:$('canAnswer').checked}))})
$('copy').onclick=()=>run(async()=>{try{await navigator.clipboard.writeText($('share').value);msg('Link copiado. Compartilhe somente com o cliente.')}catch{$('share').select();msg('Copie o link selecionado.')}})
$('asset').onchange=()=>{$('title').value=$('asset').files[0]?.name.replace(/\.[^.]+$/,'').slice(0,100)||''}
$('upload').onsubmit=e=>{e.preventDefault();run(async()=>{
 const f=$('asset').files[0],client=$('clients').value
 if(!f||f.size>100000000||!f.size)throw Error('Escolha um arquivo de até 100 MB.')
 if(!confirm('Enviar para o armazenamento privado da coleção '+$('clients').selectedOptions[0].text+'?'))return
 let d=await api('start',{client,parent:$('parentVersion').value,name:$('title').value,type:f.type,size:f.size});render(d,client);msg('Enviando arquivo privado…')
 try{await window.sendPrivate(d.path,f,{access:'private',token:d.token,contentType:f.type,multipart:f.size>8000000})}
 catch{throw Error('Envio interrompido. Tente Concluir envio ou exclua a entrada incompleta.')}
 render(await api('finish',{id:d.id}),client);$('upload').reset();$('filter').value='';draw();msg('Arquivo recebido. Aguarda sua revisão.')
 })}
$('central').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({formato:'pg-criativos-v1',data:new Date().toISOString(),totais:data.counts},null,2)],{type:'application/json'}));a.download='pg-criativos-central.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}
if(guest){$('welcome').hidden=true;run(refresh)}
