const $=s=>document.getElementById(s),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const works=[['24','Vista a Cor','Moda'],['26','Última Fatia','Pizzaria'],['27','Em Giro','Oficina'],['01','De Volta ao Cliente','Orçamentos']]
function show(src,type,name){
 let el=document.createElement(type==='video'?'video':type==='audio'?'audio':type==='image'?'img':'p')
 if(type==='pdf')el.textContent='PDF disponível para download.';else{el.src=src;el.controls=true;el.alt=name}
 $('media').replaceChildren(el);$('save').href=src;$('save').download=name;$('preview').showModal()
}
$('close').onclick=()=>$('preview').close();$('preview').onclose=()=>$('media').replaceChildren()
function gallery(mode=0){
 $('filters').innerHTML=['Tudo','Apps','Artes'].map((x,i)=>'<button class="'+(i===mode?'active':'')+'" onclick="gallery('+i+')">'+x+'</button>').join('')
 $('grid').innerHTML=works.map(([id,title,area])=>`<article><a href="${mode===2?'#arte'+id:id==='01'?'01.html':'#app'+id}"><img class=thumb src="galeria/${id}.svg" alt="${title}"></a><small>${area.toUpperCase()} / ${id}</small><h3>${title}</h3><div class=actions>${mode!==2?'<a class=btn href="'+(id==='01'?'01.html':'#app'+id)+'">Testar app ↗</a>':''}${mode!==1?'<button onclick="poster(\''+id+'\')">Ver arte</button>':''}</div></article>`).join('')
 if(mode!==1)for(const x of window.extras)tile($('grid'),x.url,x.type,x.name,'GALERIA')
}
function poster(id){show('galeria/'+id+'.svg','image','PG-'+id+'.svg')}
function tile(parent,url,type,name,tag){
 const a=document.createElement('article'),t=document.createElement(type==='image'?'img':type==='video'?'video':'button')
 t.className='thumb';if(type==='image'||type==='video'){t.src=url;t.alt=name;t.preload='metadata'}else t.textContent=type.toUpperCase()
 a.innerHTML='<small>'+esc(tag)+'</small><h3>'+esc(name)+'</h3><button>Abrir peça</button>'
 a.prepend(t);a.onclick=()=>show(url,type,name);parent.append(a)
}
let urls=[],db
const openDB=()=>new Promise((resolve,reject)=>{let req=indexedDB.open('pg-acervo-v1',1);req.onupgradeneeded=()=>req.result.createObjectStore('pecas',{keyPath:'id'});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})
function tx(action){return new Promise((res,rej)=>{let t=db.transaction('pecas','readwrite'),q=action(t.objectStore('pecas'));t.oncomplete=()=>res(q.result);t.onabort=()=>rej(t.error)})}
async function library(){
 try{db??=await openDB();let data=await tx(s=>s.getAll());urls.forEach(u=>URL.revokeObjectURL(u));urls=[];$('library').replaceChildren()
 for(const x of data.filter(x=>(x.name+' '+x.tag).toLowerCase().includes($('query').value.toLowerCase()))){let url=URL.createObjectURL(x.file);urls.push(url);tile($('library'),url,x.type,x.name,x.tag)}
 if(!$('library').childElementCount)$('library').textContent='Nenhuma peça encontrada neste navegador.'
 }catch{$('notice').textContent='Armazenamento indisponível. Preserve seus arquivos originais.'}
}
$('query').oninput=library
$('files').onchange=async e=>{
 let saved=0,skip=0
 for(const file of [...e.target.files]){
 try{if(!file.size||file.size>250*1024*1024||!$('files').accept.split(',').includes(file.type)){skip++;continue}
 db??=await openDB();const id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))).join('-')
 if(await tx(s=>s.getKey(id))){skip++;continue}
 await tx(s=>s.add({id,file,name:file.name,tag:$('tag').value.trim()||'Sem campanha',type:file.type==='application/pdf'?'pdf':file.type.split('/')[0]}));saved++
 }catch{skip++}}
 $('notice').textContent=saved+' salvo(s) • '+skip+' ignorado(s) por duplicidade, formato, limite de 250 MB ou falha de armazenamento.';e.target.value='';library()
}
const choose=(values,id)=>'<select aria-label="'+id+'" id="'+id+'">'+values.map(x=>'<option>'+x+'</option>').join('')+'</select>'
function fashion(){
 const pieces=['Camiseta','Blusa','Camisa','Vestido','Moletom','Polo','Regata','Jaqueta','Suéter','Camiseta lisa','Body','Casaco','Camiseta kids','Macacão','Blusa kids','Top','Regata sport','Camiseta dry','Corta-vento','Blusão']
 const colors={'Azul':'#6998ee','Coral':'#fa7556','Verde':'#75be89','Lilás':'#c397df'},deps=['Feminino','Masculino','Infantil','Esporte'],sizes=['P','M','G','GG']
 const items=pieces.map((name,i)=>({name,id:i+1,dep:deps[Math.floor(i/5)],colors:[Object.keys(colors)[i%4],Object.keys(colors)[(i+1)%4]],sizes:i%2?sizes.slice(1):sizes.slice(0,3)}))
 let bag=[]
 $('app').insertAdjacentHTML('beforeend','<p>Vitrine de 20 peças fictícias. Escolha as variantes para montar uma solicitação. Os desenhos representam apenas a cor.</p><div class=row>'+choose(['Departamento',...deps],'dep')+choose(['Tamanho',...sizes],'size')+choose(['Cor',...Object.keys(colors)],'color')+'<a href="#sacola" id=count>Sacola (0) ↓</a></div><div id=products class=grid></div><section class=panel id=sacola><h2>Sacola</h2><div id=lines></div><label>Solicitação de reserva<textarea id=summary readonly></textarea></label><button id=copy>Copiar resumo</button><p>Sem envio ou reserva automática. A disponibilidade depende da confirmação da loja.</p></section>')
 $('count').onclick=e=>{e.preventDefault();$('sacola').scrollIntoView()}
 $('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('summary').value);$('copy').textContent='Copiado'}catch{$('summary').select();$('copy').textContent='Selecione e copie o texto'}}
 function update(){
 $('count').textContent='Sacola ('+bag.length+') ↓';$('lines').innerHTML=bag.map((v,i)=>'<p>'+v+' <button data-j="'+i+'">Retirar</button></p>').join('')
 $('lines').querySelectorAll('button').forEach(b=>b.onclick=()=>{bag.splice(+b.dataset.j,1);update()})
 $('summary').value=bag.length?'Olá! Pode confirmar a disponibilidade destas peças?\n'+bag.join('\n'):'';$('copy').disabled=!bag.length;$('copy').textContent='Copiar resumo'}
 function render(){
 const list=items.filter(x=>(!$('dep').selectedIndex||x.dep===$('dep').value)&&(!$('size').selectedIndex||x.sizes.includes($('size').value))&&(!$('color').selectedIndex||x.colors.includes($('color').value)))
 $('products').innerHTML=list.map(x=>`<div class=item><svg viewBox="0 0 160 150" aria-hidden="true"><path d="M55 10Q80 38 105 10L155 36 136 74 120 64 120 140H40V64L24 74 5 36Z" stroke="#222" stroke-width="2"/></svg><small>${x.dep} • ${x.id}</small><h3>${x.name}</h3>${choose(x.sizes,'Tamanho'+x.id)+choose(x.colors,'Cor'+x.id)}<button class=btn>Adicionar</button></div>`).join('')||'<p>Nenhuma peça nesta combinação. Tente remover um filtro.</p>'
 document.querySelectorAll('.item').forEach((el,i)=>{let x=list[i],c=$('Cor'+x.id),s=$('Tamanho'+x.id);if($('color').selectedIndex)c.value=$('color').value;if($('size').selectedIndex)s.value=$('size').value;c.onchange=()=>el.querySelector('path').setAttribute('fill',colors[c.value]);c.onchange();let b=el.querySelector('button');b.onclick=()=>{bag.push('#'+x.id+' '+x.name+' · '+c.value+' · '+s.value);update();b.textContent='Adicionado ✓';setTimeout(()=>b.textContent='Adicionar',900)}})}
 for(let k of ['dep','size','color'])$(k).onchange=render;update();render()
}
function lab(pizza){
 const types=pizza?['Atraso','Item trocado','Pedido incompleto','Cancelamento']:['Diagnóstico','Aguardando orçamento','Aguardando peça','Em serviço','Pronto para retirada']
 let rows=[]
 $('app').insertAdjacentHTML('beforeend','<p class=note>Estudo de fluxo • use referências fictícias. Os dados desta simulação somem ao sair.</p><h3>'+(pizza?'Ocorrências no fechamento do turno':'Acompanhamento da oficina')+'</h3><form class="row panel" id=form><label>Referência fictícia<input id=ref required pattern="[A-Za-z0-9-]{1,18}" maxlength=18 placeholder="'+(pizza?'PED-12':'OS-21')+'"></label><label>'+(pizza?'Ocorrência':'Etapa')+choose(types,'tipo')+'</label><button class=btn>Registrar</button></form><p role=status id=msg></p><div id=rows></div><label>Resumo local<textarea id=report readonly></textarea></label><p>'+(pizza?'Pergunta de descoberta: o sistema atual já explica quais pedidos ficaram sem solução no fim do turno?':'Pergunta de descoberta: como a equipe sabe quais serviços ainda aguardam orçamento ou peça?')+'</p>')
 function render(){
 $('rows').innerHTML=rows.map((r,i)=>'<div class="panel row"><strong>'+esc(r.id)+'</strong>'+(pizza?r.type+'<button>'+(r.done?'Reabrir':'Resolver')+'</button>':choose(types,'Etapa'+i))+'<button>Retirar</button></div>').join('')
 Array.from($('rows').children).forEach((el,i)=>{if(pizza)el.querySelector('button').onclick=()=>{rows[i].done=!rows[i].done;render()};else{let s=$('Etapa'+i);s.value=rows[i].type;s.onchange=()=>{rows[i].type=s.value;render()}}el.lastChild.onclick=()=>{rows.splice(i,1);render()}})
 $('report').value='Total: '+rows.length+' • '+(pizza?'Pendentes: '+rows.filter(x=>!x.done).length:'Prontos: '+rows.filter(x=>x.type===types[4]).length)+'\n'+rows.map(x=>x.id+' · '+x.type+(pizza?x.done?' · resolvido':' · pendente':'')).join('\n')}
 $('form').onsubmit=e=>{e.preventDefault();let id=$('ref').value.toUpperCase();if(rows.some(x=>x.id===id))return $('msg').textContent='Referência já registrada.';rows.push({id,type:$('tipo').value,done:false});$('ref').value='';$('msg').textContent='Registrado nesta sessão.';render()};render()
}
function route(){
 let h=location.hash.slice(1),w=works.find(x=>'app'+x[0]===h&&x[0]!=='01')
 $('home').hidden=!!w||h==='arquivo';$('arquivo').hidden=h!=='arquivo';$('app').hidden=!w
 if(w){$('app').innerHTML='<a href="#trabalhos">← Trabalhos</a><br><small>APP–'+w[0]+' / '+w[2]+'</small><h2>'+w[1]+'</h2>';w[0]==='24'?fashion():lab(w[0]==='26')}
 else if(h==='arquivo')library()
 else if(/^arte(01|24|26|27)$/.test(h)){poster(h.slice(4));history.replaceState(null,'','#trabalhos')}
 if(h==='trabalhos'||h==='fabrica')$(h).scrollIntoView();else window.scrollTo(0,0)
}
gallery();window.onhashchange=route;route()

