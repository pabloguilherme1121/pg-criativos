import {calculateQuote,formatBRL} from './core.mjs';
const el=id=>document.getElementById(id);
const items=[];
let seq=0;
const setAmount=(id,cents)=>{el(id).textContent=formatBRL(cents)};
function updateTotals() {
  el('print-document').replaceChildren();
  el('print-quote').disabled = true;
  if(items.length===0){for(const id of ['subtotal','discount-total','surcharge-total','grand-total'])setAmount(id,0);return true;}
  try{
    const q=calculateQuote(items,{discountPercent:el('discount').value,surchargePercent:el('surcharge').value});
    setAmount('subtotal',q.subtotalCents);setAmount('discount-total',q.discountCents);
    setAmount('surcharge-total',q.surchargeCents);setAmount('grand-total',q.totalCents);
    el('print-quote').disabled = false;
    return true;
  }catch(error){for(const id of ['subtotal','discount-total','surcharge-total','grand-total'])el(id).textContent='—';el('status').textContent=error.message;return false;}
}
function render(){
  const list=el('item-list');list.replaceChildren();
  if(!items.length){const li=document.createElement('li');li.className='placeholder';li.textContent='Nenhum item adicionado.';list.append(li)}
  for(const row of items){
    const li=document.createElement('li');const info=document.createElement('div');info.className='row-info';
    const title=document.createElement('strong');title.textContent=row.description;
    const details=document.createElement('small');details.textContent=`${row.quantity} × ${formatBRL(row.priceCents)} por unidade`;
    const button=document.createElement('button');button.type='button';button.className='remove';button.textContent='Remover';button.setAttribute('aria-label',`Remover ${row.description}`);
    button.addEventListener('click',()=>{const index=items.findIndex(x=>x.id===row.id);if(index>=0)items.splice(index,1);render();el('status').textContent='Item removido da simulação.';});
    info.append(title,details);li.append(info,button);list.append(li);
  }
  updateTotals();
}
function renderPrintableQuote(quote) {
  const dest = el('print-document');
  const element = (tag, value, className) => {
    const node = document.createElement(tag);
    node.textContent = value;
    if(className) node.className = className;
    return node;
  };
  const heading = element('h1', 'PG OrçaPro — DEMONSTRAÇÃO');
  const disclaimer = element('p', 'SIMULAÇÃO FICTÍCIA. Não constitui proposta comercial, documento fiscal ou aceite de serviço.', 'print-disclaimer');
  const table = document.createElement('table');
  const head = document.createElement('thead');
  const body = document.createElement('tbody');
  const header = document.createElement('tr');
  for(const label of ['Descrição fictícia', 'Quantidade', 'Unitário', 'Total'])header.append(element('th',label));
  head.append(header);
  for(const line of quote.lines) {
    const tr = document.createElement('tr');
    for(const value of [line.description, String(line.quantity), formatBRL(line.unitCents), formatBRL(line.lineCents)]) tr.append(element('td',value));
    body.append(tr);
  }
  table.append(head,body);
  const totals = document.createElement('dl');
  for(const [label,amount] of [
    ['Subtotal',quote.subtotalCents],
    ['Desconto simulado',quote.discountCents],
    ['Acréscimo simulado',quote.surchargeCents],
    ['Total simulado',quote.totalCents]
  ]) {
    const wrapper = document.createElement('div');
    wrapper.append(element('dt',label),element('dd',formatBRL(amount)));
    totals.append(wrapper);
  }
  const footer=element('p','Gerado localmente no navegador; sem clientes reais, armazenamento ou envio de dados.','print-disclaimer');
  dest.replaceChildren(heading,disclaimer,table,totals,footer);
}
el('print-quote').addEventListener('click',()=>{
  if(items.length === 0 || el('print-quote').disabled)return;
  try {
    const quote = calculateQuote(items,{discountPercent:el('discount').value,surchargePercent:el('surcharge').value});
    renderPrintableQuote(quote);
    window.print();
  } catch(error) {
    el('print-document').replaceChildren();
    el('print-quote').disabled=true;
    el('status').textContent=error.message;
  }
});
el('item-form').addEventListener('submit',event=>{
  event.preventDefault();const form=event.currentTarget;
  const data=Object.fromEntries(new FormData(form));
  try{
    const candidate={description:String(data.description??''),quantity:String(data.quantity??''),price:String(data.price??'')};
    const attempted=[...items.map(x=>({description:x.description,quantity:x.quantity,price:x.price})),candidate];
    const q=calculateQuote(attempted,{discountPercent:el('discount').value,surchargePercent:el('surcharge').value});
    const last=q.lines.at(-1);
    items.push({id:++seq,description:last.description,quantity:String(last.quantity),price:candidate.price,priceCents:last.unitCents});
    form.reset();render();el('status').textContent='Item fictício adicionado à simulação.';
  }catch(e){el('status').textContent=e.message;}
});
el('load-example').addEventListener('click',()=>{
  items.splice(0,items.length,{id:++seq,description:'Serviço demonstrativo',quantity:'1',price:'200,00',priceCents:20000},{id:++seq,description:'Material fictício',quantity:'2',price:'37,50',priceCents:3750});
  el('discount').value='5';el('surcharge').value='0';render();el('status').textContent='Exemplo fictício carregado. Sem dados reais.';
});
el('clear').addEventListener('click',()=>{items.splice(0);el('discount').value='0';el('surcharge').value='0';render();el('status').textContent='Simulação limpa. Nenhum dado foi enviado.';});
for(const id of ['discount','surcharge'])el(id).addEventListener('input',()=>{if(updateTotals())el('status').textContent='Totais simulados atualizados.';});
render();
