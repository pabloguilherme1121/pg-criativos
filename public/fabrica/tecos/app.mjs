import {createDemo, stepDemo, getQuote, createReceipt, saveFeedback, feedbackSummary, formatCents} from './flow.mjs';
let demo=createDemo();
const $=id=>document.getElementById(id);
const statuses={rascunho:'Rascunho fictício',orcamento:'Orçamento gerado',aprovado_simulado:'Aprovação simulada',concluido_simulado:'Conclusão simulada',comprovante_simulado:'Comprovante fictício'};
const actions={rascunho:['gerar_orcamento','Gerar orçamento fictício'],orcamento:['simular_aprovacao','Simular aprovação'],aprovado_simulado:['concluir_servico','Concluir serviço simulado'],concluido_simulado:['gerar_comprovante','Gerar comprovante fictício']};
const stageOrder=['rascunho','orcamento','aprovado_simulado','concluido_simulado','comprovante_simulado'];
function render() {
  $('status').textContent=statuses[demo.stage];
  const q=getQuote(demo);
  $('quote').hidden=demo.stage==='rascunho';
  const body=$('quote-items');body.replaceChildren();
  q.lines.forEach(item=>{
    const tr=document.createElement('tr');
    for(const txt of [item.label,String(item.quantity),formatCents(item.totalCents)]){
      const cell=document.createElement('td');cell.textContent=txt;tr.append(cell);
    }
    body.append(tr);
  });
  $('quote-total').textContent=formatCents(q.totalCents);
  const next=actions[demo.stage];
  $('advance').disabled=!next;
  $('advance').textContent=next?next[1]:'Fluxo fictício concluído';
  const receiptStage=demo.stage==='comprovante_simulado';
  $('receipt').hidden=!receiptStage;
  $('receipt-placeholder').hidden=receiptStage;
  $('print').disabled=!receiptStage;
  if(receiptStage)$('receipt').textContent=createReceipt(demo);
  const active=stageOrder.indexOf(demo.stage);
  document.querySelectorAll('.step').forEach((el,i)=>{
    el.classList.toggle('active',i===active);el.classList.toggle('done',i<active);
    if(i===active)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current');
  });
  const count=feedbackSummary(demo).responses;
  $('feedback-count').textContent=`${count} ${count===1?'avaliação':'avaliações'}`;
  $('export').disabled=count===0;
}
$('advance').addEventListener('click',()=>{
  const next=actions[demo.stage];if(!next)return;
  try{demo=stepDemo(demo,next[0]);$('flow-message').textContent=`Etapa concluída: ${statuses[demo.stage]}. Tudo foi simulado.`;render();}catch(error){$('flow-message').textContent=error.message;}
});
$('reset').addEventListener('click',()=>{
  demo=createDemo();render();$('feedback-status').textContent='Sessão reiniciada. Feedback anterior não foi salvo.';$('flow-message').textContent='Fluxo fictício reiniciado.';
});
$('print').addEventListener('click',()=>{if(demo.stage==='comprovante_simulado')window.print();});
$('feedback-form').addEventListener('submit',ev=>{
  ev.preventDefault();
  try{
    demo=saveFeedback(demo,{clarity:Number($('clarity').value),usefulness:Number($('usefulness').value),barrier:$('barrier').value});
    $('feedback-status').textContent='Feedback estruturado registrado apenas na memória desta aba.';
    $('feedback-form').reset();render();
  }catch(error){$('feedback-status').textContent=error.message;}
});
$('export').addEventListener('click',()=>{
  const summary=feedbackSummary(demo);if(summary.responses===0)return;
  const blob=new Blob([JSON.stringify(summary,null,2)+'\n'],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');link.href=url;link.download='pg-tecos-feedback-ficticio.json';
  link.click();URL.revokeObjectURL(url);
});
render();
