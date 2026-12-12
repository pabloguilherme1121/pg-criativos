
const search=document.querySelector('#searchApps'),catalog=document.querySelector('#catalog')
function displayCatalog(){
 const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 catalog.replaceChildren()
 for(const [name,area,link] of products.filter(x=>norm(x.join(' ')).includes(norm(search.value.trim())))){
  let row=document.createElement('p'),a=document.createElement(link?'a':'span')
  a.textContent=name+' • '+area+(link?' • Testar ↗':' • Em avaliação')
  if(link)a.href=link
  row.append(a);catalog.append(row)
 }
 if(!catalog.childElementCount)catalog.textContent='Nenhum aplicativo encontrado.'
}
search.oninput=displayCatalog;displayCatalog()
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})
window.addEventListener('beforeinstallprompt',e=>{
 e.preventDefault();const b=document.createElement('button');b.textContent='Instalar PG Criativos';b.onclick=async()=>{await e.prompt();b.remove()};document.querySelector('footer').append(b)
})
;(()=>{
 const id=k=>document.getElementById(k)
 const groups=['Comércio','Alimentação','Oficinas','Comércio','Serviços','Serviços','Gestão','Alimentação','Oficinas','Serviços','Logística','Comércio','Gestão','Serviços','Logística','Serviços','Gestão','Gestão']
 const cards=[...document.querySelectorAll('.fabgrid a')],selected=new Set()
 const key='pg-selection-v4'
 try{for(const i of JSON.parse(sessionStorage.getItem(key)||'[]'))if(Number.isInteger(i)&&products[i])selected.add(i)}catch{}
 function btn(t,fn){const b=document.createElement('button');b.textContent=t;b.onclick=fn;return b}
 function draw(){
  try{sessionStorage.setItem(key,JSON.stringify([...selected]))}catch{}
  id('quantity').textContent=selected.size
  const names=[...selected].map(i=>products[i][0])
  id('chosen').replaceChildren(...[...selected].map(i=>btn('Remover '+products[i][0]+' ×',()=>{selected.delete(i);draw()})))
  id('requestText').value=names.length?'Olá, Pablo! Gostaria de uma demonstração e de uma proposta para '+names.join(', ')+'. Podemos conversar sobre implantação, suporte e prazos?':'Selecione um ou mais aplicativos abaixo.'
  id('copyRequest').disabled=!names.length;id('response').textContent=''
  for(const a of cards){
   const on=selected.has(+a.dataset.i),b=a.nextElementSibling
   b.textContent=on?'✓ Selecionado':'+ Incluir na proposta'
   b.setAttribute('aria-pressed',on)
  }
 }
 for(const a of cards){
  const i=products.findIndex(p=>p[2]===a.getAttribute('href'))
  if(i<0)throw Error('Produto sem cadastro')
  const item=document.createElement('div');a.dataset.i=i;a.before(item)
  const b=btn('',()=>{selected.has(i)?selected.delete(i):selected.add(i);draw()})
  b.setAttribute('aria-label','Selecionar '+products[i][0]);item.append(a,b)
 }
 for(const group of ['Todos',...new Set(groups)]){
  const b=btn(group,()=>{
   for(const a of cards)a.parentElement.hidden=group!=='Todos'&&groups[a.dataset.i]!==group
   for(const other of id('sectors').children)other.setAttribute('aria-pressed',other===b)
  })
  b.setAttribute('aria-pressed',group==='Todos');id('sectors').append(b)
 }
 id('clearRequest').onclick=()=>{selected.clear();draw()}
 id('copyRequest').onclick=async()=>{
  const field=id('requestText')
  try{await navigator.clipboard.writeText(field.value);id('response').textContent=' Solicitação copiada.'}
  catch{field.select();id('response').textContent=' Texto selecionado. Use Copiar.'}
 }
 draw()
})()
