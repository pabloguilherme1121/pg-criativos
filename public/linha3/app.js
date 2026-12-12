'use strict'
const $=id=>document.getElementById(id)
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
const date=s=>s.split('-').reverse().join('/')
const norm=s=>s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
function add(parent,tag,text){
 const e=document.createElement(tag);e.textContent=text;parent.append(e);return e
}
let timer
function msg(s){
 clearTimeout(timer);$('msg').textContent=s
 timer=setTimeout(()=>$('msg').textContent='',4500)
}
$('print').onclick=()=>window.print()
function show(rows,title,draw){
 $('list').replaceChildren()
 $('count').textContent=title+' · '+rows.length
 $('print').disabled=!rows.length
 if(!rows.length)add($('list'),'p','Nenhum registro para exibir.')
 for(const row of rows)draw(add($('list'),'article',''),row)
}
if($('create')){
 const docs=[]
 function status(d){
  const days=(Date.parse(d.due)-Date.parse(today()))/86400000
  return days<0?'Vencido':days===0?'Vence hoje':days<=30?'A vencer (30 dias)':'Regular'
 }
 function render(){
  const filter=$('filter').value
  const rows=docs.filter(d=>filter==='Todos'||status(d)===filter).sort((a,b)=>a.due.localeCompare(b.due))
  show(rows,'Prazos',(box,d)=>{
   box.dataset.urgent=String(d.due<=today())
   add(box,'small',status(d));add(box,'h3',d.name)
   add(box,'p',d.owner+' • '+date(d.due))
   for(const line of d.history)add(box,'p',line)
   const form=add(box,'form',''),label=add(form,'label','Novo vencimento')
   const field=add(label,'input','');field.type='date';field.required=true;field.max='9999-12-31'
   add(form,'button','Renovar').type='submit'
   form.onsubmit=e=>{
    e.preventDefault()
    if(field.value<=d.due)return msg('Informe uma data posterior ao vencimento atual.')
    d.history.push('Renovação • '+date(d.due)+' → '+date(field.value))
    d.due=field.value;$('filter').value='Todos';render();msg('Renovação registrada.')
   }
  })
 }
 $('sample').onclick=()=>{$('name').value='Licença de exemplo';$('owner').value='Equipe Alfa';$('due').value=today()}
 $('create').onsubmit=e=>{
  e.preventDefault()
  const name=$('name').value.trim(),owner=$('owner').value.trim(),due=$('due').value
  if(!name||!owner)return msg('Preencha o nome e o responsável.')
  if(docs.some(d=>norm(d.name)===norm(name)&&norm(d.owner)===norm(owner)))return msg('Registro existente. Use Renovar.')
  docs.push({name,owner,due,history:[]});$('filter').value='Todos';render();msg('Documento cadastrado.')
 }
 $('filter').onchange=render
 let lastDay=today();window.addEventListener('focus',()=>{if(lastDay!==today()){lastDay=today();render()}})
 render()
}else{
 function examples(){
  return [['Manutenção predial','Águas Lindas de Goiás','GO'],['Materiais de escritório','Brasília','DF'],['Serviços de limpeza','Goiânia','GO']].map(([name,city,uf],i)=>({
   name,city,uf,agency:'Órgão fictício '+(i+1),id:'DEMO-'+(i+1),due:new Date(Date.parse(today())+(i+1)*604800000).toISOString().slice(0,10)+'T14:00:00'
  }))
 }
 let rows=examples(),source='Exemplos fictícios'
 function render(){
  const q=norm($('q').value),uf=$('uf').value,end=$('end').value
  const found=rows.filter(r=>(!uf||r.uf===uf)&&(!end||r.due.slice(0,10)<=end)&&norm([r.name,r.city,r.agency,r.id].join(' ')).includes(q))
  show(found,source,(box,r)=>{
   add(box,'small',r.city+' / '+r.uf);add(box,'h3',r.name);add(box,'p',r.agency)
   add(box,'p',r.id);add(box,'p','Encerramento • '+date(r.due.slice(0,10))+' '+r.due.slice(11))
   if(r.link){const a=add(box,'a','Conferir no PNCP ↗');a.href=r.link;a.target='_blank';a.rel='noopener noreferrer'}
  })
 }
 function reset(){for(const k of ['q','uf','end'])$(k).value='';render()}
 for(const k of ['q','uf','end'])$(k).oninput=render
 $('reset').onclick=reset
 let generation=0
 $('examples').onclick=()=>{generation++;rows=examples();source='Exemplos fictícios';$('file').value='';reset();msg('Exemplos restaurados.')}
 function parse(r){
  const id=r?.numeroControlePNCP,org=r?.orgaoEntidade,u=r?.unidadeOrgao,due=r?.dataEncerramentoProposta
  const match=typeof id==='string'&&/^(\d{14})-1-(\d{6,9})\/(\d{4})$/.exec(id)
  const seq=r?.sequencialCompra,year=r?.anoCompra
  if(!match||match[1]!==org?.cnpj||+match[2]!==seq||seq<1||+match[3]!==year||year<2021||year>2100)return
  if(!['GO','DF'].includes(u?.ufSigla)||typeof r.objetoCompra!=='string'||!r.objetoCompra.trim())return
  if(typeof due!=='string'||!/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)?)?$/.test(due)||!Number.isFinite(Date.parse(due))||new Date(due.slice(0,10)).toISOString().slice(0,10)!==due.slice(0,10))return
  return {id,due,name:r.objetoCompra.slice(0,500),agency:String(org.razaoSocial||'').slice(0,160),city:String(u.municipioNome||'').slice(0,100),uf:u.ufSigla,link:'https://pncp.gov.br/app/editais/'+match[1]+'/'+year+'/'+seq}
 }
 $('file').onchange=async()=>{
  const file=$('file').files[0],run=++generation
  if(!file)return
  try{
   if(file.size>2000000)throw Error()
   const json=JSON.parse(await file.text()),items=Array.isArray(json)?json:json.data
   if(run!==generation)return
   if(!Array.isArray(items)||items.length>500)throw Error()
   const map=new Map()
   for(const item of items){const row=parse(item);if(row)map.set(row.id,row)}
   if(!map.size)throw Error()
   rows=[...map.values()].sort((a,b)=>a.due.localeCompare(b.due));source='Arquivo local';reset()
   msg(rows.length+' carregado(s) • '+(items.length-map.size)+' inválido(s) ou repetido(s).')
  }catch{if(run===generation)msg('Arquivo inválido ou sem registros compatíveis. Lista preservada.')}
  finally{if(run===generation)$('file').value=''}
 }
 render()
}

