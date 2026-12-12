/** Pure offline workflow. Everything is fictitious; no identity or network. */
const NEXT = Object.freeze({
  rascunho: ['gerar_orcamento', 'orcamento'],
  orcamento: ['simular_aprovacao', 'aprovado_simulado'],
  aprovado_simulado: ['concluir_servico', 'concluido_simulado'],
  concluido_simulado: ['gerar_comprovante', 'comprovante_simulado']
});
const BARRIERS = Object.freeze(['nenhuma', 'valores', 'etapas', 'comprovante', 'navegacao']);
const ALLOWED_FEEDBACK = Object.freeze(['clarity', 'usefulness', 'barrier']);
const MOCK_ITEMS = Object.freeze([
  {label:'Diagnóstico ilustrativo', quantity:1, unitCents:6000},
  {label:'Limpeza técnica simulada', quantity:1, unitCents:9000},
  {label:'Componente fictício de teste', quantity:1, unitCents:4500}
]);
const formatter = new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'});
export function formatCents(cents) {
  if(!Number.isSafeInteger(cents) || cents < 0) throw new Error('Valor monetário inválido em centavos');
  return formatter.format(cents/100);
}
export function createDemo() {
  return {order:'OS-DEMO-001', stage:'rascunho',
    device:'Notebook de laboratório fictício',
    symptom:'Equipamento de demonstração não inicia o carregamento',
    lines:MOCK_ITEMS.map(item=>({...item})), feedback:[]};
}
export function getQuote(data) {
  if(!Array.isArray(data?.lines) || data.lines.length === 0 || data.lines.length > 16) throw new Error('Quantidade de itens inválida');
  let total=0;
  const lines = data.lines.map((item, index)=>{
    if(typeof item.label !== 'string' || !item.label.trim() || item.label.length>100) throw new Error('Descrição de item inválida');
    if(!Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) throw new Error('Quantidade inválida');
    if(!Number.isSafeInteger(item.unitCents) || item.unitCents < 0 || item.unitCents > 2_000_000) throw new Error('Preço unitário inválido em centavos');
    const lineTotal = item.unitCents * item.quantity;
    total+=lineTotal;
    if(!Number.isSafeInteger(total) || total > 5_000_000) throw new Error('Valor ultrapassa o limite do demonstrador');
    return {index:index+1, label:item.label, quantity:item.quantity, unitCents:item.unitCents, totalCents:lineTotal};
  });
  return {lines, totalCents:total, currency:'BRL'};
}
export function stepDemo(data, action) {
  if(!data || typeof data !== 'object' || !Object.hasOwn(NEXT,data.stage) || NEXT[data.stage][0] !== action) throw new Error('Transição de etapa inválida');
  getQuote(data);
  return {...data, stage:NEXT[data.stage][1]};
}
export function createReceipt(data) {
  if(data?.stage !== 'comprovante_simulado') throw new Error('Comprovante disponível somente após as etapas fictícias');
  const quote=getQuote(data);
  return [
    'COMPROVANTE DE DEMONSTRAÇÃO — NÃO FISCAL',
    `Ordem: ${data.order}`,
    `Equipamento: ${data.device}`,
    ...quote.lines.map(item => `${item.quantity} x ${item.label}: ${formatCents(item.totalCents)}`),
    `TOTAL ILUSTRATIVO: ${formatCents(quote.totalCents)}`,
    'Aprovação e execução: simulações no navegador; sem aceite real.',
    'Esta simulação não é nota fiscal, recibo de pagamento ou prova de serviço prestado.'
  ].join('\n');
}
export function validateFeedback(input) {
  if(!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Feedback inválido');
  if(Object.keys(input).length !== 3 || Object.keys(input).some(key=>!ALLOWED_FEEDBACK.includes(key))) throw new Error('Campo de feedback não permitido');
  for(const key of ['clarity','usefulness']) {
    if(!Number.isInteger(input[key]) || input[key] < 1 || input[key] > 5) throw new Error('Nota de feedback entre 1 e 5');
  }
  if(typeof input.barrier!=='string' || !BARRIERS.includes(input.barrier))throw new Error('Opção de dificuldade inválida');
  return {clarity:input.clarity,usefulness:input.usefulness,barrier:input.barrier};
}
export function saveFeedback(data, input) {
  const current = data?.feedback;
  if(!Array.isArray(current) || current.length >= 20) throw new Error('Limite de feedback desta sessão atingido');
  const clean = validateFeedback(input);
  return {...data, feedback:[...current, clean]};
}
export function feedbackSummary(data) {
  const feedback = data?.feedback ?? [];
  if(!Array.isArray(feedback)) throw new Error('Estado de feedback inválido');
  const groups=Object.fromEntries(BARRIERS.map(x=>[x,0]));
  let clarity=0, usefulness=0;
  for(const item of feedback){const x=validateFeedback(item);groups[x.barrier]+=1;clarity+=x.clarity;usefulness+=x.usefulness;}
  return {type:'feedback_agregado_ficticio',responses:feedback.length,
    clarityAverage:feedback.length?Number((clarity/feedback.length).toFixed(2)):null,
    usefulnessAverage:feedback.length?Number((usefulness/feedback.length).toFixed(2)):null,
    barriers:groups,
    note:'Dados preenchidos nesta demonstração, sem identificação. Nenhuma transmissão automática.'};
}
